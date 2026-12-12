import { PackageType } from '@/shared/constants/enums';

/**
 * PT01: gói PT chỉ dùng cho lịch hẹn PT, không dùng để đặt lớp nhóm.
 * BE cũ không trả packageType, khi đó coi là gói nhóm giống BE (mặc định GROUP_CLASS).
 */
export function isPtPackage(packageType: PackageType | null | undefined): boolean {
  return packageType === PackageType.PERSONAL_TRAINING;
}
