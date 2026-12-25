import { Platform } from 'react-native';
import { createSignalProtocolClient } from '@open-e2ee/signal-protocol-sdk';
import { expoStore } from '@open-e2ee/signal-protocol-sdk/local/store/expo';
import { webSqliteStore } from '@open-e2ee/signal-protocol-sdk/local/store/web-sqlite';
import { KiyamSignalRelay } from './relay';
import { storage as appStorage } from '../storage';
import { saveSignalMessage } from './chat-history';
import { setSignalDeviceAuth } from '../api/client';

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
type SignalStore = Awaited<ReturnType<typeof expoStore>>;
let activeStorage: SignalStore | null = null;
let activeStorageUserId: string | null = null;
let initialization: Promise<SignalClient> | null = null;
let initializationUserId: string | null = null;
export const PENDING_DEVICE_LINK_KEY = 'kiyam:pending-device-link:v1';
const messageListeners = new Set<(message: DecryptedSignalMessage) => void>();
const deviceRevokedListeners = new Set<() => void>();

export function onSignalDeviceRevoked(listener: () => void): () => void {
  deviceRevokedListeners.add(listener);
  return () => deviceRevokedListeners.delete(listener);
}
const recentMessages = new Map<string, DecryptedSignalMessage>();

async function publishMessage(message: DecryptedSignalMessage): Promise<void> {
  recentMessages.set(message.conversationId, message);
  if (activeUserId) {
    try {
      await saveSignalMessage(activeUserId, message);
    } catch (error) {
      console.error('[Signal] Could not persist encrypted local chat history:', error);
    }
  }
  for (const listener of messageListeners) listener(message);
}

export function directConversationId(userId: string, peerId: string): string {
  const [first, second] = [userId, peerId].sort();
  return `dm:${first}_${second}`;
}

export function getRecentSignalConversations(): DecryptedSignalMessage[] {
  return [...recentMessages.values()].sort((a, b) => b.timestamp - a.timestamp);
}

export async function recordOutgoingSignalMessage(
  conversationId: string,
  senderId: string,
  messageId: string,
  content: string,
  timestamp: number,
): Promise<void> {
  return publishMessage({
    messageId,
    conversationId,
    senderId,
    senderDeviceId: 1,
    content,
    timestamp,
  });
}

export async function getSignalStorage(userId: string): Promise<SignalStore> {
  if (activeStorage && activeStorageUserId === userId) return activeStorage;
  if (activeStorage) await activeStorage.close();
  activeStorage = Platform.OS === 'web'
    ? await webSqliteStore({ name: `kiyam-${userId}-signal.db` })
    : await expoStore({ name: `kiyam-${userId}-signal.db` });
  activeStorageUserId = userId;
  return activeStorage;
}

/**
 * Opens the SDK-owned encrypted protocol database and initializes the
 * account's device identity against the authenticated Kiyam relay.
 *
 * Native devices use SQLCipher + SecureStore. Browsers use the SDK's
 * SQLCipher/OPFS store with its IndexedDB key vault.
 */
export async function getSignalClient(userId: string, options?: { allowPendingDeviceLink?: boolean }): Promise<SignalClient> {
  if (!userId) throw new Error('A signed-in Kiyam account is required.');
  if (activeClient && activeUserId === userId) return activeClient;
  if (initialization && initializationUserId === userId) return initialization;
  if (initialization) await initialization.catch(() => undefined);
  if (activeClient && activeUserId !== userId) await stopSignalClient();
  initializationUserId = userId;

  initialization = (async () => {
    const storage = await getSignalStorage(userId);
    if (!options?.allowPendingDeviceLink && await storage.getMetadata(PENDING_DEVICE_LINK_KEY)) {
      throw new Error('This device has an unfinished QR link. Open Settings → Link a device to continue or cancel it.');
    }
    const savedDeviceId = Number(await appStorage.get(`kiyam.signal.deviceId:${userId}`) ?? '1');
    const deviceId = Number.isSafeInteger(savedDeviceId) && savedDeviceId >= 1 ? savedDeviceId : 1;

    try {
      const client = await createSignalProtocolClient({
        identity: { userId, deviceId },
        adapters: {
          storage,
          relay: new KiyamSignalRelay(() => {
            for (const listener of deviceRevokedListeners) listener();
          }),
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
        await publishMessage(normalized);
      });

      activeUserId = userId;
      activeClient = client;
      activeStorage = storage;
      client.startRelaySubscription();
      return client;
    } catch (error) {
      await storage.close();
      activeStorage = null;
      activeStorageUserId = null;
      throw error;
    }
  })();

  try {
    return await initialization;
  } finally {
    initialization = null;
    initializationUserId = null;
  }
}

export function onSignalMessage(
  listener: (message: DecryptedSignalMessage) => void,
): () => void {
  messageListeners.add(listener);
  return () => messageListeners.delete(listener);
}

export async function clearSignalLocalData(userId: string): Promise<void> {
  if (initialization) await initialization.catch(() => undefined);
  const localStore = await getSignalStorage(userId);
  if (activeClient) {
    await activeClient.stop();
    activeClient = null;
    activeUserId = null;
  }
  await localStore.clearAllKeys();
  await localStore.clearAllSessions();
  await localStore.clearAllMessageRecords();
  await localStore.clearSendLog();
  await localStore.deleteMetadata(PENDING_DEVICE_LINK_KEY);
  await localStore.close();
  activeStorage = null;
  activeStorageUserId = null;
  recentMessages.clear();
  await appStorage.remove(`kiyam.signal.deviceId:${userId}`);
  await appStorage.remove(`kiyam.signal.registrationId:${userId}`);
  await appStorage.remove(`kiyam.signal.deviceAuthToken:${userId}`);
  await appStorage.remove(`kiyam.signal.pendingDeviceAuthToken:${userId}`);
  setSignalDeviceAuth(null, null);
}

export async function stopSignalClient(): Promise<void> {
  if (initialization) await initialization.catch(() => undefined);
  const client = activeClient;
  const localStore = activeStorage;
  activeClient = null;
  activeStorage = null;
  activeStorageUserId = null;
  activeUserId = null;
  if (client) await client.stop();
  await localStore?.close();
}
