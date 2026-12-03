import { create, type StateCreator } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { UserRole } from '@/shared/constants/enums';
import { configureHttpClient, USE_MOCK_API } from '@/shared/api/httpClient';
import { DEMO_USERS } from '@/mocks/authMock';
import { authApi } from '@/features/auth/api/authApi';
import type { AuthResponse, AuthTokens, AuthUser } from '@/features/auth/types';

interface AuthState {
  sessionId: number;
  user: AuthUser | null;
  tokens: AuthTokens | null;
  /** true khi đang xác minh phiên khôi phục từ sessionStorage (sau F5). */
  restoring: boolean;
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

// Chỉ nhận dữ liệu đúng cấu trúc; dữ liệu cũ, hỏng hoặc bị sửa tay thì coi như chưa đăng nhập.
function isStoredSession(value: unknown): value is { user: AuthUser; tokens: AuthTokens } {
  const session = value as Partial<StoredSession> | null;
  const { user, tokens } = session ?? {};
  return (
    typeof user?.id === 'number' &&
    typeof user.email === 'string' &&
    Object.values(UserRole).includes(user.role) &&
    typeof tokens?.accessToken === 'string' &&
    tokens.accessToken !== '' &&
    typeof tokens.refreshToken === 'string' &&
    tokens.refreshToken !== ''
  );
}

const createAuthState: StateCreator<AuthState> = (set, get) => ({
  sessionId: 0,
  user: null,
  tokens: null,
  restoring: false,
  restoreSession: async () => {
    const { sessionId, user, tokens } = get();
    if (USE_MOCK_API || !user || !tokens) {
      set({ restoring: false });
      return;
    }

    set({ restoring: true });
    try {
      // Đi qua httpClient: access token hết hạn → refresh 1 lần như mọi request khác.
      const current = await authApi.getCurrentUser();
      if (get().sessionId !== sessionId) return;
      if (current.id !== user.id) {
        // Token thuộc tài khoản khác với user đã lưu → không khôi phục.
        const { tokens: mismatched } = get();
        get().clearSession();
        if (mismatched) await revokeSession(mismatched.refreshToken);
        return;
      }
      // Cập nhật vai trò/trạng thái mới nhất từ BE (Manager có thể đã đổi trong lúc đó).
      set({ user: current });
    } catch {
      // 401 sau khi refresh thất bại: interceptor đã xóa phiên.
      // Lỗi mạng/5xx: giữ phiên, các request sau sẽ thử lại.
    } finally {
      set({ restoring: false });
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

// Giữ phiên khi F5 bằng sessionStorage (BE dev chưa hỗ trợ HttpOnly cookie):
// - mất khi đóng tab, không chia sẻ giữa các tab như localStorage;
// - mock và BE thật dùng 2 khóa riêng để không khôi phục nhầm phiên demo thành phiên thật.
export const useAuthStore = create<AuthState>()(
  persist(createAuthState, {
    name: USE_MOCK_API ? 'scms-demo-session' : 'scms-api-session',
    storage: createJSONStorage(() => window.sessionStorage),
    partialize: ({ user, tokens }): StoredSession => ({ user, tokens }),
    merge: (persisted, current) =>
      isStoredSession(persisted) ? { ...current, ...persisted } : current,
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
