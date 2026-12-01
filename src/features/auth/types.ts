import type { AccountStatus, UserRole } from '@/shared/constants/enums';

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  accountStatus: AccountStatus;
  lastLoginAt?: string | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  user: AuthUser;
  tokens: AuthTokens;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}
