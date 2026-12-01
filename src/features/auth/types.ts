import type { AccountStatus, UserRole } from '@/shared/constants/enums';

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  phoneNumber?: string;
  role: UserRole;
  status: AccountStatus;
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
  phoneNumber: string;
  password: string;
}
