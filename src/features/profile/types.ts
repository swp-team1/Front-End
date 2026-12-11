import type { AccountStatus, UserRole } from '@/shared/constants/enums';

/** GET/PATCH /api/v1/users/me → UserDetailResponse */
export interface MyProfile {
  id: number;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  lastLoginAt: string | null;
  createdAt: string | null;
  /** Chỉ có khi role = MEMBER và đã từng lưu hồ sơ tập. */
  memberProfile: { fitnessGoal: string | null; experienceLevel: string | null } | null;
  /** Chỉ có khi role = COACH và đã từng lưu hồ sơ. */
  coachProfile: { specialization: string | null; bio: string | null } | null;
}

/**
 * PATCH /api/v1/users/me → UpdateMyProfileRequest.
 * BE: bỏ trống field = giữ nguyên, gửi chuỗi rỗng = xóa giá trị (trừ fullName).
 */
export interface UpdateProfileRequest {
  fullName?: string;
  phone?: string;
  fitnessGoal?: string;
  experienceLevel?: string;
  specialization?: string;
  bio?: string;
}

export interface ResetProfilePasswordRequest {
  token: string;
  newPassword: string;
}
