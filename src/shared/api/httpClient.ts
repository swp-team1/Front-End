import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

export const USE_MOCK_API = import.meta.env.VITE_USE_MOCK !== 'false';

type TokenGetter = () => string | null;
type UnauthorizedHandler = () => void;

let getAccessToken: TokenGetter = () => null;
let onUnauthorized: UnauthorizedHandler = () => {};

export function configureHttpClient(handlers: {
  getAccessToken: TokenGetter;
  onUnauthorized: UnauthorizedHandler;
}) {
  getAccessToken = handlers.getAccessToken;
  onUnauthorized = handlers.onUnauthorized;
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

httpClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

httpClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiResponse<unknown>>) => {
    const status = error.response?.status ?? 500;
    const payload = error.response?.data;

    if (status === 401) {
      onUnauthorized();
    }

    return Promise.reject(
      new ApiClientError(
        payload?.code ?? status,
        payload?.message ?? error.message ?? 'Unexpected network error',
        payload?.errors,
      ),
    );
  },
);

export function unwrapApiResponse<T>(response: ApiResponse<T>): T {
  return response.data;
}
