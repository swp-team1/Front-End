import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { UserRole } from '@/shared/constants/enums';
import { configureHttpClient, USE_MOCK_API } from '@/shared/api/httpClient';
import { DEMO_USERS } from '@/mocks/authMock';
import type { AuthTokens, AuthUser } from '@/features/auth/types';

interface AuthState {
  user: AuthUser | null;
  tokens: AuthTokens | null;
  setSession: (user: AuthUser, tokens: AuthTokens) => void;
  clearSession: () => void;
  switchDemoRole: (role: UserRole) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      tokens: null,
      setSession: (user, tokens) => set({ user, tokens }),
      clearSession: () => set({ user: null, tokens: null }),
      switchDemoRole: (role) => {
        if (!USE_MOCK_API) return;
        const demoUser = DEMO_USERS[role];
        set({
          user: demoUser,
          tokens: {
            accessToken: `mock-jwt-access-${role.toLowerCase()}`,
            refreshToken: `mock-jwt-refresh-${role.toLowerCase()}`,
          },
        });
      },
    }),
    {
      name: 'scms-auth-session',
    },
  ),
);

configureHttpClient({
  getAccessToken: () => useAuthStore.getState().tokens?.accessToken ?? null,
  onUnauthorized: () => useAuthStore.getState().clearSession(),
});
