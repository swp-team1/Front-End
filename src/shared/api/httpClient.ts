import axios, { CanceledError, type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';

declare module 'axios' {
  interface AxiosRequestConfig {
    /**
     * Các thông báo 403 cụ thể mà form có thể hiển thị để người dùng sửa dữ liệu nhập.
     */
    formForbiddenMessages?: readonly string[];
  }
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';
const apiOrigin = new URL(API_BASE_URL, window.location.origin).origin;
const AUTH_PATH_PREFIX = '/api/v1/auth/';

export const USE_MOCK_API = import.meta.env.VITE_USE_MOCK !== 'false';

interface RequestSession {
  id: number;
  accessToken: string;
}

type SessionRequest = InternalAxiosRequestConfig & {
  sessionId?: number;
  retried?: boolean;
};

let getSession: () => RequestSession | null = () => null;
let refreshSession: (sessionId: number) => Promise<void> = async () => {};
let onUnauthorized: (sessionId: number) => void = () => {};
let onForbidden = () => {};

export function configureHttpClient(handlers: {
  getSession: typeof getSession;
  refreshSession: typeof refreshSession;
  onUnauthorized: typeof onUnauthorized;
}) {
  getSession = handlers.getSession;
  refreshSession = handlers.refreshSession;
  onUnauthorized = handlers.onUnauthorized;
}

export function configureForbiddenNavigation(navigate: () => void) {
  onForbidden = navigate;
}

export const httpClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  timeout: 15000,
});

httpClient.interceptors.request.use(
  (config: SessionRequest) => {
    const destination = new URL(httpClient.getUri(config), window.location.origin);
    if (destination.origin !== apiOrigin || destination.pathname.includes(AUTH_PATH_PREFIX)) {
      return config;
    }

    const session = getSession();
    if (config.sessionId !== undefined && config.sessionId !== session?.id) {
      throw new CanceledError('The session changed before retry');
    }
    if (session) {
      config.sessionId = session.id;
      config.headers.set('Authorization', `Bearer ${session.accessToken}`);
    }
    return config;
  },
  (error: unknown) => {
    throw error;
  },
  { synchronous: true },
);

httpClient.interceptors.response.use(
  (response) => {
    const { sessionId } = response.config as SessionRequest;
    if (sessionId !== undefined && sessionId !== getSession()?.id) {
      throw new CanceledError('The response belongs to an earlier session');
    }
    return response;
  },
  async (error: AxiosError<ApiResponse<unknown>>) => {
    if (axios.isCancel(error)) throw error;

    const status = error.response?.status ?? 500;
    const payload = error.response?.data;
    const original = error.config as SessionRequest | undefined;
    const session = getSession();

    if (original?.sessionId !== undefined && original.sessionId !== session?.id) {
      throw new CanceledError('The response belongs to an earlier session');
    }

    if (original && session && original.sessionId === session.id) {
      if (status === 401 && !original.retried) {
        original.retried = true;
        // Một 401 có thể về sau khi request khác đã xoay token của cùng phiên.
        if (original.headers.get('Authorization') === `Bearer ${session.accessToken}`) {
          await refreshSession(session.id);
        }

        const current = getSession();
        if (current?.id !== session.id) {
          throw new CanceledError('The session changed while refreshing');
        }
        if (original.headers.get('Authorization') !== `Bearer ${current.accessToken}`) {
          return httpClient(original);
        }
        onUnauthorized(session.id);
      } else if (status === 401) {
        onUnauthorized(session.id);
      } else if (
        status === 403 &&
        !original.formForbiddenMessages?.includes(payload?.message ?? '')
      ) {
        onForbidden();
      }
    }

    throw new ApiClientError(
      payload?.code ?? status,
      payload?.message ?? error.message ?? 'Unexpected network error',
      payload?.errors,
    );
  },
);

export function unwrapApiResponse<T>(response: ApiResponse<T>): T {
  return response.data;
}
