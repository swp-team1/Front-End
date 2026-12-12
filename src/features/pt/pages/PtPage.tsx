import { UserRole } from '@/shared/constants/enums';
import { toDateKeyVN } from '@/shared/utils/format';
import { PageHeader } from '@/shared/components/PageHeader';
import { useAuthStore } from '@/features/auth/store/authStore';
import { CoachPt } from '@/features/pt/components/CoachPt';
import { MemberPt } from '@/features/pt/components/MemberPt';
import { StaffPt } from '@/features/pt/components/StaffPt';

const DESCRIPTIONS: Record<UserRole, string> = {
  MEMBER: 'Đặt buổi tập riêng với huấn luyện viên bằng gói PT. Mỗi buổi trừ 1 lượt của gói.',
  COACH: 'Mở khung giờ rảnh để hội viên đặt, ghi kết quả sau mỗi buổi.',
  RECEPTIONIST: 'Xem lịch PT toàn trung tâm và đặt hộ hội viên tại quầy.',
  MANAGER: 'Theo dõi lịch PT, đặt hộ, hủy và quản lý lịch rảnh của huấn luyện viên.',
};

/** PT 1-1 (phân tích nhóm PT_1-1_PHAN_TICH.md, API BE dev 2f18c53). */
export function PtPage() {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  const todayKey = toDateKeyVN();

  return (
    <div className="space-y-5">
      <PageHeader title="PT 1-1" description={DESCRIPTIONS[user.role]} />
      {user.role === UserRole.MEMBER ? (
        <MemberPt memberId={user.id} memberName={user.fullName} todayKey={todayKey} />
      ) : user.role === UserRole.COACH ? (
        <CoachPt coachId={user.id} todayKey={todayKey} />
      ) : (
        <StaffPt role={user.role} userId={user.id} todayKey={todayKey} />
      )}
    </div>
  );
}
