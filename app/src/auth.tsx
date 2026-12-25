
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { api } from './api';
import { setOnUnauthorized, setToken } from './api/client';
import { User } from './api/types';

import {
  generateKeys,
  createEncryptionBackup,
  restoreEncryptionBackup,
  saveKeys,
  loadKeys,
  KeyPair,
  EncryptionBackup,
} from './crypto';

import { storage } from './storage';

type EncryptionStatus =
  | 'ready'
  | 'setup-required'
  | 'recovery-required'
  | 'error';

type Ctx = {
  user: User | null;
  keys: KeyPair | null;
  loading: boolean;

  encryptionStatus: EncryptionStatus;
  encryptionError: string | null;
  recoveryCode: string | null;

  login: (
    login: string,
    password: string
  ) => Promise<void>;

  register: (data: {
    username: string;
    email: string;
    password: string;
    displayName: string;
    lang: string;
  }) => Promise<void>;

  beginEncryptionSetup: () => Promise<void>;
  confirmEncryptionSetup: () => Promise<void>;

  beginNewEncryptionIdentity: () => Promise<void>;
  confirmEncryptionIdentityReplacement: (
    password: string
  ) => Promise<void>;

  restoreEncryption: (code: string) => Promise<void>;

  logout: () => Promise<void>;
  setUser: (user: User) => void;
};

const AuthCtx = createContext<Ctx>(null as any);

function isNotFoundError(error: unknown): boolean {
  const message = error instanceof Error
    ? error.message.toLowerCase()
    : String(error).toLowerCase();

  return (
    message.includes('404') ||
    message.includes('not found') ||
    message.includes('no encryption backup')
  );
}

export function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [keys, setKeys] = useState<KeyPair | null>(null);
  const [loading, setLoading] = useState(true);

  const [encryptionStatus, setEncryptionStatus] =
    useState<EncryptionStatus>('setup-required');

  const [encryptionError, setEncryptionError] =
    useState<string | null>(null);

  const [recoveryCode, setRecoveryCode] =
    useState<string | null>(null);

  const [pendingBackup, setPendingBackup] =
    useState<EncryptionBackup | null>(null);

  const [pendingKeys, setPendingKeys] =
    useState<KeyPair | null>(null);

  const [remoteBackup, setRemoteBackup] =
    useState<EncryptionBackup | null>(null);

  const [replacementPending, setReplacementPending] =
    useState(false);

  // --------------------------------------------------
  // INITIALIZE ACCOUNT ENCRYPTION IDENTITY
  // --------------------------------------------------

  const ensureKeys = useCallback(
    async (account: User) => {
      setUser(account);
      setKeys(null);
      setRecoveryCode(null);
      setPendingBackup(null);
      setPendingKeys(null);
      setRemoteBackup(null);
      setReplacementPending(false);
      setEncryptionError(null);

      try {
        const localKeys = await loadKeys(account.id);

        let backup: EncryptionBackup | null = null;

        try {
          backup = await api.getEncryptionBackup();
        } catch (error) {
          if (!isNotFoundError(error)) {
            throw error;
          }
        }

        setRemoteBackup(backup);

        // A server backup already exists.
        if (backup) {
          if (
            account.publicKey &&
            account.publicKey !== backup.publicKey
          ) {
            throw new Error(
              'The account public key does not match its encryption backup.'
            );
          }

          // Reuse a matching local identity.
          if (localKeys) {
            if (localKeys.pub !== backup.publicKey) {
              throw new Error(
                'The local encryption identity does not match the server backup.'
              );
            }

            setKeys(localKeys);
            setEncryptionStatus('ready');
            return;
          }

          // Another device must restore using the recovery code.
          setEncryptionStatus('recovery-required');
          return;
        }

        // No backup exists, but local keys do.
        if (localKeys) {
          if (
            account.publicKey &&
            account.publicKey !== localKeys.pub
          ) {
            throw new Error(
              'The local encryption identity does not match the account.'
            );
          }

          setKeys(localKeys);
          setEncryptionStatus('setup-required');
          return;
        }

        // Public key exists but backup is missing.
        if (account.publicKey) {
          setEncryptionStatus('recovery-required');

          setEncryptionError(
            'This account has an existing encryption identity, ' +
            'but no encrypted recovery backup is available. ' +
            'Restore the original identity if possible, or explicitly create a new one.'
          );

          return;
        }

        // New account.
        setEncryptionStatus('setup-required');
      } catch (error) {
        console.error('[E2EE] Initialization failed:', error);

        setEncryptionStatus('error');

        setEncryptionError(
          error instanceof Error
            ? error.message
            : 'Could not initialize encryption.'
        );
      }
    },
    []
  );

  // --------------------------------------------------
  // FIRST-TIME ENCRYPTION SETUP
  // --------------------------------------------------

  const beginEncryptionSetup = useCallback(async () => {
    if (!user) {
      throw new Error('You must be logged in.');
    }

    if (encryptionStatus === 'ready') {
      throw new Error('Encryption is already configured.');
    }

    if (remoteBackup || user.publicKey && !keys) {
      throw new Error(
        'An existing encryption identity must be restored or explicitly replaced.'
      );
    }

    try {
      setEncryptionError(null);

      // Generate in memory. Do not overwrite stored keys yet.
      const currentKeys = keys ?? generateKeys();

      const created = createEncryptionBackup(currentKeys);

      setPendingKeys(currentKeys);
      setPendingBackup(created.backup);
      setRecoveryCode(created.recoveryCode);
      setReplacementPending(false);
    } catch (error) {
      setEncryptionError(
        error instanceof Error
          ? error.message
          : 'Could not create the encryption backup.'
      );

      throw error;
    }
  }, [user, keys, remoteBackup, encryptionStatus]);

  // --------------------------------------------------
  // CONFIRM FIRST-TIME SETUP
  // --------------------------------------------------

  const confirmEncryptionSetup = useCallback(async () => {
    if (!user || !pendingKeys || !pendingBackup || !recoveryCode) {
      throw new Error(
        'Generate and save your recovery code first.'
      );
    }

    if (replacementPending) {
      throw new Error(
        'This is an identity replacement. Use the replacement confirmation instead.'
      );
    }

    try {
      setEncryptionError(null);

      // Backend accepts this only if no identity exists.
      await api.saveEncryptionBackup(pendingBackup);

      // Persist local keys only after server success.
      await saveKeys(user.id, pendingKeys);

      setUser({
        ...user,
        publicKey: pendingBackup.publicKey,
      });

      setKeys(pendingKeys);
      setRemoteBackup(pendingBackup);

      setPendingKeys(null);
      setPendingBackup(null);
      setRecoveryCode(null);

      setEncryptionStatus('ready');
    } catch (error) {
      setEncryptionError(
        error instanceof Error
          ? error.message
          : 'Could not save the encryption backup.'
      );

      throw error;
    }
  }, [
    user,
    pendingKeys,
    pendingBackup,
    recoveryCode,
    replacementPending,
  ]);

  // --------------------------------------------------
  // BEGIN EXPLICIT NEW IDENTITY REPLACEMENT
  // --------------------------------------------------

  const beginNewEncryptionIdentity = useCallback(async () => {
    if (!user) {
      throw new Error('You must be logged in.');
    }

    try {
      setEncryptionError(null);

      // Generate a new identity in memory.
      // The existing local private key remains untouched.
      const newKeys = generateKeys();

      const created = createEncryptionBackup(newKeys);

      setPendingKeys(newKeys);
      setPendingBackup(created.backup);
      setRecoveryCode(created.recoveryCode);
      setReplacementPending(true);
    } catch (error) {
      setEncryptionError(
        error instanceof Error
          ? error.message
          : 'Could not create a new encryption identity.'
      );

      throw error;
    }
  }, [user]);

  // --------------------------------------------------
  // CONFIRM EXPLICIT IDENTITY REPLACEMENT
  // --------------------------------------------------

  const confirmEncryptionIdentityReplacement = useCallback(
    async (password: string) => {
      if (!user) {
        throw new Error('You must be logged in.');
      }

      if (!password.trim()) {
        throw new Error('Your account password is required.');
      }

      if (
        !replacementPending ||
        !pendingKeys ||
        !pendingBackup ||
        !recoveryCode
      ) {
        throw new Error(
          'Create a new identity and save its recovery code first.'
        );
      }

      try {
        setEncryptionError(null);

        // Explicit password-protected backend replacement.
        await api.replaceEncryptionBackup(
          password,
          pendingBackup
        );

        // Only overwrite the local key after server success.
        await saveKeys(user.id, pendingKeys);

        setUser({
          ...user,
          publicKey: pendingBackup.publicKey,
        });

        setKeys(pendingKeys);
        setRemoteBackup(pendingBackup);

        setPendingKeys(null);
        setPendingBackup(null);
        setRecoveryCode(null);
        setReplacementPending(false);

        setEncryptionStatus('ready');
      } catch (error) {
        setEncryptionError(
          error instanceof Error
            ? error.message
            : 'Could not replace the encryption identity.'
        );

        throw error;
      }
    },
    [
      user,
      replacementPending,
      pendingKeys,
      pendingBackup,
      recoveryCode,
    ]
  );

  // --------------------------------------------------
  // RESTORE IDENTITY ON ANOTHER DEVICE
  // --------------------------------------------------

  const restoreEncryption = useCallback(
    async (code: string) => {
      if (!user) {
        throw new Error('You must be logged in.');
      }

      try {
        setEncryptionError(null);

        const backup =
          remoteBackup ?? await api.getEncryptionBackup();

        const restoredKeys = restoreEncryptionBackup(
          backup,
          code.trim()
        );

        if (
          user.publicKey &&
          restoredKeys.pub !== user.publicKey
        ) {
          throw new Error(
            'The recovered identity does not match this account.'
          );
        }

        if (restoredKeys.pub !== backup.publicKey) {
          throw new Error(
            'The recovered key does not match the server backup.'
          );
        }

        await saveKeys(user.id, restoredKeys);

        setKeys(restoredKeys);
        setRemoteBackup(backup);
        setRecoveryCode(null);
        setPendingBackup(null);
        setPendingKeys(null);
        setReplacementPending(false);

        setEncryptionStatus('ready');
      } catch (error) {
        setEncryptionStatus('recovery-required');

        setEncryptionError(
          error instanceof Error
            ? error.message
            : 'Could not restore the encryption identity.'
        );

        throw error;
      }
    },
    [user, remoteBackup]
  );

  // --------------------------------------------------
  // LOGOUT
  // --------------------------------------------------

  const logout = useCallback(async () => {
    setToken(null);

    await storage.remove('kiyam.token');

    // Never delete encryption keys during logout.
    setUser(null);
    setKeys(null);

    setRecoveryCode(null);
    setPendingBackup(null);
    setPendingKeys(null);
    setRemoteBackup(null);
    setReplacementPending(false);
    setEncryptionError(null);

    setEncryptionStatus('setup-required');
  }, []);

  // --------------------------------------------------
  // RESTORE SESSION
  // --------------------------------------------------

  useEffect(() => {
    let active = true;

    setOnUnauthorized(() => {
      if (active) {
        void logout();
      }
    });

    const initialize = async () => {
      try {
        const token = await storage.get('kiyam.token');

        if (token) {
          setToken(token);

          try {
            const account = await api.me();

            if (active) {
              await ensureKeys(account);
            }
          } catch {
            if (active) {
              await logout();
            }
          }
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void initialize();

    return () => {
      active = false;
    };
  }, [ensureKeys, logout]);

  // --------------------------------------------------
  // LOGIN / REGISTER
  // --------------------------------------------------

  const finish = useCallback(
    async (result: {
      token: string;
      user: User;
    }) => {
      setToken(result.token);

      await storage.set('kiyam.token', result.token);

      await ensureKeys(result.user);
    },
    [ensureKeys]
  );

  // --------------------------------------------------
  // CONTEXT
  // --------------------------------------------------

  const value = useMemo<Ctx>(
    () => ({
      user,
      keys,
      loading,

      encryptionStatus,
      encryptionError,
      recoveryCode,

      setUser,
      logout,

      beginEncryptionSetup,
      confirmEncryptionSetup,

      beginNewEncryptionIdentity,
      confirmEncryptionIdentityReplacement,

      restoreEncryption,

      login: async (login, password) => {
        const result = await api.login(login, password);
        await finish(result);
      },

      register: async (data) => {
        const result = await api.register(data);
        await finish(result);
      },
    }),
    [
      user,
      keys,
      loading,
      encryptionStatus,
      encryptionError,
      recoveryCode,
      logout,
      beginEncryptionSetup,
      confirmEncryptionSetup,
      beginNewEncryptionIdentity,
      confirmEncryptionIdentityReplacement,
      restoreEncryption,
      finish,
    ]
  );

  return (
    <AuthCtx.Provider value={value}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
