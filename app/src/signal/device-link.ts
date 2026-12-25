import { Platform } from 'react-native';
import { getRandomBytes, randomUUID } from 'expo-crypto';
import {
  decryptBackup,
  deriveTransferKeys,
  encryptBackup,
  prepareNewDeviceTransfer,
  prepareOldDeviceTransferWithBackup,
  restoreDeviceBackup,
  verifyTransferQRCode,
  wipeTransferKeys,
} from '@open-e2ee/signal-protocol-sdk/device';
import type {
  BackupIdentityKeyPair,
  BackupStorage,
  TransferKeyPair,
  TransferDeviceInfo,
} from '@open-e2ee/signal-protocol-sdk/device';
import { request, setSignalDeviceAuth } from '../api/client';
import { storage as appStorage } from '../storage';
import { getSignalClient, getSignalStorage, PENDING_DEVICE_LINK_KEY } from './client';
import { createDeviceAuthToken } from './device-auth';

type TransferQrPayload = {
  publicKey: string;
  version: number;
  timestamp: number;
  deviceType?: 'ios' | 'android';
  transferId: string;
  userId: string;
  registrationId: number;
  kiyamDeviceType: 'mobile' | 'desktop' | 'tablet' | 'web';
};

export type NewDeviceLinkSession = {
  userId: string;
  transferId: string;
  deviceId?: number;
  registrationId: number;
  deviceAuthToken: string;
  deviceType: 'mobile' | 'desktop' | 'tablet' | 'web';
  keyPair: TransferKeyPair;
  qrCode: string;
};

type TransferResponse = {
  id: string;
  status: 'PENDING' | 'APPROVED' | 'COMPLETE';
  deviceId: number | null;
  senderPublicKey: string | null;
  ciphertext: string | null;
  iv: string | null;
  authTag: string | null;
  backupVersion: number | null;
  backupTimestamp: number | null;
  backupSizeBytes: number | null;
  expiresAt: number;
};

function transferDeviceInfo(): TransferDeviceInfo {
  return Platform.OS === 'ios' || Platform.OS === 'android'
    ? { platform: Platform.OS }
    : {};
}

function newRegistrationId(): number {
  const bytes = getRandomBytes(2);
  const value = (bytes[0] << 8) | bytes[1];
  return (value % 16383) + 1;
}

function createBackupStorage(store: Awaited<ReturnType<typeof getSignalStorage>>, registrationId?: number): BackupStorage {
  const adapter: BackupStorage = {
    async getIdentityKey(): Promise<BackupIdentityKeyPair | null> {
      const identity = await store.getIdentityKey('aci');
      if (!identity) return null;
      return {
        dhKey: {
          publicKey: String(identity.dhKey.publicKey),
          privateKey: String(identity.dhKey.privateKey),
        },
        signingKey: {
          publicKey: String(identity.signingKey.publicKey),
          privateKey: String(identity.signingKey.privateKey),
        },
      };
    },
    async storeIdentityKey(key: BackupIdentityKeyPair): Promise<void> {
      if (!registrationId) throw new Error('The new device registration is missing.');
      await store.storeIdentityKey({
        dhKey: {
          publicKey: key.dhKey.publicKey,
          privateKey: key.dhKey.privateKey,
        },
        signingKey: {
          publicKey: key.signingKey.publicKey,
          privateKey: key.signingKey.privateKey,
        },
        registrationId,
      } as Parameters<typeof store.storeIdentityKey>[0], 'aci');
    },
    async runRestoreTransaction<T>(operation: (transaction: BackupStorage) => Promise<T>): Promise<T> {
      // The restore contains one identity-row write; the SQLCipher store commits
      // that write atomically and does not expose a multi-operation transaction.
      return operation(adapter);
    },
  };
  return adapter;
}

/**
 * New device: create a short-lived QR request and hold its private transfer key locally.
 * The QR carries only an ephemeral public key and non-secret routing metadata.
 */
export async function startNewDeviceLink(userId: string): Promise<NewDeviceLinkSession> {
  const activeDeviceId = Number(await appStorage.get(`kiyam.signal.deviceId:${userId}`) ?? '0');
  if (activeDeviceId > 0) {
    throw new Error('This device is already linked. Use an already linked device to approve another device.');
  }

  const registrationId = newRegistrationId();
  const transferId = randomUUID();
  const deviceAuthToken = createDeviceAuthToken();
  const prepared = await prepareNewDeviceTransfer(transferDeviceInfo());
  const deviceType: TransferQrPayload['kiyamDeviceType'] =
    Platform.OS === 'web' ? 'web' : 'mobile';

  try {
    await appStorage.set(`kiyam.signal.pendingDeviceAuthToken:${userId}`, deviceAuthToken);
    setSignalDeviceAuth(null, deviceAuthToken);
    await request<TransferResponse>('/api/signal/device-transfers', {
      method: 'POST',
      body: {
        transferId,
        registrationId,
        deviceType,
        receiverPublicKey: prepared.keyPair.publicKey,
        deviceAuthToken,
      },
    });

    const payload = JSON.parse(prepared.qrCode) as Omit<TransferQrPayload,
      'transferId' | 'userId' | 'registrationId' | 'deviceType'>;
    const qrCode = JSON.stringify({
      ...payload,
      transferId,
      userId,
      registrationId,
      kiyamDeviceType: deviceType,
    } satisfies TransferQrPayload);
    const session: NewDeviceLinkSession = {
      userId,
      transferId,
      registrationId,
      deviceAuthToken,
      deviceType,
      keyPair: prepared.keyPair,
      qrCode,
    };
    const localStore = await getSignalStorage(userId);
    await localStore.setMetadata(PENDING_DEVICE_LINK_KEY, JSON.stringify(session));
    return session;
  } catch (error) {
    await request<void>(`/api/signal/device-transfers/${encodeURIComponent(transferId)}`, {
      method: 'DELETE',
    }).catch(() => {});
    await appStorage.remove(`kiyam.signal.pendingDeviceAuthToken:${userId}`);
    setSignalDeviceAuth(null, null);
    wipeTransferKeys(prepared.keyPair);
    throw error;
  }
}

export async function getPendingNewDeviceLink(userId: string): Promise<NewDeviceLinkSession | null> {
  const localStore = await getSignalStorage(userId);
  const value = await localStore.getMetadata(PENDING_DEVICE_LINK_KEY);
  if (!value) return null;
  try {
    const session = JSON.parse(value) as NewDeviceLinkSession;
    if (session.userId !== userId || !session.transferId || !session.deviceAuthToken ||
        !session.keyPair?.privateKey || !session.keyPair?.publicKey) {
      throw new Error('Invalid pending device-link session.');
    }
    setSignalDeviceAuth(null, session.deviceAuthToken);
    return session;
  } catch {
    await localStore.deleteMetadata(PENDING_DEVICE_LINK_KEY);
    throw new Error('The saved device-link session is damaged. Cancel it and start again.');
  }
}

export async function approveNewDeviceLink(userId: string, qrCode: string): Promise<void> {
  const approvingDeviceId = Number(await appStorage.get(`kiyam.signal.deviceId:${userId}`) ?? '0');
  if (!Number.isInteger(approvingDeviceId) || approvingDeviceId < 1) {
    throw new Error('This device must be linked before it can approve another device.');
  }

  const verified = await verifyTransferQRCode(qrCode);
  const payload = JSON.parse(qrCode) as TransferQrPayload;
  if (
    payload.userId !== userId ||
    !/^[0-9a-f-]{36}$/i.test(payload.transferId) ||
    !Number.isInteger(payload.registrationId) ||
    payload.registrationId < 1 ||
    payload.registrationId > 16383 ||
    !['mobile','desktop','tablet','web'].includes(payload.kiyamDeviceType)
  ) {
    throw new Error('This QR code is not a valid Kiyam device-link request for this account.');
  }

  await getSignalClient(userId);
  const localStore = await getSignalStorage(userId);
  const prepared = await prepareOldDeviceTransferWithBackup(
    createBackupStorage(localStore),
    transferDeviceInfo(),
  );

  let encryptionKey: Uint8Array | null = null;
  let authenticationKey: Uint8Array | null = null;
  try {
    const derived = await deriveTransferKeys(prepared.keyPair.privateKey, verified.publicKey);
    encryptionKey = derived.encryptionKey;
    authenticationKey = derived.authenticationKey;
    const encrypted = await encryptBackup(await prepared.getBackup(), encryptionKey);

    await request<TransferResponse>(
      `/api/signal/device-transfers/${encodeURIComponent(payload.transferId)}/approve`,
      {
        method: 'POST',
        body: {
          registrationId: payload.registrationId,
          deviceType: payload.kiyamDeviceType,
          receiverPublicKey: verified.publicKey,
          senderPublicKey: prepared.keyPair.publicKey,
          ciphertext: encrypted.ciphertext,
          iv: encrypted.iv,
          authTag: encrypted.authTag,
          backupVersion: encrypted.metadata.version,
          backupTimestamp: encrypted.metadata.timestamp,
          backupSizeBytes: encrypted.metadata.sizeBytes,
        },
      },
    );
  } finally {
    encryptionKey?.fill(0);
    authenticationKey?.fill(0);
    wipeTransferKeys(prepared.keyPair);
  }
}

/**
 * New device: poll for the primary device's approval, decrypt the identity-only
 * transfer, restore it into the encrypted local store, and publish fresh keys.
 */
export async function finishNewDeviceLink(session: NewDeviceLinkSession): Promise<boolean> {
  setSignalDeviceAuth(null, session.deviceAuthToken);
  const response = await request<TransferResponse>(
    `/api/signal/device-transfers/${encodeURIComponent(session.transferId)}`,
  );
  if (response.status === 'PENDING') return false;
  if (!response.deviceId) {
    throw new Error('The linked device transfer is incomplete.');
  }
  if (response.status === 'APPROVED' &&
      (!response.senderPublicKey || !response.ciphertext || !response.iv || !response.authTag ||
       response.backupVersion !== 2 || response.backupTimestamp === null || response.backupSizeBytes === null)) {
    throw new Error('The encrypted identity transfer is incomplete.');
  }
  if (response.status !== 'APPROVED' && response.status !== 'COMPLETE') {
    throw new Error('The device transfer was rejected or expired.');
  }

  const localStore = await getSignalStorage(session.userId);
  session.deviceId = response.deviceId;

  if (response.status === 'APPROVED') {
    const encryptedBackup = {
      ciphertext: response.ciphertext!,
      iv: response.iv!,
      authTag: response.authTag!,
      metadata: {
        version: response.backupVersion!,
        timestamp: response.backupTimestamp!,
        sizeBytes: response.backupSizeBytes!,
      },
    };
    const derived = await deriveTransferKeys(session.keyPair.privateKey, response.senderPublicKey!);
    try {
      const backup = await decryptBackup(encryptedBackup, derived.encryptionKey);
      const restored = await restoreDeviceBackup(
        backup,
        createBackupStorage(localStore, session.registrationId),
      );
      if (restored.status !== 'complete') {
        throw restored.error ?? new Error('The account identity could not be restored.');
      }
    } finally {
      derived.encryptionKey.fill(0);
      derived.authenticationKey.fill(0);
    }
  }

  await appStorage.set(`kiyam.signal.deviceId:${session.userId}`, String(session.deviceId));
  await appStorage.set(`kiyam.signal.registrationId:${session.userId}`, String(session.registrationId));
  await appStorage.set(`kiyam.signal.deviceAuthToken:${session.userId}`, session.deviceAuthToken);
  setSignalDeviceAuth(session.deviceId, session.deviceAuthToken);

  await getSignalClient(session.userId, { allowPendingDeviceLink: true });

  if (response.status === 'APPROVED') {
    await request<void>(
      `/api/signal/device-transfers/${encodeURIComponent(session.transferId)}/complete?deviceId=${session.deviceId}`,
      { method: 'POST' },
    );
  }

  await localStore.deleteMetadata(PENDING_DEVICE_LINK_KEY);
  await appStorage.remove(`kiyam.signal.pendingDeviceAuthToken:${session.userId}`);
  wipeTransferKeys(session.keyPair);
  return true;
}

export async function cancelNewDeviceLink(session: NewDeviceLinkSession): Promise<void> {
  setSignalDeviceAuth(null, session.deviceAuthToken);
  await request<void>(
    `/api/signal/device-transfers/${encodeURIComponent(session.transferId)}`,
    { method: 'DELETE' },
  ).catch(() => {});
  const localStore = await getSignalStorage(session.userId).catch(() => null);
  await localStore?.deleteMetadata(PENDING_DEVICE_LINK_KEY);
  await appStorage.remove(`kiyam.signal.pendingDeviceAuthToken:${session.userId}`);
  setSignalDeviceAuth(null, null);
  wipeTransferKeys(session.keyPair);
}
