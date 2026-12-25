import assert from 'node:assert/strict';
import {
  prepareNewDeviceTransfer,
  verifyTransferQRCode,
  deriveTransferKeys,
  encryptBackup,
  decryptBackup,
} from '@open-e2ee/signal-protocol-sdk/device';

const oldDevice = await prepareNewDeviceTransfer({ platform: 'android', appVersion: 'ci-smoke' });
const newDevice = await prepareNewDeviceTransfer({ platform: 'android', appVersion: 'ci-smoke' });

const verifiedQr = await verifyTransferQRCode(newDevice.qrCode);
assert.equal(verifiedQr.publicKey, newDevice.keyPair.publicKey);

const oldKeys = await deriveTransferKeys(oldDevice.keyPair.privateKey, newDevice.keyPair.publicKey);
const newKeys = await deriveTransferKeys(newDevice.keyPair.privateKey, oldDevice.keyPair.publicKey);

try {
  assert.deepEqual(Buffer.from(oldKeys.encryptionKey), Buffer.from(newKeys.encryptionKey));
  assert.deepEqual(Buffer.from(oldKeys.authenticationKey), Buffer.from(newKeys.authenticationKey));

  const testKey = Buffer.alloc(32, 7).toString('base64');
  const backup = {
    version: 2,
    timestamp: Date.now(),
    deviceInfo: { platform: 'android', appVersion: 'ci-smoke' },
    identityKey: {
      dhKey: { publicKey: testKey, privateKey: testKey },
      signingKey: { publicKey: testKey, privateKey: testKey },
    },
  };
  const encrypted = await encryptBackup(backup, oldKeys.encryptionKey);
  const restored = await decryptBackup(encrypted, newKeys.encryptionKey);
  assert.deepEqual(restored, backup);
} finally {
  oldKeys.encryptionKey.fill(0);
  oldKeys.authenticationKey.fill(0);
  newKeys.encryptionKey.fill(0);
  newKeys.authenticationKey.fill(0);
}

console.log('Signal QR + ECDH + AES-GCM transfer smoke test passed.');
