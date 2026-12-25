import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import { getRandomBytes } from 'expo-crypto';
import { openDB, deleteDB, type IDBPDatabase } from 'idb';
import { gcm } from '@noble/ciphers/aes.js';
import type { DecryptedSignalMessage } from './client';

type StoredMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  timestamp: number;
  nonce: string;
  ciphertext: string;
};

type ConversationPreview = {
  conversationId: string;
  lastMessage: DecryptedSignalMessage;
};

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const nativeDatabases = new Map<string, Promise<SQLite.SQLiteDatabase>>();
const browserDatabases = new Map<string, Promise<IDBPDatabase>>();

function toBase64(bytes: Uint8Array): string {
  let output = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const hasB = i + 1 < bytes.length;
    const hasC = i + 2 < bytes.length;
    const b = hasB ? bytes[i + 1] : 0;
    const c = hasC ? bytes[i + 2] : 0;
    output += alphabet[a >> 2];
    output += alphabet[((a & 3) << 4) | (b >> 4)];
    output += hasB ? alphabet[((b & 15) << 2) | (c >> 6)] : '=';
    output += hasC ? alphabet[c & 63] : '=';
  }
  return output;
}

function fromBase64(value: string): Uint8Array {
  const clean = value.replace(/\s/g, '');
  const output: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of clean) {
    if (char === '=') break;
    const digit = alphabet.indexOf(char);
    if (digit < 0) throw new Error('Invalid encrypted chat-history data.');
    buffer = (buffer << 6) | digit;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output.push((buffer >> bits) & 255);
    }
  }
  return Uint8Array.from(output);
}

async function getHistoryKey(userId: string): Promise<Uint8Array> {
  const keyName = `kiyam.chat.history.key:${userId}`;
  if (Platform.OS !== 'web') {
    const saved = await SecureStore.getItemAsync(keyName);
    if (saved) return fromBase64(saved);
    const key = getRandomBytes(32);
    await SecureStore.setItemAsync(keyName, toBase64(key));
    return key;
  }

  const db = await openDB('kiyam-chat-history-vault', 1, {
    upgrade(database) {
      if (!database.objectStoreNames.contains('keys')) database.createObjectStore('keys');
    },
  });
  const saved = await db.get('keys', userId) as Uint8Array | undefined;
  if (saved) return new Uint8Array(saved);
  const key = getRandomBytes(32);
  await db.put('keys', key, userId);
  return key;
}

async function nativeDb(userId: string): Promise<SQLite.SQLiteDatabase> {
  let pending = nativeDatabases.get(userId);
  if (!pending) {
    pending = (async () => {
      const key = await getHistoryKey(userId);
      const db = await SQLite.openDatabaseAsync(`kiyam-chat-history-${userId}.db`);
      await db.execAsync(`PRAGMA key = '${toBase64(key)}';`);
      await db.execAsync(
        'CREATE TABLE IF NOT EXISTS messages (' +
        'id TEXT PRIMARY KEY NOT NULL, conversation_id TEXT NOT NULL, sender_id TEXT NOT NULL, ' +
        'timestamp INTEGER NOT NULL, nonce TEXT NOT NULL, ciphertext TEXT NOT NULL)',
      );
      await db.execAsync('CREATE INDEX IF NOT EXISTS idx_chat_history_conversation_time ON messages(conversation_id, timestamp DESC)');
      return db;
    })();
    nativeDatabases.set(userId, pending);
  }
  return pending;
}

async function browserDb(userId: string): Promise<IDBPDatabase> {
  let pending = browserDatabases.get(userId);
  if (!pending) {
    pending = openDB(`kiyam-chat-history-${userId}`, 1, {
      upgrade(database) {
        if (!database.objectStoreNames.contains('messages')) {
          const store = database.createObjectStore('messages', { keyPath: 'id' });
          store.createIndex('conversationId', 'conversationId');
        }
      },
    });
    browserDatabases.set(userId, pending);
  }
  return pending;
}

function associatedData(message: Pick<DecryptedSignalMessage, 'messageId' | 'conversationId' | 'senderId' | 'timestamp'>): Uint8Array {
  return encoder.encode(`${message.messageId}|${message.conversationId}|${message.senderId}|${message.timestamp}`);
}

async function encryptContent(userId: string, message: DecryptedSignalMessage): Promise<StoredMessage> {
  const key = await getHistoryKey(userId);
  const nonce = getRandomBytes(12);
  const encrypted = gcm(key, nonce, associatedData(message)).encrypt(encoder.encode(message.content));
  return {
    id: message.messageId,
    conversationId: message.conversationId,
    senderId: message.senderId,
    timestamp: message.timestamp,
    nonce: toBase64(nonce),
    ciphertext: toBase64(encrypted),
  };
}

async function decryptContent(userId: string, row: StoredMessage): Promise<DecryptedSignalMessage> {
  const key = await getHistoryKey(userId);
  const meta = {
    messageId: row.id,
    conversationId: row.conversationId,
    senderId: row.senderId,
    timestamp: row.timestamp,
  };
  const plain = gcm(key, fromBase64(row.nonce), associatedData(meta)).decrypt(fromBase64(row.ciphertext));
  return {
    ...meta,
    senderDeviceId: 1,
    content: decoder.decode(plain),
  };
}

export async function saveSignalMessage(userId: string, message: DecryptedSignalMessage): Promise<void> {
  const row = await encryptContent(userId, message);
  if (Platform.OS === 'web') {
    const db = await browserDb(userId);
    await db.put('messages', row);
    return;
  }
  const db = await nativeDb(userId);
  await db.runAsync(
    'INSERT OR REPLACE INTO messages (id, conversation_id, sender_id, timestamp, nonce, ciphertext) VALUES (?, ?, ?, ?, ?, ?)',
    row.id, row.conversationId, row.senderId, row.timestamp, row.nonce, row.ciphertext,
  );
}

async function allMessages(userId: string): Promise<StoredMessage[]> {
  if (Platform.OS === 'web') {
    const db = await browserDb(userId);
    return await db.getAll('messages') as StoredMessage[];
  }
  const db = await nativeDb(userId);
  return db.getAllAsync<StoredMessage>(
    'SELECT id, conversation_id as conversationId, sender_id as senderId, timestamp, nonce, ciphertext FROM messages ORDER BY timestamp DESC',
  );
}

export async function loadSignalConversation(userId: string, conversationId: string): Promise<DecryptedSignalMessage[]> {
  const rows = (await allMessages(userId))
    .filter((row) => row.conversationId === conversationId)
    .sort((a, b) => b.timestamp - a.timestamp);
  return Promise.all(rows.map((row) => decryptContent(userId, row)));
}

export async function loadSignalConversations(userId: string): Promise<ConversationPreview[]> {
  const latest = new Map<string, StoredMessage>();
  for (const row of await allMessages(userId)) {
    const previous = latest.get(row.conversationId);
    if (!previous || row.timestamp > previous.timestamp) latest.set(row.conversationId, row);
  }
  const previews = await Promise.all([...latest.values()].map(async (row) => ({
    conversationId: row.conversationId,
    lastMessage: await decryptContent(userId, row),
  })));
  return previews.sort((a, b) => b.lastMessage.timestamp - a.lastMessage.timestamp);
}

export async function clearSignalHistory(userId: string): Promise<void> {
  const keyName = `kiyam.chat.history.key:${userId}`;
  if (Platform.OS === 'web') {
    const db = await browserDb(userId);
    await db.clear('messages');
    db.close();
    browserDatabases.delete(userId);
    await deleteDB(`kiyam-chat-history-${userId}`);
    const vault = await openDB('kiyam-chat-history-vault', 1);
    await vault.delete('keys', userId);
  } else {
    const db = await nativeDb(userId);
    await db.closeAsync();
    nativeDatabases.delete(userId);
    await SQLite.deleteDatabaseAsync(`kiyam-chat-history-${userId}.db`);
    await SecureStore.deleteItemAsync(keyName);
  }
}
