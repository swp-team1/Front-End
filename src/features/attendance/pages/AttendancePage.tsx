import { UserRole } from '@/shared/constants/enums';
import { useAuthStore } from '@/features/auth/store/authStore';
import { MemberAttendance } from '@/features/attendance/components/MemberAttendance';
import { StaffAttendance } from '@/features/attendance/components/StaffAttendance';

export function AttendancePage() {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  if (user.role === UserRole.MEMBER) return <MemberAttendance memberId={user.id} />;
  return <StaffAttendance coachId={user.role === UserRole.COACH ? user.id : undefined} />;
}
