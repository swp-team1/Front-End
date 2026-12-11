import { UserRole } from '@/shared/constants/enums';
import { useAuthStore } from '@/features/auth/store/authStore';
import { CoachTraining } from '@/features/training/components/CoachTraining';
import { MemberTraining } from '@/features/training/components/MemberTraining';

export function TrainingPage() {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  return user.role === UserRole.COACH ? (
    <CoachTraining coachId={user.id} />
  ) : (
    <MemberTraining memberId={user.id} />
  );
}
