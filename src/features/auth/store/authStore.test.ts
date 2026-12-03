import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi } from '@/features/auth/api/authApi';
import { useAuthStore } from '@/features/auth/store/authStore';
import type { AuthResponse } from '@/features/auth/types';
import { httpClient } from '@/shared/api/httpClient';
import { AccountStatus, UserRole } from '@/shared/constants/enums';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});
vi.mock('@/features/auth/api/authApi', () => ({
  authApi: { refresh: vi.fn(), logout: vi.fn(), getCurrentUser: vi.fn() },
}));

function response(id: number, version: string): AuthResponse {
  return {
    accessToken: `access-${id}-${version}`,
    refreshToken: `refresh-${id}-${version}`,
    tokenType: 'Bearer',
    expiresInSeconds: 900,
    user: {
      id,
      email: `user-${id}@example.test`,
      fullName: `User ${id}`,
      accountStatus: AccountStatus.ACTIVE,
      role: UserRole.MANAGER,
    },
  };
}

function deferredResponse() {
  let resolve!: (result: AuthResponse) => void;
  const promise = new Promise<AuthResponse>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const SESSION_KEY = 'scms-api-session';

// Giả lập F5: nạp lại module như khi trình duyệt tải lại trang (sessionStorage vẫn còn).
async function reloadPage() {
  vi.resetModules();
  const { authApi: api } = await import('@/features/auth/api/authApi');
  const { useAuthStore: store } = await import('@/features/auth/store/authStore');
  return { api: vi.mocked(api), store };
}

async function protectedRequest(config: InternalAxiosRequestConfig) {
  const oldToken = config.headers.get('Authorization') === 'Bearer access-1-old';
  const result = { status: oldToken ? 401 : 200, statusText: '', data: null, headers: {}, config };
  if (oldToken) throw new AxiosError('Expired', 'ERR_BAD_REQUEST', config, null, result);
  return result;
}

describe('real auth sessions', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    vi.resetAllMocks();
    useAuthStore.getState().clearSession();
    httpClient.defaults.adapter = protectedRequest;
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
    vi.restoreAllMocks();
  });

  it('keeps real tokens in sessionStorage only and does not enable demo roles', () => {
    useAuthStore.getState().setSession(response(1, 'old'));
    useAuthStore.getState().switchDemoRole(UserRole.COACH);

    expect(useAuthStore.getState().user?.role).toBe(UserRole.MANAGER);
    const stored = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null');
    expect(stored.state.tokens.refreshToken).toBe('refresh-1-old');
    expect(stored.state).not.toHaveProperty('sessionId');
    expect(window.localStorage?.getItem(SESSION_KEY) ?? null).toBeNull();
  });

  it('shares one pending refresh across simultaneous 401s', async () => {
    const rotation = deferredResponse();
    vi.mocked(authApi.refresh).mockReturnValue(rotation.promise);
    useAuthStore.getState().setSession(response(1, 'old'));

    const requests = Promise.all([
      httpClient.get('/api/v1/users'),
      httpClient.get('/api/v1/users/me'),
    ]);
    await vi.waitFor(() => expect(authApi.refresh).toHaveBeenCalledTimes(1));
    rotation.resolve(response(1, 'rotated'));

    expect((await requests).map(({ status }) => status)).toEqual([200, 200]);
    expect(authApi.refresh).toHaveBeenCalledExactlyOnceWith('refresh-1-old');
    expect(useAuthStore.getState().tokens?.refreshToken).toBe('refresh-1-rotated');
  });

  it('rejects a refresh response for a different account', async () => {
    vi.mocked(authApi.refresh).mockResolvedValue(response(2, 'rotated'));
    useAuthStore.getState().setSession(response(1, 'old'));

    await expect(httpClient.get('/api/v1/users')).rejects.toMatchObject({ code: 'ERR_CANCELED' });

    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().tokens).toBeNull();
    expect(authApi.logout).toHaveBeenCalledExactlyOnceWith('refresh-2-rotated');
  });

  it('closes the old session immediately and revokes the rotated token after logout', async () => {
    const rotation = deferredResponse();
    vi.mocked(authApi.refresh).mockReturnValue(rotation.promise);
    useAuthStore.getState().setSession(response(1, 'old'));

    const rejectedRequest = expect(httpClient.get('/api/v1/users')).rejects.toMatchObject({
      code: 'ERR_CANCELED',
    });
    await vi.waitFor(() => expect(authApi.refresh).toHaveBeenCalledTimes(1));
    const logout = useAuthStore.getState().logout();
    expect(useAuthStore.getState().tokens).toBeNull();
    expect(authApi.logout).not.toHaveBeenCalled();

    useAuthStore.getState().setSession(response(2, 'active'));
    rotation.resolve(response(1, 'rotated'));
    await Promise.all([logout, rejectedRequest]);
    expect(authApi.logout).toHaveBeenCalledExactlyOnceWith('refresh-1-rotated');
    expect(useAuthStore.getState().user?.id).toBe(2);
    expect(useAuthStore.getState().tokens?.refreshToken).toBe('refresh-2-active');
  });

  it('stays logged out when the backend cannot revoke the token', async () => {
    vi.mocked(authApi.logout).mockRejectedValue(new Error('Offline'));
    useAuthStore.getState().setSession(response(1, 'active'));
    await useAuthStore.getState().logout();

    expect(authApi.logout).toHaveBeenCalledExactlyOnceWith('refresh-1-active');
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().tokens).toBeNull();
  });

  it('keeps the newer authentication and revokes a superseded response', async () => {
    const slowLogin = deferredResponse();
    const oldAttempt = useAuthStore.getState().authenticate(() => slowLogin.promise);
    await expect(
      useAuthStore.getState().authenticate(async () => response(2, 'active')),
    ).resolves.toBe(true);
    slowLogin.resolve(response(1, 'superseded'));

    await expect(oldAttempt).resolves.toBe(false);
    expect(authApi.logout).toHaveBeenCalledExactlyOnceWith('refresh-1-superseded');
    expect(useAuthStore.getState().user?.id).toBe(2);
  });
});

describe('session after reload (F5)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    sessionStorage.clear();
    window.localStorage?.clear();
  });

  it('restores the session and refreshes user data from GET /users/me', async () => {
    useAuthStore.getState().setSession(response(1, 'active'));

    const { api, store } = await reloadPage();
    expect(store.getState().tokens?.accessToken).toBe('access-1-active');
    api.getCurrentUser.mockResolvedValue({
      ...response(1, 'active').user,
      role: UserRole.RECEPTIONIST,
    });

    const restoring = store.getState().restoreSession();
    expect(store.getState().restoreStatus).toBe('checking');
    await restoring;

    expect(store.getState().restoreStatus).toBe('idle');
    expect(store.getState().user?.role).toBe(UserRole.RECEPTIONIST);
    expect(api.logout).not.toHaveBeenCalled();
  });

  it('does not restore anything after logout', async () => {
    useAuthStore.getState().setSession(response(1, 'active'));
    await useAuthStore.getState().logout();

    const { api, store } = await reloadPage();
    await store.getState().restoreSession();

    expect(store.getState().user).toBeNull();
    expect(store.getState().tokens).toBeNull();
    expect(api.getCurrentUser).not.toHaveBeenCalled();
  });

  it('drops a stored session whose token belongs to another account', async () => {
    useAuthStore.getState().setSession(response(1, 'active'));

    const { api, store } = await reloadPage();
    api.getCurrentUser.mockResolvedValue(response(2, 'other').user);
    await store.getState().restoreSession();

    expect(store.getState().user).toBeNull();
    expect(store.getState().tokens).toBeNull();
    expect(api.logout).toHaveBeenCalledExactlyOnceWith('refresh-1-active');
    expect(JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null').state.user).toBeNull();
  });

  it('waits for successful verification after a temporary backend error', async () => {
    useAuthStore.getState().setSession(response(1, 'active'));
    const { api, store } = await reloadPage();
    api.getCurrentUser
      .mockRejectedValueOnce(new Error('Backend unavailable'))
      .mockResolvedValueOnce(response(1, 'active').user);

    await store.getState().restoreSession();
    expect(store.getState().restoreStatus).toBe('failed');
    expect(store.getState().tokens?.refreshToken).toBe('refresh-1-active');

    await store.getState().restoreSession();
    expect(store.getState().restoreStatus).toBe('idle');
    expect(api.getCurrentUser).toHaveBeenCalledTimes(2);
  });

  it('restores only user and tokens from storage', async () => {
    const saved = response(1, 'active');
    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        state: {
          user: saved.user,
          tokens: { accessToken: saved.accessToken, refreshToken: saved.refreshToken },
          sessionId: 99,
          restoreSession: null,
        },
      }),
    );
    const { api, store } = await reloadPage();
    api.getCurrentUser.mockResolvedValue(saved.user);
    await store.getState().restoreSession();

    expect(store.getState().sessionId).toBe(0);
    expect(store.getState().restoreStatus).toBe('idle');
  });

  it('revokes the session even when Web Storage cannot save', async () => {
    useAuthStore.getState().setSession(response(1, 'active'));
    const storage = window.sessionStorage;
    const setItem = vi.fn(() => {
      throw new DOMException('Storage quota exceeded', 'QuotaExceededError');
    });
    vi.stubGlobal('sessionStorage', {
      getItem: storage.getItem.bind(storage),
      setItem,
      removeItem: storage.removeItem.bind(storage),
    });
    try {
      await useAuthStore.getState().logout();

      expect(setItem).toHaveBeenCalled();
      expect(useAuthStore.getState().user).toBeNull();
      expect(authApi.logout).toHaveBeenCalledExactlyOnceWith('refresh-1-active');
      expect(storage.getItem(SESSION_KEY)).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('ignores malformed, outdated or demo sessions', async () => {
    const outdated = { ...response(1, 'old').user, role: 'CENTER_MANAGER' };
    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        state: { user: outdated, tokens: { accessToken: 'a', refreshToken: 'r' } },
      }),
    );
    sessionStorage.setItem(
      'scms-demo-session',
      JSON.stringify({
        state: { user: response(4, 'demo').user, tokens: { accessToken: 'a', refreshToken: 'r' } },
      }),
    );

    const { api, store } = await reloadPage();
    await store.getState().restoreSession();

    expect(store.getState().user).toBeNull();
    expect(api.getCurrentUser).not.toHaveBeenCalled();
  });
});
