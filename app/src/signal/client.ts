import { Platform } from 'react-native';
import { createSignalProtocolClient } from '@open-e2ee/signal-protocol-sdk';
import { expoStore } from '@open-e2ee/signal-protocol-sdk/local/store/expo';
import { webSqliteStore } from '@open-e2ee/signal-protocol-sdk/local/store/web-sqlite';
import { KiyamSignalRelay } from './relay';

export type DecryptedSignalMessage = {
  messageId: string;
  conversationId: string;
  senderId: string;
  senderDeviceId: number;
  content: string;
  timestamp: number;
  serverTimestamp?: number;
  isGroup?: boolean;
};

type SignalClient = Awaited<ReturnType<typeof createSignalProtocolClient>>;

let activeUserId: string | null = null;
let activeClient: SignalClient | null = null;
let activeStorage: { close: () => Promise<void> } | null = null;
let initialization: Promise<SignalClient> | null = null;
const messageListeners = new Set<(message: DecryptedSignalMessage) => void>();
const recentMessages = new Map<string, DecryptedSignalMessage>();

function publishMessage(message: DecryptedSignalMessage): void {
  recentMessages.set(message.conversationId, message);
  for (const listener of messageListeners) listener(message);
}

export function getRecentSignalConversations(): DecryptedSignalMessage[] {
  return [...recentMessages.values()].sort((a, b) => b.timestamp - a.timestamp);
}

export function recordOutgoingSignalMessage(
  conversationId: string,
  senderId: string,
  messageId: string,
  content: string,
  timestamp: number,
): void {
  publishMessage({
    messageId,
    conversationId,
    senderId,
    senderDeviceId: 1,
    content,
    timestamp,
  });
}

/**
 * Opens the SDK-owned encrypted protocol database and initializes the
 * account's device identity against the authenticated Kiyam relay.
 *
 * Native devices use SQLCipher + SecureStore. Browsers use the SDK's
 * SQLCipher/OPFS store with its IndexedDB key vault.
 */
export async function getSignalClient(userId: string): Promise<SignalClient> {
  if (!userId) throw new Error('A signed-in Kiyam account is required.');
  if (activeClient && activeUserId === userId) return activeClient;
  if (initialization) return initialization;

  initialization = (async () => {
    if (activeClient) await stopSignalClient();
    const storage = Platform.OS === 'web'
      ? await webSqliteStore()
      : await expoStore();

    try {
      const client = await createSignalProtocolClient({
        identity: { userId, deviceId: 1 },
        adapters: {
          storage,
          relay: new KiyamSignalRelay(),
        },
      });

      client.registerHook('onMessageDecrypted', async (message) => {
        const normalized: DecryptedSignalMessage = {
          messageId: message.messageId,
          conversationId: message.conversationId,
          senderId: message.senderId,
          senderDeviceId: message.senderDeviceId,
          content: message.content,
          timestamp: message.timestamp,
          serverTimestamp: message.serverTimestamp,
          isGroup: message.isGroup,
        };
        publishMessage(normalized);
      });

      activeUserId = userId;
      activeClient = client;
      activeStorage = storage;
      client.startRelaySubscription();
      return client;
    } catch (error) {
      await storage.close();
      throw error;
    }
  })();

  try {
    return await initialization;
  } finally {
    initialization = null;
  }
}

export function onSignalMessage(
  listener: (message: DecryptedSignalMessage) => void,
): () => void {
  messageListeners.add(listener);
  return () => messageListeners.delete(listener);
}

export async function stopSignalClient(): Promise<void> {
  const client = activeClient;
  const storage = activeStorage;
  activeClient = null;
  activeStorage = null;
  activeUserId = null;
  if (!client) return;
  await client.stop();
  await storage?.close();
}
