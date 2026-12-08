import { USE_MOCK_API } from '@/shared/api/httpClient';
import { UserRole } from '@/shared/constants/enums';
import { MemberPaymentsApiView } from '@/features/payments/components/MemberPaymentsApiView';
import { MyPaymentsView } from '@/features/payments/components/MyPaymentsView';
import { PaymentsUnavailable } from '@/features/payments/components/PaymentNotices';
import { TransactionsView } from '@/features/payments/components/TransactionsView';

export function PaymentsPage({ viewer }: { viewer: { role: UserRole; id: number } }) {
  if (viewer.role === UserRole.MEMBER) {
    return USE_MOCK_API ? (
      <MyPaymentsView memberId={viewer.id} />
    ) : (
      <MemberPaymentsApiView key={viewer.id} memberId={viewer.id} />
    );
  }

  if (!USE_MOCK_API) return <PaymentsUnavailable />;
  return <TransactionsView />;
}
