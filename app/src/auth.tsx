import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { api } from './api';
import { request, setOnUnauthorized, setSignalDeviceAuth, setToken } from './api/client';
import { User } from './api/types';
import { storage } from './storage';
import {
  clearSignalLocalData,
  getSignalClient,
  getSignalStorage,
  onSignalDeviceRevoked,
  PENDING_DEVICE_LINK_KEY,
  stopSignalClient,
} from './signal/client';
import { clearSignalHistory } from './signal/chat-history';
import { createDeviceAuthToken } from './signal/device-auth';
import { KiyamSignalRelay } from './signal/relay';

type DeviceSummary = {
  deviceId: number;
  registrationId: number;
  registered: boolean;
  enabled: boolean;
};

type Ctx = {
  user: User | null;
  loading: boolean;
  deviceLinkRequired: boolean;
  signalSetupError: string | null;
  setDeviceLinkRequired: (required: boolean) => void;
  login: (login: string, password: string) => Promise<void>;
  register: (data: {
    username: string;
    email: string;
    password: string;
    displayName: string;
    lang: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
};

const AuthCtx = createContext<Ctx>(null as any);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [deviceLinkRequired, setDeviceLinkRequired] = useState(false);
  const [signalSetupError, setSignalSetupError] = useState<string | null>(null);

  const initializeSignalDevice = useCallback(async (account: User) => {
    const userId = String(account.id);
    setSignalSetupError(null);
    try {
      const localStore = await getSignalStorage(userId);
      // Retire the old TweetNaCl identity from local secure storage.
      await storage.remove(`kiyam.keys.${userId}`).catch(() => undefined);
      const pendingLink = await localStore.getMetadata(PENDING_DEVICE_LINK_KEY);
      if (pendingLink) {
        try {
          const pending = JSON.parse(pendingLink) as { deviceAuthToken?: string };
          if (pending.deviceAuthToken) setSignalDeviceAuth(null, pending.deviceAuthToken);
        } catch {}
        setDeviceLinkRequired(true);
        return;
      }

      const devices = await request<DeviceSummary[]>(`/api/signal/devices/${account.id}`);
      const localIdentity = await localStore.getIdentityKey('aci');
      const savedDeviceId = await storage.get(`kiyam.signal.deviceId.${userId}`);
      const deviceAuthToken = await storage.get(`kiyam.signal.deviceAuthToken.${userId}`);
      const savedDevice = savedDeviceId
        ? devices.find((device) =>
            device.deviceId === Number(savedDeviceId) &&
            device.registrationId === localIdentity?.registrationId &&
            device.enabled && device.registered
          )
        : undefined;
      const matchingRegistration = localIdentity
        ? devices.find((device) =>
            device.registrationId === localIdentity.registrationId && device.enabled && device.registered
          )
        : undefined;
      const registeredDevice = savedDevice ?? matchingRegistration;

      if (registeredDevice && localIdentity && deviceAuthToken) {
        await storage.set(`kiyam.signal.deviceId.${userId}`, String(registeredDevice.deviceId));
        setSignalDeviceAuth(registeredDevice.deviceId, deviceAuthToken);
        await getSignalClient(userId);
        setDeviceLinkRequired(false);
        return;
      }

      // The first device on a new account becomes the primary device.
      // Existing accounts require a QR transfer from an already linked device.
      if (devices.length === 0) {
        const primaryToken = deviceAuthToken ?? createDeviceAuthToken();
        await storage.set(`kiyam.signal.deviceId.${userId}`, '1');
        await storage.set(`kiyam.signal.deviceAuthToken.${userId}`, primaryToken);
        setSignalDeviceAuth(1, primaryToken);
        // Register the primary device before SDK sync or relay polling starts.
        await new KiyamSignalRelay().registerDevice(userId, {
          deviceId: 1,
          deviceType: 'mobile',
        });
        await getSignalClient(userId);
        setDeviceLinkRequired(false);
      } else {
        await clearSignalLocalData(userId);
        await clearSignalHistory(userId);
        setDeviceLinkRequired(true);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Signal setup failed.';
      console.error('[Signal] Device initialization failed:', error);
      setSignalSetupError(message);
    }
  }, []);

  const logout = useCallback(async () => {
    await stopSignalClient().catch((error) => {
      console.warn('[Signal] Could not close the local client cleanly:', error);
    });
    setToken(null);
    setSignalDeviceAuth(null, null);
    await storage.remove('kiyam.token');
    setUser(null);
    setDeviceLinkRequired(false);
    setSignalSetupError(null);
  }, []);

  const finish = useCallback(async (result: { token: string; user: User }) => {
    setToken(result.token);
    await storage.set('kiyam.token', result.token);
    setUser(result.user);
    await initializeSignalDevice(result.user);
  }, [initializeSignalDevice]);

  useEffect(() => {
    if (!user) return;
    const userId = String(user.id);
    return onSignalDeviceRevoked(() => {
      setSignalDeviceAuth(null, null);
      setDeviceLinkRequired(true);
      setSignalSetupError('This device was unlinked. Link it again to continue.');
      void clearSignalLocalData(userId)
        .catch((error) => console.error('[Signal] Could not erase revoked device keys:', error))
        .finally(() => {
          void clearSignalHistory(userId).catch((error) =>
            console.error('[Signal] Could not erase revoked device history:', error)
          );
        });
    });
  }, [user?.id]);

  useEffect(() => {
    let active = true;

    setOnUnauthorized(() => {
      if (active) void logout();
    });

    const initialize = async () => {
      try {
        const token = await storage.get('kiyam.token');
        if (token) {
          setToken(token);
          try {
            const account = await api.me();
            if (active) {
              setUser(account);
              await initializeSignalDevice(account);
            }
          } catch {
            if (active) await logout();
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void initialize();
    return () => {
      active = false;
    };
  }, [logout, initializeSignalDevice]);

  const value = useMemo<Ctx>(() => ({
    user,
    loading,
    deviceLinkRequired,
    signalSetupError,
    setDeviceLinkRequired,
    setUser,
    logout,
    login: async (login, password) => {
      await finish(await api.login(login, password));
    },
    register: async (data) => {
      await finish(await api.register(data));
    },
  }), [user, loading, deviceLinkRequired, signalSetupError, logout, finish]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
