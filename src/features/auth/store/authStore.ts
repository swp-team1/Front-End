import { create, type StateCreator } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { AccountStatus, UserRole } from '@/shared/constants/enums';
import { configureHttpClient, USE_MOCK_API } from '@/shared/api/httpClient';
import { DEMO_USERS } from '@/mocks/authMock';
import { authApi } from '@/features/auth/api/authApi';
import type { AuthResponse, AuthTokens, AuthUser } from '@/features/auth/types';

interface AuthState {
  sessionId: number;
  user: AuthUser | null;
  tokens: AuthTokens | null;
  restoreStatus: 'idle' | 'checking' | 'failed';
  restoreSession: () => Promise<void>;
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

type StoredSession = Pick<AuthState, 'user' | 'tokens'>;

function isAuthUser(value: unknown): value is AuthUser {
  const user = value as Partial<AuthUser> | null;
  return (
    typeof user?.id === 'number' &&
    Number.isSafeInteger(user.id) &&
    typeof user.email === 'string' &&
    typeof user.fullName === 'string' &&
    user.role !== undefined &&
    Object.values(UserRole).includes(user.role) &&
    user.accountStatus !== undefined &&
    Object.values(AccountStatus).includes(user.accountStatus)
  );
}

function isStoredSession(value: unknown): value is { user: AuthUser; tokens: AuthTokens } {
  const { user, tokens } = (value as Partial<StoredSession> | null) ?? {};
  return (
    isAuthUser(user) &&
    typeof tokens?.accessToken === 'string' &&
    tokens.accessToken !== '' &&
    typeof tokens.refreshToken === 'string' &&
    tokens.refreshToken !== ''
  );
}

const tabStorage: StateStorage = {
  getItem(name) {
    try {
      return window.sessionStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem(name, value) {
    try {
      window.sessionStorage.setItem(name, value);
    } catch {
      // Xóa snapshot cũ nếu không thể ghi phiên hiện tại.
      tabStorage.removeItem(name);
    }
  },
  removeItem(name) {
    try {
      window.sessionStorage.removeItem(name);
    } catch {
      // Trình duyệt có thể chặn Web Storage.
    }
  },
};

const createAuthState: StateCreator<AuthState> = (set, get) => ({
  sessionId: 0,
  user: null,
  tokens: null,
  restoreStatus: 'idle',
  restoreSession: async () => {
    const { sessionId, user, tokens, restoreStatus } = get();
    if (USE_MOCK_API || !user || !tokens || restoreStatus === 'checking') return;

    set({ restoreStatus: 'checking' });
    try {
      const current = await authApi.getCurrentUser();
      if (get().sessionId !== sessionId) return;
      if (!isAuthUser(current)) {
        set({ restoreStatus: 'failed' });
        return;
      }
      if (current.id !== user.id) {
        await get().logout();
        return;
      }

      set({ user: current, restoreStatus: 'idle' });
    } catch {
      // Lỗi 401 có thể đã xóa phiên. Chỉ giữ màn hình thử lại cho phiên còn hiện hành.
      if (get().sessionId === sessionId) set({ restoreStatus: 'failed' });
    }
  },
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
    set((state) => ({
      ...sessionFrom(response),
      sessionId: state.sessionId + 1,
      restoreStatus: 'idle',
    }));
  },
  clearSession: () => {
    latestAuthAttempt++;
    set((state) => ({
      user: null,
      tokens: null,
      sessionId: state.sessionId + 1,
      restoreStatus: 'idle',
    }));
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

// Giữ phiên khi F5 bằng sessionStorage (BE dev chưa hỗ trợ HttpOnly cookie):
// - mất khi đóng tab, không chia sẻ giữa các tab như localStorage;
// - mock và BE thật dùng 2 khóa riêng để không khôi phục nhầm phiên demo thành phiên thật.
export const useAuthStore = create<AuthState>()(
  persist(createAuthState, {
    name: USE_MOCK_API ? 'scms-demo-session' : 'scms-api-session',
    storage: createJSONStorage(() => tabStorage),
    partialize: ({ user, tokens }): StoredSession => ({ user, tokens }),
    merge: (persisted, current) =>
      isStoredSession(persisted)
        ? { ...current, user: persisted.user, tokens: persisted.tokens }
        : current,
  }),
);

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
      .then(async (result) => {
        const session = useAuthStore.getState();
        if (session.sessionId !== sessionId) return result;
        if (!isAuthUser(result.user) || result.user.id !== session.user?.id) {
          session.clearSession();
          await revokeSession(result.refreshToken);
          return null;
        }

        useAuthStore.setState(sessionFrom(result));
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
