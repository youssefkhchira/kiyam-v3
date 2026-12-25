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
import { storage } from './storage';
import { stopSignalClient } from './signal/client';

type Ctx = {
  user: User | null;
  loading: boolean;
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

  const logout = useCallback(async () => {
    await stopSignalClient().catch((error) => {
      console.warn('[Signal] Could not close the local client cleanly:', error);
    });
    setToken(null);
    await storage.remove('kiyam.token');
    setUser(null);
  }, []);

  const finish = useCallback(async (result: { token: string; user: User }) => {
    setToken(result.token);
    await storage.set('kiyam.token', result.token);
    setUser(result.user);
  }, []);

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
            if (active) setUser(account);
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
  }, [logout]);

  const value = useMemo<Ctx>(() => ({
    user,
    loading,
    setUser,
    logout,
    login: async (login, password) => {
      await finish(await api.login(login, password));
    },
    register: async (data) => {
      await finish(await api.register(data));
    },
  }), [user, loading, logout, finish]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
