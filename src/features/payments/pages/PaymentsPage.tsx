import { USE_MOCK_API } from '@/shared/api/httpClient';
import { UserRole } from '@/shared/constants/enums';
import { MemberPaymentsApiView } from '@/features/payments/components/MemberPaymentsApiView';
import { MyPaymentsView } from '@/features/payments/components/MyPaymentsView';
import { StaffPaymentsApiView } from '@/features/payments/components/StaffPaymentsApiView';
import { TransactionsView } from '@/features/payments/components/TransactionsView';

export function PaymentsPage({ viewer }: { viewer: { role: UserRole; id: number } }) {
  if (viewer.role === UserRole.MEMBER) {
    return USE_MOCK_API ? (
      <MyPaymentsView memberId={viewer.id} />
    ) : (
      <MemberPaymentsApiView key={viewer.id} memberId={viewer.id} />
    );
  }

  if (viewer.role !== UserRole.MANAGER && viewer.role !== UserRole.RECEPTIONIST) return null;

  return USE_MOCK_API ? (
    <TransactionsView />
  ) : (
    <StaffPaymentsApiView key={viewer.role + ':' + viewer.id} viewerId={viewer.id} />
  );
}
