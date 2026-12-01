import { AccountStatus, UserRole } from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import type { AuthResponse, AuthUser, LoginRequest, RegisterRequest } from '@/features/auth/types';

export const DEMO_USERS: Record<UserRole, AuthUser> = {
  [UserRole.CENTER_MANAGER]: {
    id: 1,
    email: 'manager@sportcenter.vn',
    fullName: 'Nguyễn Minh Quản',
    phoneNumber: '0901000001',
    role: UserRole.CENTER_MANAGER,
    status: AccountStatus.ACTIVE,
  },
  [UserRole.COACH]: {
    id: 2,
    email: 'coach@sportcenter.vn',
    fullName: 'Trần Hoàng Huấn',
    phoneNumber: '0901000002',
    role: UserRole.COACH,
    status: AccountStatus.ACTIVE,
  },
  [UserRole.RECEPTIONIST]: {
    id: 3,
    email: 'reception@sportcenter.vn',
    fullName: 'Lê Thị Lễ Tân',
    phoneNumber: '0901000003',
    role: UserRole.RECEPTIONIST,
    status: AccountStatus.ACTIVE,
  },
  [UserRole.MEMBER]: {
    id: 4,
    email: 'member@sportcenter.vn',
    fullName: 'Phạm Văn Học Viên',
    phoneNumber: '0901000004',
    role: UserRole.MEMBER,
    status: AccountStatus.ACTIVE,
  },
};

function makeMockResponse(user: AuthUser, message = 'Success'): ApiResponse<AuthResponse> {
  return {
    code: 200,
    message,
    data: {
      user,
      tokens: {
        accessToken: `mock-jwt-access-${user.role.toLowerCase()}`,
        refreshToken: `mock-jwt-refresh-${user.role.toLowerCase()}`,
      },
    },
  };
}

export async function mockLogin(payload: LoginRequest): Promise<ApiResponse<AuthResponse>> {
  await new Promise((resolve) => setTimeout(resolve, 250));
  const found = Object.values(DEMO_USERS).find(
    (u) => u.email.toLowerCase() === payload.email.trim().toLowerCase(),
  );
  if (!found || payload.password.length < 6) {
    throw new ApiClientError(401, 'Email hoặc mật khẩu không chính xác (demo password >= 6 ký tự)');
  }
  return makeMockResponse(found, 'Đăng nhập thành công');
}

export async function mockRegister(payload: RegisterRequest): Promise<ApiResponse<AuthResponse>> {
  await new Promise((resolve) => setTimeout(resolve, 250));
  const newUser: AuthUser = {
    id: Date.now(),
    email: payload.email.trim(),
    fullName: payload.fullName.trim(),
    phoneNumber: payload.phoneNumber.trim(),
    role: UserRole.MEMBER,
    status: AccountStatus.ACTIVE,
  };
  return makeMockResponse(newUser, 'Đăng ký tài khoản thành công');
}

export async function mockForgotPassword(email: string): Promise<ApiResponse<{ email: string }>> {
  await new Promise((resolve) => setTimeout(resolve, 250));
  return {
    code: 200,
    message: 'Nếu email tồn tại trong hệ thống, liên kết đặt lại mật khẩu đã được gửi.',
    data: { email },
  };
}
