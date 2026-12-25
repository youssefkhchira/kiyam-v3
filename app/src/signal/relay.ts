import type {
  DeviceInfo,
  DeviceRegistration,
  Envelope,
  PreKeyBundle,
  PreKeyInventory,
  PreKeyUpload,
  SignalProtocolRelayConnectionState,
  SignalProtocolRelayServer,
  Unsubscribe,
} from '@open-e2ee/signal-protocol-sdk/remote/signal-relay/types';
import { request } from '../api/client';
import { randomUUID } from 'expo-crypto';

type DeviceDto = {
  deviceId: number;
  registrationId: number;
  deviceType: 'mobile' | 'desktop' | 'tablet' | 'web';
  encryptedDeviceName?: string | null;
  registered: boolean;
  linked: boolean;
  enabled: boolean;
  lastSeenAt?: number | null;
};

type InventoryDto = {
  ecSignedPreKey: PreKeyInventory['ecSignedPreKey'];
  kemLastResortPreKey: PreKeyInventory['kemLastResortPreKey'];
  ecOneTimePreKeyCount: number;
  kemOneTimePreKeyCount: number;
};

type EnvelopeDto = Omit<Envelope, 'ciphertext'> & {
  id: string;
  ciphertext: string;
  serverTimestamp: number;
};

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function encodeBase64(bytes: Uint8Array): string {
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

function decodeBase64(value: string): Uint8Array {
  const clean = value.replace(/\s/g, '');
  const output: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of clean) {
    if (char === '=') break;
    const digit = alphabet.indexOf(char);
    if (digit < 0) throw new Error('Invalid base64 value returned by the Kiyam relay.');
    buffer = (buffer << 6) | digit;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output.push((buffer >> bits) & 255);
    }
  }
  return Uint8Array.from(output);
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function asBytes(value: string | Uint8Array): Uint8Array {
  return typeof value === 'string' ? decodeBase64(value) : value;
}

function asBase64(value: string | Uint8Array): string {
  return typeof value === 'string' ? value : encodeBase64(value);
}

function numericId(value: string): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid Kiyam account ID.');
  return id;
}

const unsupportedGroupOperation = async (): Promise<never> => {
  throw new Error('Kiyam group relay operations are not enabled yet.');
};

/**
 * Authenticated transport adapter for the Kiyam Spring Boot relay.
 *
 * The adapter carries public identity/prekey material and opaque ciphertext
 * only. Private keys and decrypted message content remain inside the SDK.
 */
export class KiyamSignalRelay implements SignalProtocolRelayServer {
  constructor(private readonly onDeviceRevoked?: () => void) {}
  private state: SignalProtocolRelayConnectionState = {
    state: 'stopped',
    since: Date.now(),
  };
  private readonly stateListeners = new Set<(state: SignalProtocolRelayConnectionState) => void>();
  private publicationQueue: Promise<void> = Promise.resolve();

  get relayConnectionState(): SignalProtocolRelayConnectionState {
    return this.state;
  }

  private setState(state: SignalProtocolRelayConnectionState['state']): void {
    if (this.state.state === state) return;
    this.state = { state, since: Date.now() };
    for (const listener of this.stateListeners) listener(this.state);
  }

  subscribeRelayConnectionState(listener: (state: SignalProtocolRelayConnectionState) => void): Unsubscribe {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  async send(envelope: Envelope): Promise<{
    messageId: string;
    serverTimestamp: number;
    duplicate?: boolean;
    expiresAt?: number;
    deviceSetChecked?: boolean;
    needsSync?: boolean;
  }> {
    const result = await request<{
      messageId: string;
      serverTimestamp: number;
      duplicate?: boolean;
      expiresAt?: number;
      deviceSetChecked?: boolean;
      needsSync?: boolean;
    }>('/api/signal/envelopes', {
      method: 'POST',
      body: {
        targetUserId: numericId(envelope.targetUserId),
        targetDeviceId: envelope.targetDeviceId,
        senderDeviceId: envelope.senderDeviceId,
        messageType: envelope.messageType,
        deliveryClass: envelope.deliveryClass,
        timestamp: envelope.timestamp,
        clientMessageId: envelope.clientMessageId ?? randomUUID(),
        contentKind: envelope.contentKind,
        operationEpochMilliseconds: envelope.operationEpochMilliseconds,
        declaredDeviceIds: envelope.declaredDeviceIds,
        recipientRegistrationId: envelope.recipientRegistrationId,
        contentHint: envelope.contentHint,
        ciphertext: asBase64(envelope.ciphertext),
      },
    });
    return result;
  }

  subscribe(
    userId: string,
    deviceId: number,
    onEnvelope: (envelope: Envelope) => void | Promise<void>,
    options?: { onBatchStart?: () => void; onBatchEnd?: () => void },
  ): Unsubscribe {
    let stopped = false;
    let polling = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const poll = async () => {
      if (stopped || polling) return;
      polling = true;
      this.setState('connecting');
      try {
        const rows = await request<EnvelopeDto[]>(`/api/signal/envelopes?deviceId=${deviceId}`);
        if (stopped) return;
        this.setState('connected');
        if (rows.length) options?.onBatchStart?.();
        for (const row of rows) {
          if (stopped) break;
          const envelope: Envelope = {
            ...row,
            targetUserId: String(row.targetUserId),
            senderUserId: String(row.senderUserId),
            ciphertext: decodeBase64(row.ciphertext),
          };
          await onEnvelope(envelope);
          await request<void>(`/api/signal/envelopes/${encodeURIComponent(row.id)}/ack?deviceId=${deviceId}`, {
            method: 'POST',
          });
        }
        if (rows.length) options?.onBatchEnd?.();
      } catch (error) {
        const status = (error as Error & { status?: number }).status;
        // A primary device can safely recreate its relay record after an
        // account-authenticated 404. The server permits this only when no
        // other enabled device exists; secondary devices must use QR linking.
        if (status === 404 && deviceId === 1) {
          try {
            await this.registerDevice(userId, { deviceId: 1, deviceType: 'mobile' });
            this.setState('reconnecting');
            console.info('[Signal relay] Primary device registration restored; polling will retry.');
            return;
          } catch (recoveryError) {
            console.warn('[Signal relay] Primary device recovery was rejected.', recoveryError);
          }
        }
        if (status === 403 || status === 404) {
          stopped = true;
          if (timer) clearInterval(timer);
          this.setState('stopped');
          this.onDeviceRevoked?.();
          return;
        }
        this.setState('reconnecting');
        console.warn('[Signal relay] Poll failed.', {
          status: status ?? 'unknown',
          message: error instanceof Error ? error.message : String(error),
        });
      } finally {
        polling = false;
      }
    };
    void poll();
    timer = setInterval(() => void poll(), 2000);
    return () => {
      stopped = true;
      if (timer) clearInterval(timer);
      this.setState('stopped');
    };
  }

  async markDelivered(envelopeId: string): Promise<void> {
    // The polling subscription acknowledges only after the decrypt callback
    // resolves, so this is intentionally a no-op for this transport.
    void envelopeId;
  }

  async getDevices(userId: string): Promise<DeviceInfo[]> {
    const rows = await request<DeviceDto[]>(`/api/signal/devices/${numericId(userId)}`);
    return rows.map((row) => ({
      deviceId: row.deviceId,
      deviceType: row.deviceType,
      encryptedDeviceName: row.encryptedDeviceName
        ? toArrayBuffer(decodeBase64(row.encryptedDeviceName))
        : undefined,
      registered: row.registered,
      linked: row.linked,
      enabled: row.enabled,
      lastSeenAt: row.lastSeenAt ?? null,
    }));
  }

  async registerDevice(userId: string, device: DeviceRegistration): Promise<number> {
    numericId(userId);
    const deviceId = device.deviceId ?? 1;
    const result = await request<{ deviceId: number }>('/api/signal/devices', {
      method: 'POST',
      body: {
        deviceId,
        deviceType: device.deviceType ?? 'mobile',
        encryptedDeviceName: device.encryptedDeviceName
          ? encodeBase64(new Uint8Array(device.encryptedDeviceName))
          : undefined,
      },
    });
    if (!Number.isSafeInteger(result.deviceId) || result.deviceId < 1 || result.deviceId > 5) {
      throw new Error('The Kiyam relay returned an invalid device ID.');
    }
    return result.deviceId;
  }

  async removeDevice(userId: string, deviceId: number): Promise<void> {
    await request<void>(`/api/signal/devices/${deviceId}`, { method: 'DELETE' });
    void userId;
  }

  async provisionIdentityKey(input: Parameters<SignalProtocolRelayServer['provisionIdentityKey']>[0]): Promise<void> {
    if (numericId(input.userId) < 1) throw new Error('Invalid account ID.');
    await request<void>(`/api/signal/identity?deviceId=${input.deviceId}`, {
      method: 'PUT',
      body: { identity: input.identity, registrationId: input.registrationId },
    });
  }

  async rotateIdentityKey(input: Parameters<SignalProtocolRelayServer['rotateIdentityKey']>[0]): Promise<void> {
    void input;
    throw new Error('Identity rotation is not available on the Kiyam relay yet.');
  }

  async getIdentityKey(userId: string): Promise<Parameters<SignalProtocolRelayServer['provisionIdentityKey']>[0]['identity'] | null> {
    try {
      return await request(`/api/signal/identity/${numericId(userId)}`);
    } catch (error) {
      if (String(error).includes('404') || String(error).toLowerCase().includes('not found')) return null;
      throw error;
    }
  }

  async uploadPreKeys(userId: string, deviceId: number, keys: PreKeyUpload[]): Promise<void> {
    await request<void>(`/api/signal/prekeys?deviceId=${deviceId}`, {
      method: 'POST',
      body: { keys },
    });
    void userId;
  }

  async fetchPreKeyBundle(userId: string, deviceId: number): Promise<PreKeyBundle | null> {
    try {
      return await request<PreKeyBundle>(
        `/api/signal/prekeys/${numericId(userId)}/${deviceId}`,
      );
    } catch (error) {
      if (String(error).includes('404') || String(error).toLowerCase().includes('not found')) return null;
      throw error;
    }
  }

  async getPreKeyCount(userId: string, deviceId: number, type: 'ec' | 'kem'): Promise<number> {
    const counts = await request<{ ec: number; kem: number }>(
      `/api/signal/prekeys/${numericId(userId)}/${deviceId}/count`,
    );
    return counts[type];
  }

  async getPreKeyInventory(userId: string, deviceId: number): Promise<PreKeyInventory> {
    const result = await request<InventoryDto>(
      `/api/signal/prekeys/${numericId(userId)}/${deviceId}/inventory`,
    );
    return result;
  }

  async clearStaleKemPreKeys(userId: string, deviceId: number): Promise<{ cleared: number }> {
    const result = await request<{ cleared: number }>(
      `/api/signal/prekeys/stale-kem?deviceId=${deviceId}`,
      { method: 'DELETE' },
    );
    void userId;
    return result;
  }

  async publishPlannedPreKeys(
    userId: string,
    deviceId: number,
    plan: Parameters<SignalProtocolRelayServer['publishPlannedPreKeys']>[2],
  ): Promise<void> {
    const run = async () => {
      const inventory = await this.getPreKeyInventory(userId, deviceId);
      const uploads = await plan(inventory);
      if (uploads.length) await this.uploadPreKeys(userId, deviceId, [...uploads]);
    };
    const next = this.publicationQueue.then(run, run);
    this.publicationQueue = next.then(() => undefined, () => undefined);
    await next;
  }

  async getEcSignedPreKeyMetadata(userId: string, deviceId: number) {
    return (await this.getPreKeyInventory(userId, deviceId)).ecSignedPreKey;
  }

  async getKemLastResortPreKeyMetadata(userId: string, deviceId: number) {
    return (await this.getPreKeyInventory(userId, deviceId)).kemLastResortPreKey;
  }

  async getActiveDevices(userId: string): Promise<Parameters<SignalProtocolRelayServer['getActiveDevices']>[0] extends never ? never : import('@open-e2ee/signal-protocol-sdk/remote/signal-relay/types').GroupMemberDevice[]> {
    return (await this.getDevices(userId)).filter((device) => device.enabled && device.registered)
      .map((device) => ({ userId, deviceId: device.deviceId }));
  }

  async createGroupState(...args: Parameters<SignalProtocolRelayServer['createGroupState']>): Promise<void> {
    return unsupportedGroupOperation();
  }
  async getGroupState(...args: Parameters<SignalProtocolRelayServer['getGroupState']>): ReturnType<SignalProtocolRelayServer['getGroupState']> {
    return unsupportedGroupOperation();
  }
  async getGroupJoinInfo(...args: Parameters<SignalProtocolRelayServer['getGroupJoinInfo']>): ReturnType<SignalProtocolRelayServer['getGroupJoinInfo']> {
    return unsupportedGroupOperation();
  }
  async getGroupChanges(...args: Parameters<SignalProtocolRelayServer['getGroupChanges']>): ReturnType<SignalProtocolRelayServer['getGroupChanges']> {
    return unsupportedGroupOperation();
  }
  async submitGroupChange(...args: Parameters<SignalProtocolRelayServer['submitGroupChange']>): ReturnType<SignalProtocolRelayServer['submitGroupChange']> {
    return unsupportedGroupOperation();
  }
  async issueAuthCredential(...args: Parameters<SignalProtocolRelayServer['issueAuthCredential']>): ReturnType<SignalProtocolRelayServer['issueAuthCredential']> {
    return unsupportedGroupOperation();
  }
}
