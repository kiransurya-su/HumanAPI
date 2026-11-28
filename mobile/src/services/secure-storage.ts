import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { AuthSession, AuthUser } from '@/types/api';

const KEYS = {
  ACCESS_TOKEN: 'humanapi.access_token',
  REFRESH_TOKEN: 'humanapi.refresh_token',
  USER_PROFILE: 'humanapi.user_profile',
} as const;

const memoryFallback = new Map<string, string>();

async function setSecureItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    memoryFallback.set(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
}

async function getSecureItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return memoryFallback.get(key) ?? null;
  }
  return SecureStore.getItemAsync(key);
}

async function deleteSecureItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    memoryFallback.delete(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export const secureAuthStorage = {
  async saveSession(user: AuthUser, session: AuthSession): Promise<void> {
    await Promise.all([
      setSecureItem(KEYS.ACCESS_TOKEN, session.accessToken),
      setSecureItem(KEYS.REFRESH_TOKEN, session.refreshToken),
      setSecureItem(KEYS.USER_PROFILE, JSON.stringify(user)),
    ]);
  },

  async saveUser(user: AuthUser): Promise<void> {
    await setSecureItem(KEYS.USER_PROFILE, JSON.stringify(user));
  },

  async loadSession(): Promise<{
    accessToken: string;
    refreshToken: string;
    user: AuthUser;
  } | null> {
    const [accessToken, refreshToken, rawUser] = await Promise.all([
      getSecureItem(KEYS.ACCESS_TOKEN),
      getSecureItem(KEYS.REFRESH_TOKEN),
      getSecureItem(KEYS.USER_PROFILE),
    ]);

    if (!accessToken || !refreshToken || !rawUser) {
      return null;
    }

    try {
      const user = JSON.parse(rawUser) as AuthUser;
      return { accessToken, refreshToken, user };
    } catch {
      await this.clearSession();
      return null;
    }
  },

  async clearSession(): Promise<void> {
    await Promise.all([
      deleteSecureItem(KEYS.ACCESS_TOKEN),
      deleteSecureItem(KEYS.REFRESH_TOKEN),
      deleteSecureItem(KEYS.USER_PROFILE),
    ]);
  },
};
