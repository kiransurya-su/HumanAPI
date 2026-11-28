import { create } from 'zustand';
import { secureAuthStorage } from '@/services/secure-storage';
import type { AuthSession, AuthUser } from '@/types/api';

export type AuthStatus = 'bootstrapping' | 'authenticated' | 'unauthenticated';

interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  bootstrap: () => Promise<void>;
  setAuthenticatedSession: (user: AuthUser, session: AuthSession) => Promise<void>;
  setUserProfile: (user: AuthUser) => Promise<void>;
  clearAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  status: 'bootstrapping',
  user: null,
  accessToken: null,
  refreshToken: null,

  bootstrap: async () => {
    try {
      const stored = await secureAuthStorage.loadSession();
      if (stored) {
        set({
          status: 'authenticated',
          user: stored.user,
          accessToken: stored.accessToken,
          refreshToken: stored.refreshToken,
        });
      } else {
        set({
          status: 'unauthenticated',
          user: null,
          accessToken: null,
          refreshToken: null,
        });
      }
    } catch {
      set({
        status: 'unauthenticated',
        user: null,
        accessToken: null,
        refreshToken: null,
      });
    }
  },

  setAuthenticatedSession: async (user, session) => {
    await secureAuthStorage.saveSession(user, session);
    set({
      status: 'authenticated',
      user,
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
    });
  },

  setUserProfile: async (user) => {
    await secureAuthStorage.saveUser(user);
    set({ user });
  },

  clearAuth: async () => {
    await secureAuthStorage.clearSession();
    set({
      status: 'unauthenticated',
      user: null,
      accessToken: null,
      refreshToken: null,
    });
  },
}));
