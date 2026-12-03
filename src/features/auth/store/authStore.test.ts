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
  authApi: { refresh: vi.fn(), logout: vi.fn() },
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

  it('keeps real tokens in memory and does not enable demo roles', () => {
    const writeStorage = vi.spyOn(Storage.prototype, 'setItem');
    useAuthStore.getState().setSession(response(1, 'old'));
    useAuthStore.getState().switchDemoRole(UserRole.COACH);

    expect(useAuthStore.getState().user?.role).toBe(UserRole.MANAGER);
    expect(useAuthStore.getState().tokens?.refreshToken).toBe('refresh-1-old');
    expect(writeStorage).not.toHaveBeenCalled();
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
