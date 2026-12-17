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

interface MockRegisteredAccount {
  user: AuthUser;
  password: string;
}

let nextMockUserId = 1000;
let mockTokenCounter = 0;
const registeredAccounts = new Map<string, MockRegisteredAccount>();
const registeredUsersById = new Map<number, AuthUser>();
const activeRefreshTokens = new Map<string, number>();

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isActiveMockEmail(email: string) {
  const user =
    registeredAccounts.get(email)?.user ??
    Object.values(DEMO_USERS).find((u) => normalizeEmail(u.email) === email);
  return user?.accountStatus === AccountStatus.ACTIVE;
}

function findUserById(userId: number): AuthUser | undefined {
  return (
    registeredUsersById.get(userId) ??
    Object.values(DEMO_USERS).find((demoUser) => demoUser.id === userId)
  );
}

/** Chỉ dùng trong test: đưa kho tài khoản và refresh token mock về trạng thái ban đầu. */
export function resetAuthMock() {
  nextMockUserId = 1000;
  mockTokenCounter = 0;
  registeredAccounts.clear();
  registeredUsersById.clear();
  activeRefreshTokens.clear();
}

// Trả đúng shape AuthResponse của BE: token nằm phẳng cùng cấp với user.
function makeMockResponse(user: AuthUser, message = 'Success'): ApiResponse<AuthResponse> {
  const seq = ++mockTokenCounter;
  const refreshToken = `mock-jwt-refresh-${user.id}-${seq}`;
  activeRefreshTokens.set(refreshToken, user.id);

  return {
    code: 200,
    message,
    data: {
      accessToken: `mock-jwt-access-${user.id}-${seq}`,
      refreshToken,
      tokenType: 'Bearer',
      expiresInSeconds: 900,
      user,
    },
  };
}

export async function mockLogin(payload: LoginRequest): Promise<ApiResponse<AuthResponse>> {
  await new Promise((resolve) => setTimeout(resolve, 250));
  const normalizedEmail = normalizeEmail(payload.email);

  const registered = registeredAccounts.get(normalizedEmail);
  if (registered) {
    if (registered.password !== payload.password) {
      throw new ApiClientError(401, 'Email hoặc mật khẩu không chính xác');
    }
    const updatedUser: AuthUser = {
      ...registered.user,
      lastLoginAt: new Date().toISOString(),
    };
    registered.user = updatedUser;
    registeredUsersById.set(updatedUser.id, updatedUser);
    return makeMockResponse(updatedUser, 'Đăng nhập thành công');
  }

  const foundDemo = Object.values(DEMO_USERS).find(
    (u) => normalizeEmail(u.email) === normalizedEmail,
  );
  if (!foundDemo || payload.password.length < 8) {
    throw new ApiClientError(401, 'Email hoặc mật khẩu không chính xác (demo password >= 8 ký tự)');
  }
  return makeMockResponse(
    { ...foundDemo, lastLoginAt: new Date().toISOString() },
    'Đăng nhập thành công',
  );
}

export async function mockRegister(payload: RegisterRequest): Promise<ApiResponse<AuthResponse>> {
  await new Promise((resolve) => setTimeout(resolve, 250));
  const normalizedEmail = normalizeEmail(payload.email);

  const duplicateInDemo = Object.values(DEMO_USERS).some(
    (u) => normalizeEmail(u.email) === normalizedEmail,
  );
  if (duplicateInDemo || registeredAccounts.has(normalizedEmail)) {
    throw new ApiClientError(409, 'Email đã được đăng ký');
  }

  const newUser: AuthUser = {
    id: ++nextMockUserId,
    email: normalizedEmail,
    fullName: payload.fullName.trim(),
    phone: payload.phone.trim(),
    role: UserRole.MEMBER,
    accountStatus: AccountStatus.ACTIVE,
    lastLoginAt: new Date().toISOString(),
  };
  registeredAccounts.set(normalizedEmail, {
    user: newUser,
    password: payload.password,
  });
  registeredUsersById.set(newUser.id, newUser);
  return makeMockResponse(newUser, 'Đăng ký tài khoản thành công');
}

export async function mockRefresh(refreshToken: string): Promise<ApiResponse<AuthResponse>> {
  await new Promise((resolve) => setTimeout(resolve, 100));
  const trimmed = refreshToken.trim();

  const trackedUserId = activeRefreshTokens.get(trimmed);
  if (trackedUserId !== undefined) {
    activeRefreshTokens.delete(trimmed);
    const user = findUserById(trackedUserId);
    if (!user) {
      throw new ApiClientError(401, 'Invalid refresh token');
    }
    return makeMockResponse(user, 'Token refreshed');
  }

  // Giữ tương thích với token tĩnh của nút đổi vai trò nhanh (switchDemoRole)
  if (trimmed.startsWith('mock-jwt-refresh-')) {
    const role = trimmed.slice('mock-jwt-refresh-'.length).toUpperCase() as UserRole;
    if (Object.prototype.hasOwnProperty.call(DEMO_USERS, role)) {
      return makeMockResponse(DEMO_USERS[role], 'Token refreshed');
    }
  }

  throw new ApiClientError(401, 'Invalid refresh token');
}

export async function mockLogout(refreshToken?: string): Promise<ApiResponse<null>> {
  await new Promise((resolve) => setTimeout(resolve, 100));
  if (refreshToken) {
    activeRefreshTokens.delete(refreshToken.trim());
  }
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
