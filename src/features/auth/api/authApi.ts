import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import type { ApiResponse } from '@/shared/types/api';
import {
  mockForgotPassword,
  mockLogin,
  mockRegister,
  mockResetPassword,
} from '@/mocks/authMock';
import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
} from '@/features/auth/types';

export const authApi = {
  async login(payload: LoginRequest): Promise<AuthResponse> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockLogin(payload));
    }
    const { data } = await httpClient.post<ApiResponse<AuthResponse>>('/api/v1/auth/login', payload);
    return unwrapApiResponse(data);
  },

  async register(payload: RegisterRequest): Promise<AuthResponse> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockRegister(payload));
    }
    const { data } = await httpClient.post<ApiResponse<AuthResponse>>(
      '/api/v1/auth/register',
      payload,
    );
    return unwrapApiResponse(data);
  },

  async forgotPassword(email: string): Promise<{ email: string }> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockForgotPassword(email));
    }
    const { data } = await httpClient.post<ApiResponse<{ email: string }>>(
      '/api/v1/auth/forgot-password',
      { email },
    );
    return unwrapApiResponse(data);
  },

  async resetPassword(payload: ResetPasswordRequest): Promise<{ success: boolean }> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockResetPassword(payload));
    }
    const { data } = await httpClient.post<ApiResponse<{ success: boolean }>>(
      '/api/v1/auth/reset-password',
      payload,
    );
    return unwrapApiResponse(data);
  },
};
