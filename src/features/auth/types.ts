import type { AccountStatus, OtpPurpose, UserRole } from '@/shared/constants/enums';

/** Khớp UserSummaryResponse của BE (modules/user/dto). */
export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  phone?: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  lastLoginAt?: string | null;
}

/** Cặp token của phiên trong authStore. */
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

/**
 * Khớp AuthResponse của BE: login, register, refresh đều trả shape này
 * (token nằm phẳng ở cấp ngoài, không bọc trong `tokens`).
 */
export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: AuthUser;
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

export interface SendOtpRequest {
  email: string;
  purpose: OtpPurpose;
}
export interface VerifyOtpRequest extends SendOtpRequest {
  otp: string;
}
export interface VerifyOtpResponse extends SendOtpRequest {
  verified: boolean;
  verifiedAt: string;
}
