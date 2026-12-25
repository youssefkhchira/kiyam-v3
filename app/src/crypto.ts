
import nacl from 'tweetnacl';
import {
  decodeBase64,
  decodeUTF8,
  encodeBase64,
  encodeUTF8,
} from 'tweetnacl-util';
import * as Crypto from 'expo-crypto';
import { storage } from './storage';

export type KeyPair = {
  pub: string;
  sec: string;
};

export type EncryptionBackup = {
  publicKey: string;
  encryptedPrivateKey: string;
  nonce: string;
  version: number;
};

export type CreatedEncryptionBackup = {
  recoveryCode: string;
  backup: EncryptionBackup;
};

const BACKUP_VERSION = 1;

const keyName = (userId: number) => `kiyam.keys.${userId}`;

// --------------------------------------------------
// SECURE RANDOM GENERATION
// --------------------------------------------------

nacl.setPRNG((target, length) => {
  const random = Crypto.getRandomBytes(length);

  for (let i = 0; i < length; i++) {
    target[i] = random[i];
  }

  random.fill(0);
});

// --------------------------------------------------
// VALIDATION
// --------------------------------------------------

function decodeBase64Strict(
  value: string,
  field: string,
): Uint8Array {
  if (!value || typeof value !== 'string') {
    throw new Error(`Missing ${field}`);
  }

  let decoded: Uint8Array;

  try {
    decoded = decodeBase64(value);
  } catch {
    throw new Error(`Invalid ${field}`);
  }

  if (decoded.length === 0) {
    throw new Error(`Empty ${field}`);
  }

  return decoded;
}

export function isValidPublicKey(publicKey: string): boolean {
  try {
    return decodeBase64Strict(
      publicKey,
      'public key',
    ).length === nacl.box.publicKeyLength;
  } catch {
    return false;
  }
}

export function isValidKeyPair(keys: KeyPair | null): boolean {
  if (!keys) return false;

  try {
    const publicKey = decodeBase64Strict(
      keys.pub,
      'public key',
    );

    const secretKey = decodeBase64Strict(
      keys.sec,
      'private key',
    );

    if (
      publicKey.length !== nacl.box.publicKeyLength ||
      secretKey.length !== nacl.box.secretKeyLength
    ) {
      return false;
    }

    const derived = nacl.box.keyPair.fromSecretKey(secretKey);

    return nacl.verify(publicKey, derived.publicKey);
  } catch {
    return false;
  }
}

// --------------------------------------------------
// LOCAL KEY STORAGE
// --------------------------------------------------

export async function loadKeys(
  userId: number,
): Promise<KeyPair | null> {
  const raw = await storage.get(keyName(userId));

  if (!raw) return null;

  try {
    const keys = JSON.parse(raw) as KeyPair;

    return isValidKeyPair(keys) ? keys : null;
  } catch {
    return null;
  }
}

export async function saveKeys(
  userId: number,
  keys: KeyPair,
): Promise<void> {
  if (!isValidKeyPair(keys)) {
    throw new Error('Invalid encryption key pair');
  }

  await storage.set(
    keyName(userId),
    JSON.stringify(keys),
  );
}

export async function removeKeys(
  userId: number,
): Promise<void> {
  await storage.remove(keyName(userId));
}

// --------------------------------------------------
// GENERATE A NEW IDENTITY
// --------------------------------------------------

// --------------------------------------------------
// GENERATE A NEW IDENTITY
// --------------------------------------------------


export function generateKeys(): KeyPair {
  const pair = nacl.box.keyPair();

  const keys: KeyPair = {
    pub: encodeBase64(pair.publicKey),
    sec: encodeBase64(pair.secretKey),
  };

  if (!isValidKeyPair(keys)) {
    throw new Error('Generated encryption keys are invalid.');
  }

  return keys;
}


export async function createKeys(
  userId: number,
): Promise<KeyPair> {
  const keys = generateKeys();

  await saveKeys(userId, keys);

  return keys;
}

// --------------------------------------------------
// CREATE ENCRYPTED PRIVATE-KEY BACKUP
// --------------------------------------------------

export function createEncryptionBackup(
  keys: KeyPair,
): CreatedEncryptionBackup {
  if (!isValidKeyPair(keys)) {
    throw new Error('Invalid encryption identity');
  }

  const secretKey = decodeBase64(keys.sec);

  // The recovery code itself is a random 256-bit secret.
  // It is NOT derived from the account password.
  const recoveryKey = nacl.randomBytes(
    nacl.secretbox.keyLength,
  );

  const nonce = nacl.randomBytes(
    nacl.secretbox.nonceLength,
  );

  const encrypted = nacl.secretbox(
    secretKey,
    nonce,
    recoveryKey,
  );

  const recoveryCode = encodeBase64(recoveryKey);

  const backup: EncryptionBackup = {
    publicKey: keys.pub,
    encryptedPrivateKey: encodeBase64(encrypted),
    nonce: encodeBase64(nonce),
    version: BACKUP_VERSION,
  };

  secretKey.fill(0);
  recoveryKey.fill(0);

  return {
    recoveryCode,
    backup,
  };
}

// --------------------------------------------------
// RESTORE PRIVATE KEY FROM ENCRYPTED BACKUP
// --------------------------------------------------

export function restoreEncryptionBackup(
  backup: EncryptionBackup,
  recoveryCode: string,
): KeyPair {
  if (backup.version !== BACKUP_VERSION) {
    throw new Error('Unsupported encryption backup version');
  }

  const recoveryKey = decodeBase64Strict(
    recoveryCode.trim(),
    'recovery code',
  );

  const nonce = decodeBase64Strict(
    backup.nonce,
    'backup nonce',
  );

  const encrypted = decodeBase64Strict(
    backup.encryptedPrivateKey,
    'encrypted private key',
  );

  const expectedPublicKey = decodeBase64Strict(
    backup.publicKey,
    'public key',
  );

  if (recoveryKey.length !== nacl.secretbox.keyLength) {
    throw new Error('Invalid recovery code length');
  }

  if (nonce.length !== nacl.secretbox.nonceLength) {
    throw new Error('Invalid backup nonce');
  }

  if (expectedPublicKey.length !== nacl.box.publicKeyLength) {
    throw new Error('Invalid account public key');
  }

  const decrypted = nacl.secretbox.open(
    encrypted,
    nonce,
    recoveryKey,
  );

  recoveryKey.fill(0);

  if (!decrypted) {
    throw new Error(
      'Recovery failed. Check your recovery code.',
    );
  }

  if (decrypted.length !== nacl.box.secretKeyLength) {
    decrypted.fill(0);
    throw new Error('Invalid recovered private key');
  }

  const derived = nacl.box.keyPair.fromSecretKey(decrypted);

  const matches = nacl.verify(
    expectedPublicKey,
    derived.publicKey,
  );

  if (!matches) {
    decrypted.fill(0);
    throw new Error(
      'Recovered key does not match this account',
    );
  }

  const keys: KeyPair = {
    pub: encodeBase64(derived.publicKey),
    sec: encodeBase64(decrypted),
  };

  decrypted.fill(0);

  if (!isValidKeyPair(keys)) {
    throw new Error('Recovered encryption identity is invalid');
  }

  return keys;
}

// --------------------------------------------------
// MESSAGE ENCRYPTION
// --------------------------------------------------

export function encryptMessage(
  text: string,
  recipientPublicKey: string,
  mine: KeyPair,
) {
  if (!isValidKeyPair(mine)) {
    throw new Error('Your encryption identity is unavailable');
  }

  const recipientKey = decodeBase64Strict(
    recipientPublicKey,
    'recipient public key',
  );

  if (recipientKey.length !== nacl.box.publicKeyLength) {
    throw new Error('Invalid recipient public key');
  }

  const nonce = nacl.randomBytes(nacl.box.nonceLength);

  const message = decodeUTF8(text);
  const secretKey = decodeBase64(mine.sec);

  try {
    return {
      nonce: encodeBase64(nonce),

      bodyForRecipient: encodeBase64(
        nacl.box(
          message,
          nonce,
          recipientKey,
          secretKey,
        ),
      ),

      bodyForSender: encodeBase64(
        nacl.box(
          message,
          nonce,
          decodeBase64(mine.pub),
          secretKey,
        ),
      ),
    };
  } finally {
    secretKey.fill(0);
    message.fill(0);
  }
}

// --------------------------------------------------
// MESSAGE DECRYPTION
// --------------------------------------------------

export function decryptMessage(
  body: string,
  nonce: string,
  fromMe: boolean,
  peerPublicKey: string | null | undefined,
  mine: KeyPair | null,
): string | null {
  if (!mine || !isValidKeyPair(mine)) {
    return null;
  }

  try {
    const otherPublicKey = fromMe
      ? mine.pub
      : peerPublicKey;

    if (!otherPublicKey) return null;

    const ciphertext = decodeBase64Strict(
      body,
      'message ciphertext',
    );

    const nonceBytes = decodeBase64Strict(
      nonce,
      'message nonce',
    );

    const publicKey = decodeBase64Strict(
      otherPublicKey,
      'sender public key',
    );

    if (
      nonceBytes.length !== nacl.box.nonceLength ||
      publicKey.length !== nacl.box.publicKeyLength
    ) {
      return null;
    }

    const secretKey = decodeBase64(mine.sec);

    try {
      const opened = nacl.box.open(
        ciphertext,
        nonceBytes,
        publicKey,
        secretKey,
      );

      return opened ? encodeUTF8(opened) : null;
    } finally {
      secretKey.fill(0);
    }
  } catch {
    return null;
  }
}
