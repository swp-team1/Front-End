import { create, type StateCreator } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { UserRole } from '@/shared/constants/enums';
import { configureHttpClient, USE_MOCK_API } from '@/shared/api/httpClient';
import { DEMO_USERS } from '@/mocks/authMock';
import { authApi } from '@/features/auth/api/authApi';
import type { AuthResponse, AuthTokens, AuthUser } from '@/features/auth/types';

interface AuthState {
  sessionId: number;
  user: AuthUser | null;
  tokens: AuthTokens | null;
  authenticate: (request: () => Promise<AuthResponse>) => Promise<boolean>;
  setSession: (response: AuthResponse) => void;
  clearSession: () => void;
  logout: () => Promise<void>;
  switchDemoRole: (role: UserRole) => void;
}

let latestAuthAttempt = 0;
let pendingRefresh: { sessionId: number; response: Promise<AuthResponse | null> } | null = null;

function sessionFrom(response: AuthResponse) {
  return {
    user: response.user,
    tokens: { accessToken: response.accessToken, refreshToken: response.refreshToken },
  };
}

async function revokeSession(refreshToken: string) {
  try {
    await authApi.logout(refreshToken);
  } catch {
    // Phiên tại FE đã đóng. Khi mất kết nối, BE để token hết hạn theo cấu hình.
  }
}

const createAuthState: StateCreator<AuthState> = (set, get) => ({
  sessionId: 0,
  user: null,
  tokens: null,
  authenticate: async (request) => {
    const attempt = ++latestAuthAttempt;
    const response = await request();
    if (attempt !== latestAuthAttempt) {
      await revokeSession(response.refreshToken);
      return false;
    }

    get().setSession(response);
    return true;
  },
  setSession: (response) => {
    latestAuthAttempt++;
    set((state) => ({ ...sessionFrom(response), sessionId: state.sessionId + 1 }));
  },
  clearSession: () => {
    latestAuthAttempt++;
    set((state) => ({ user: null, tokens: null, sessionId: state.sessionId + 1 }));
  },
  logout: async () => {
    const { sessionId, tokens, clearSession } = get();
    const refresh = pendingRefresh?.sessionId === sessionId ? pendingRefresh.response : null;
    clearSession();

    if (tokens) {
      // Nếu BE vừa xoay token, thu hồi token mới thay vì gửi token đã hết hiệu lực.
      const rotated = refresh && (await refresh);
      await revokeSession(rotated?.refreshToken ?? tokens.refreshToken);
    }
  },
  switchDemoRole: (role) => {
    if (!USE_MOCK_API) return;
    latestAuthAttempt++;
    set((state) => ({
      sessionId: state.sessionId + 1,
      user: DEMO_USERS[role],
      tokens: {
        accessToken: `mock-jwt-access-${role.toLowerCase()}`,
        refreshToken: `mock-jwt-refresh-${role.toLowerCase()}`,
      },
    }));
  },
});

// Xóa khóa cũ từng dùng chung cho cả mock và phiên thật.
try {
  window.localStorage?.removeItem('scms-auth-session');
} catch {
  // Trình duyệt có thể chặn Web Storage.
}

export const useAuthStore = USE_MOCK_API
  ? create<AuthState>()(
      persist(createAuthState, {
        name: 'scms-demo-session',
        storage: createJSONStorage(() => window.sessionStorage),
        partialize: ({ user, tokens }) => ({ user, tokens }),
      }),
    )
  : create<AuthState>()(createAuthState);

configureHttpClient({
  getSession: () => {
    const { sessionId, tokens } = useAuthStore.getState();
    return tokens ? { id: sessionId, accessToken: tokens.accessToken } : null;
  },
  onUnauthorized: (sessionId) => {
    const session = useAuthStore.getState();
    if (session.sessionId === sessionId) session.clearSession();
  },
  refreshSession: async (sessionId) => {
    const current = useAuthStore.getState();
    if (current.sessionId !== sessionId || !current.tokens) return;
    if (pendingRefresh?.sessionId === sessionId) {
      await pendingRefresh.response;
      return;
    }

    const response = authApi
      .refresh(current.tokens.refreshToken)
      .then((result) => {
        if (useAuthStore.getState().sessionId === sessionId) {
          useAuthStore.setState(sessionFrom(result));
        }
        return result;
      })
      .catch(() => null)
      .finally(() => {
        if (pendingRefresh?.sessionId === sessionId) pendingRefresh = null;
      });
    pendingRefresh = { sessionId, response };
    await response;
  },
});
