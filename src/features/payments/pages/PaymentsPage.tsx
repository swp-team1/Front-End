import { USE_MOCK_API } from '@/shared/api/httpClient';
import { UserRole } from '@/shared/constants/enums';
import { MyPaymentsView } from '@/features/payments/components/MyPaymentsView';
import { PaymentsUnavailable } from '@/features/payments/components/PaymentNotices';
import { TransactionsView } from '@/features/payments/components/TransactionsView';

export function PaymentsPage({ viewer }: { viewer: { role: UserRole; id: number } }) {
  if (!USE_MOCK_API) return <PaymentsUnavailable />;

  if (viewer.role === UserRole.MEMBER) {
    return <MyPaymentsView memberId={viewer.id} />;
  }
  return <TransactionsView />;
}
