import { AccountStatus, UserRole } from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import type {
  AuthResponse,
  AuthUser,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
} from '@/features/auth/types';

export const DEMO_USERS: Record<UserRole, AuthUser> = {
  [UserRole.MANAGER]: {
    id: 1,
    email: 'manager@sportcenter.vn',
    fullName: 'Nguyễn Minh Quản',
    phone: '0901000001',
    role: UserRole.MANAGER,
    accountStatus: AccountStatus.ACTIVE,
    lastLoginAt: new Date().toISOString(),
  },
  [UserRole.COACH]: {
    id: 2,
    email: 'coach@sportcenter.vn',
    fullName: 'Trần Hoàng Huấn',
    phone: '0901000002',
    role: UserRole.COACH,
    accountStatus: AccountStatus.ACTIVE,
    lastLoginAt: new Date().toISOString(),
  },
  [UserRole.RECEPTIONIST]: {
    id: 3,
    email: 'reception@sportcenter.vn',
    fullName: 'Lê Thị Lễ Tân',
    phone: '0901000003',
    role: UserRole.RECEPTIONIST,
    accountStatus: AccountStatus.ACTIVE,
    lastLoginAt: new Date().toISOString(),
  },
  [UserRole.MEMBER]: {
    id: 4,
    email: 'member@sportcenter.vn',
    fullName: 'Phạm Văn Học Viên',
    phone: '0901000004',
    role: UserRole.MEMBER,
    accountStatus: AccountStatus.ACTIVE,
    lastLoginAt: new Date().toISOString(),
  },
};

// Trả đúng shape AuthResponse của BE: token nằm phẳng cùng cấp với user.
function makeMockResponse(user: AuthUser, message = 'Success'): ApiResponse<AuthResponse> {
  return {
    code: 200,
    message,
    data: {
      accessToken: `mock-jwt-access-${user.role.toLowerCase()}`,
      refreshToken: `mock-jwt-refresh-${user.role.toLowerCase()}`,
      tokenType: 'Bearer',
      expiresInSeconds: 900,
      user,
    },
  };
}

export async function mockLogin(payload: LoginRequest): Promise<ApiResponse<AuthResponse>> {
  await new Promise((resolve) => setTimeout(resolve, 250));
  const found = Object.values(DEMO_USERS).find(
    (u) => u.email.toLowerCase() === payload.email.trim().toLowerCase(),
  );
  if (!found || payload.password.length < 8) {
    throw new ApiClientError(401, 'Email hoặc mật khẩu không chính xác (demo password >= 8 ký tự)');
  }
  return makeMockResponse(found, 'Đăng nhập thành công');
}

export async function mockRegister(payload: RegisterRequest): Promise<ApiResponse<AuthResponse>> {
  await new Promise((resolve) => setTimeout(resolve, 250));
  const newUser: AuthUser = {
    id: Date.now(),
    email: payload.email.trim(),
    fullName: payload.fullName.trim(),
    phone: payload.phone.trim(),
    role: UserRole.MEMBER,
    accountStatus: AccountStatus.ACTIVE,
    lastLoginAt: new Date().toISOString(),
  };
  return makeMockResponse(newUser, 'Đăng ký tài khoản thành công');
}

export async function mockRefresh(refreshToken: string): Promise<ApiResponse<AuthResponse>> {
  await new Promise((resolve) => setTimeout(resolve, 100));
  const role = refreshToken.replace('mock-jwt-refresh-', '').toUpperCase() as UserRole;
  const found = DEMO_USERS[role];
  if (!found) {
    throw new ApiClientError(401, 'Invalid refresh token');
  }
  return makeMockResponse(found, 'Token refreshed');
}

export async function mockLogout(): Promise<ApiResponse<null>> {
  await new Promise((resolve) => setTimeout(resolve, 100));
  return { code: 200, message: 'Logged out', data: null };
}

// BE trả data: null và message chung, không cho biết email có tồn tại hay không.
export async function mockForgotPassword(): Promise<ApiResponse<null>> {
  await new Promise((resolve) => setTimeout(resolve, 250));
  return {
    code: 200,
    message: 'Nếu email tồn tại trong hệ thống, liên kết đặt lại mật khẩu đã được gửi.',
    data: null,
  };
}

export async function mockResetPassword(payload: ResetPasswordRequest): Promise<ApiResponse<null>> {
  await new Promise((resolve) => setTimeout(resolve, 250));
  if (!payload.token.trim()) {
    throw new ApiClientError(400, 'Token đặt lại mật khẩu không hợp lệ');
  }
  return {
    code: 200,
    message: 'Đặt lại mật khẩu thành công',
    data: null,
  };
}
