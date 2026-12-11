import { UserRole } from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import { DEMO_USERS } from '@/mocks/authMock';
import type { MyProfile, UpdateProfileRequest } from '@/features/profile/types';

const profiles = new Map<number, MyProfile>(
  Object.values(DEMO_USERS).map((user) => [
    user.id,
    {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone ?? null,
      role: user.role,
      accountStatus: user.accountStatus,
      lastLoginAt: user.lastLoginAt ?? null,
      createdAt: '2026-09-07T02:00:00Z',
      memberProfile:
        user.role === UserRole.MEMBER
          ? { fitnessGoal: 'Tăng sức bền', experienceLevel: 'Mới bắt đầu' }
          : null,
      coachProfile:
        user.role === UserRole.COACH
          ? { specialization: 'Yoga & Functional', bio: 'Dạy lớp nhóm từ năm 2019.' }
          : null,
    },
  ]),
);

const wait = () => new Promise((resolve) => setTimeout(resolve, 150));

export async function mockGetProfile(userId: number): Promise<ApiResponse<MyProfile>> {
  await wait();
  const profile = profiles.get(userId);
  if (!profile) throw new ApiClientError(404, 'Không tìm thấy hồ sơ trong dữ liệu mô phỏng.');
  return { code: 200, message: 'Success', data: profile };
}

export async function mockUpdateProfile(
  userId: number,
  payload: UpdateProfileRequest,
): Promise<ApiResponse<MyProfile>> {
  const { data: current } = await mockGetProfile(userId);
  // Giống BE: undefined giữ nguyên, chuỗi rỗng xóa giá trị.
  const next = (value: string | undefined, old: string | null | undefined) =>
    value === undefined ? (old ?? null) : value.trim() || null;
  const updated: MyProfile = {
    ...current,
    fullName: payload.fullName?.trim() || current.fullName,
    phone: next(payload.phone, current.phone),
    memberProfile:
      current.role === UserRole.MEMBER
        ? {
            fitnessGoal: next(payload.fitnessGoal, current.memberProfile?.fitnessGoal),
            experienceLevel: next(payload.experienceLevel, current.memberProfile?.experienceLevel),
          }
        : null,
    coachProfile:
      current.role === UserRole.COACH
        ? {
            specialization: next(payload.specialization, current.coachProfile?.specialization),
            bio: next(payload.bio, current.coachProfile?.bio),
          }
        : null,
  };
  profiles.set(userId, updated);
  return { code: 200, message: 'Profile updated successfully', data: updated };
}
