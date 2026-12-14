import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import type { ApiResponse } from '@/shared/types/api';
import type {
  MyProfile,
  ResetProfilePasswordRequest,
  UpdateProfileRequest,
} from '@/features/profile/types';

export const profileApi = {
  /** GET /api/v1/users/me. userId chỉ dùng để chọn hồ sơ ở chế độ Mock. */
  async getMine(userId: number, signal?: AbortSignal): Promise<MyProfile> {
    if (USE_MOCK_API) {
      const { mockGetProfile } = await import('@/mocks/profileMock');
      return unwrapApiResponse(await mockGetProfile(userId));
    }
    const { data } = await httpClient.get<ApiResponse<MyProfile>>('/api/v1/users/me', { signal });
    return unwrapApiResponse(data);
  },

  /** PATCH /api/v1/users/me */
  async updateMine(userId: number, payload: UpdateProfileRequest): Promise<MyProfile> {
    if (USE_MOCK_API) {
      const { mockUpdateProfile } = await import('@/mocks/profileMock');
      return unwrapApiResponse(await mockUpdateProfile(userId, payload));
    }
    const { data } = await httpClient.patch<ApiResponse<MyProfile>>('/api/v1/users/me', payload);
    return unwrapApiResponse(data);
  },

  /** POST /api/v1/auth/forgot-password: BE chưa có API đổi mật khẩu bằng mật khẩu cũ (FR-03). */
  async requestPasswordReset(email: string): Promise<void> {
    if (USE_MOCK_API) {
      const { mockForgotPassword } = await import('@/mocks/authMock');
      await mockForgotPassword();
      return;
    }
    await httpClient.post<ApiResponse<null>>('/api/v1/auth/forgot-password', { email });
  },

  /** POST /api/v1/auth/reset-password: mã lấy từ email, BE thu hồi refresh token. */
  async resetPassword(payload: ResetProfilePasswordRequest): Promise<void> {
    if (USE_MOCK_API) {
      const { mockResetPassword } = await import('@/mocks/authMock');
      await mockResetPassword(payload);
      return;
    }
    await httpClient.post<ApiResponse<null>>('/api/v1/auth/reset-password', payload);
  },
};
