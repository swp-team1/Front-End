import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import type { ApiResponse } from '@/shared/types/api';
import type { AuthUser } from '@/features/auth/types';
import {
  mockForgotPassword,
  mockLogin,
  mockLogout,
  mockRefresh,
  mockRegister,
  mockResetPassword,
} from '@/mocks/authMock';
import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  SendOtpRequest,
  VerifyOtpRequest,
  VerifyOtpResponse,
  ResetPasswordRequest,
} from '@/features/auth/types';

export const EMAIL_DELIVERY_TIMEOUT_MS = 30_000;

export const authApi = {
  /**
   * GET /api/v1/users/me → UserDetailResponse (FE chỉ lấy các field của AuthUser).
   * Chỉ dùng khi chạy BE thật: xác minh phiên khôi phục sau khi tải lại trang.
   */
  async getCurrentUser(): Promise<AuthUser> {
    const { data } = await httpClient.get<ApiResponse<AuthUser>>('/api/v1/users/me');
    const { id, email, fullName, phone, role, accountStatus, lastLoginAt } =
      unwrapApiResponse(data);
    return { id, email, fullName, phone, role, accountStatus, lastLoginAt };
  },

  /** POST /api/v1/auth/login → AuthResponse */
  async login(payload: LoginRequest): Promise<AuthResponse> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockLogin(payload));
    }
    const { data } = await httpClient.post<ApiResponse<AuthResponse>>(
      '/api/v1/auth/login',
      payload,
    );
    return unwrapApiResponse(data);
  },

  /** POST /api/v1/auth/register → 201 AuthResponse (BE luôn tạo role MEMBER) */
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

  async sendOtp(payload: SendOtpRequest): Promise<void> {
    if (import.meta.env.VITE_USE_MOCK !== 'false') {
      const { mockSendOtp } = await import('@/mocks/otpMock');
      mockSendOtp(payload);
      return;
    }
    await httpClient.post<ApiResponse<null>>('/api/v1/auth/otp/send', payload, {
      timeout: EMAIL_DELIVERY_TIMEOUT_MS,
    });
  },

  async verifyOtp(payload: VerifyOtpRequest): Promise<VerifyOtpResponse> {
    if (import.meta.env.VITE_USE_MOCK !== 'false') {
      const { mockVerifyOtp } = await import('@/mocks/otpMock');
      return unwrapApiResponse(mockVerifyOtp(payload));
    }
    const { data } = await httpClient.post<ApiResponse<VerifyOtpResponse>>(
      '/api/v1/auth/otp/verify',
      payload,
    );
    return unwrapApiResponse(data);
  },

  /** POST /api/v1/auth/refresh → AuthResponse mới (BE xoay vòng: refresh token cũ bị thu hồi) */
  async refresh(refreshToken: string): Promise<AuthResponse> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockRefresh(refreshToken));
    }
    const { data } = await httpClient.post<ApiResponse<AuthResponse>>('/api/v1/auth/refresh', {
      refreshToken,
    });
    return unwrapApiResponse(data);
  },

  /** POST /api/v1/auth/logout → data: null (BE thu hồi refresh token) */
  async logout(refreshToken: string): Promise<void> {
    if (USE_MOCK_API) {
      await mockLogout(refreshToken);
      return;
    }
    await httpClient.post<ApiResponse<null>>('/api/v1/auth/logout', { refreshToken });
  },

  /** POST /api/v1/auth/forgot-password → data: null, message chung (không lộ email có tồn tại hay không) */
  async forgotPassword(email: string): Promise<void> {
    if (USE_MOCK_API) {
      await mockForgotPassword();
      return;
    }
    await httpClient.post<ApiResponse<null>>(
      '/api/v1/auth/forgot-password',
      { email },
      { timeout: EMAIL_DELIVERY_TIMEOUT_MS },
    );
  },

  /** POST /api/v1/auth/reset-password → data: null */
  async resetPassword(payload: ResetPasswordRequest): Promise<void> {
    if (USE_MOCK_API) {
      await mockResetPassword(payload);
      return;
    }
    await httpClient.post<ApiResponse<null>>('/api/v1/auth/reset-password', payload);
  },
};
