import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// SecureStore on devices, localStorage on web.
export const storage = {
  async get(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      try {
        return globalThis.localStorage?.getItem(key) ?? null;
      } catch {
        return null;
      }
    }

    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },

  async set(
    key: string,
    value: string
  ): Promise<void> {
    if (Platform.OS === 'web') {
      if (!globalThis.localStorage) {
        throw new Error('Browser storage is unavailable.');
      }

      globalThis.localStorage.setItem(key, value);
      return;
    }

    // Propagate errors instead of silently ignoring them.
    await SecureStore.setItemAsync(key, value);
  },

  async remove(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      try {
        globalThis.localStorage?.removeItem(key);
      } catch {
        // Best-effort cleanup.
      }

      return;
    }

    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // Best-effort cleanup.
    }
  },
};