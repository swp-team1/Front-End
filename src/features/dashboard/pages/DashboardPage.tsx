import { PageHeader } from '@/shared/components/PageHeader';
import { UserRole } from '@/shared/constants/enums';
import { formatLocalDate, toDateKeyVN } from '@/shared/utils/format';
import { weekdayLabel } from '@/shared/utils/week';
import { useAuthStore } from '@/features/auth/store/authStore';
import { CoachDashboard } from '@/features/dashboard/components/CoachDashboard';
import { ManagerDashboard } from '@/features/dashboard/components/ManagerDashboard';
import { MemberDashboard } from '@/features/dashboard/components/MemberDashboard';
import { ReceptionistDashboard } from '@/features/dashboard/components/ReceptionistDashboard';

/** Mỗi vai trò có trang tổng quan riêng vì mỗi người mở app để làm việc khác nhau. */
export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;

  const todayKey = toDateKeyVN();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tổng quan"
        description={`${weekdayLabel(todayKey)}, ${formatLocalDate(todayKey)}`}
      />
      {user.role === UserRole.MANAGER && <ManagerDashboard todayKey={todayKey} />}
      {user.role === UserRole.MEMBER && <MemberDashboard memberId={user.id} todayKey={todayKey} />}
      {user.role === UserRole.COACH && <CoachDashboard coachId={user.id} todayKey={todayKey} />}
      {user.role === UserRole.RECEPTIONIST && <ReceptionistDashboard todayKey={todayKey} />}
    </div>
  );
}
