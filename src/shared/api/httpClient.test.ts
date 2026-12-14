import { afterEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import {
  configureForbiddenNavigation,
  configureHttpClient,
  httpClient,
} from '@/shared/api/httpClient';

function reply(
  config: InternalAxiosRequestConfig,
  status: number,
  message?: string,
): AxiosResponse {
  const response = {
    data: { code: status, message: message ?? (status === 200 ? 'OK' : 'Rejected'), data: null },
    status,
    statusText: '',
    headers: {},
    config,
  };
  if (status >= 400) throw new AxiosError('Rejected', 'ERR_BAD_REQUEST', config, null, response);
  return response;
}

function gate() {
  let open!: () => void;
  const wait = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { wait, open };
}

describe('HTTP session handling', () => {
  const originalAdapter = httpClient.defaults.adapter;

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
    configureForbiddenNavigation(() => {});
  });

  it('uses the rotated token for a delayed 401 without another refresh', async () => {
    const delayed = gate();
    const started = gate();
    let accessToken = 'expired';
    const refreshSession = vi.fn(async () => {
      accessToken = 'rotated';
    });
    const onUnauthorized = vi.fn();
    configureHttpClient({
      getSession: () => ({ id: 1, accessToken }),
      refreshSession,
      onUnauthorized,
    });

    httpClient.defaults.adapter = async (config) => {
      if (config.headers.get('Authorization') === 'Bearer rotated') return reply(config, 200);
      if (config.url === '/api/v1/users/me') {
        started.open();
        await delayed.wait;
      }
      return reply(config, 401);
    };
    const trailing = httpClient.get('/api/v1/users/me');
    await started.wait;
    await expect(httpClient.get('/api/v1/users')).resolves.toMatchObject({ status: 200 });
    delayed.open();
    await expect(trailing).resolves.toMatchObject({ status: 200 });
    expect(refreshSession).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('clears the session when refresh produces no new token', async () => {
    httpClient.defaults.adapter = async (config) => reply(config, 401);
    const onUnauthorized = vi.fn();
    configureHttpClient({
      getSession: () => ({ id: 1, accessToken: 'expired' }),
      onUnauthorized,
      refreshSession: async () => {},
    });

    await expect(httpClient.get('/api/v1/users')).rejects.toMatchObject({ code: 401 });
    expect(onUnauthorized).toHaveBeenCalledExactlyOnceWith(1);
  });

  it('clears the session when the one retry also returns 401', async () => {
    let accessToken = 'expired';
    const onUnauthorized = vi.fn();
    const refreshSession = vi.fn(async () => {
      accessToken = 'rotated';
    });
    const requests = vi.fn(async (config: InternalAxiosRequestConfig) => reply(config, 401));
    httpClient.defaults.adapter = requests;
    configureHttpClient({
      getSession: () => ({ id: 1, accessToken }),
      onUnauthorized,
      refreshSession,
    });

    await expect(httpClient.get('/api/v1/users')).rejects.toMatchObject({ code: 401 });
    expect(requests).toHaveBeenCalledTimes(2);
    expect(refreshSession).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).toHaveBeenCalledExactlyOnceWith(1);
  });

  it.each([200, 401, 403])('discards a stale %s after switching accounts', async (status) => {
    const delayed = gate();
    const started = gate();
    let session = { id: 1, accessToken: 'old' };
    const onUnauthorized = vi.fn();
    const onForbidden = vi.fn();
    const refreshSession = vi.fn(async () => {});
    configureHttpClient({ getSession: () => session, onUnauthorized, refreshSession });
    configureForbiddenNavigation(onForbidden);
    httpClient.defaults.adapter = async (config) => {
      started.open();
      await delayed.wait;
      return reply(config, status);
    };

    const request = httpClient.get('/api/v1/users');
    await started.wait;
    session = { id: 2, accessToken: 'new' };
    delayed.open();
    await expect(request).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    expect(refreshSession).not.toHaveBeenCalled();
    expect(onUnauthorized).not.toHaveBeenCalled();
    expect(onForbidden).not.toHaveBeenCalled();
  });

  it('handles resource 403 separately from public auth errors', async () => {
    const onForbidden = vi.fn();
    const onUnauthorized = vi.fn();
    const refreshSession = vi.fn(async () => {});
    configureHttpClient({
      getSession: () => ({ id: 1, accessToken: 'valid' }),
      onUnauthorized,
      refreshSession,
    });
    configureForbiddenNavigation(onForbidden);
    httpClient.defaults.adapter = async (config) => {
      if (config.url?.startsWith('/api/v1/auth/')) {
        expect(config.headers.has('Authorization')).toBe(false);
      }
      return reply(config, 403);
    };

    await expect(httpClient.post('/api/v1/auth/login', {})).rejects.toMatchObject({ code: 403 });
    expect(onForbidden).not.toHaveBeenCalled();
    await expect(httpClient.get('/api/v1/users')).rejects.toMatchObject({ code: 403 });
    expect(onForbidden).toHaveBeenCalledTimes(1);
    expect(refreshSession).not.toHaveBeenCalled();
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('keeps the form open for a known registration rule and redirects on a general 403', async () => {
    configureHttpClient({
      getSession: () => ({ id: 1, accessToken: 'valid' }),
      onUnauthorized: vi.fn(),
      refreshSession: vi.fn(),
    });
    const onForbidden = vi.fn();
    configureForbiddenNavigation(onForbidden);
    const enrolled = 'Member is not enrolled in the target sport class';
    httpClient.defaults.adapter = vi
      .fn()
      .mockImplementationOnce((config) => reply(config, 403, enrolled))
      .mockImplementationOnce((config) => reply(config, 403, 'Access denied'));
    const request = () =>
      httpClient.post(
        '/api/v1/training/plans/1/records',
        {},
        { formForbiddenMessages: [enrolled] },
      );

    await expect(request()).rejects.toMatchObject({ code: 403, message: enrolled });
    expect(onForbidden).not.toHaveBeenCalled();
    await expect(request()).rejects.toMatchObject({ code: 403, message: 'Access denied' });
    expect(onForbidden).toHaveBeenCalledTimes(1);
  });

  it('skips auth errors and does not attach tokens to a different origin', async () => {
    const refreshSession = vi.fn(async () => {});
    const onUnauthorized = vi.fn();
    configureHttpClient({
      getSession: () => ({ id: 1, accessToken: 'valid' }),
      onUnauthorized,
      refreshSession,
    });
    httpClient.defaults.adapter = async (config) => {
      expect(config.headers.has('Authorization')).toBe(false);
      return reply(config, 401);
    };

    await expect(httpClient.post('/api/v1/auth/refresh', {})).rejects.toMatchObject({ code: 401 });
    await expect(httpClient.get('https://example.invalid/resource')).rejects.toMatchObject({
      code: 401,
    });
    expect(refreshSession).not.toHaveBeenCalled();
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
