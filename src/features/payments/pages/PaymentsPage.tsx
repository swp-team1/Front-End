import { useLocation } from 'react-router-dom';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { UserRole } from '@/shared/constants/enums';
import { MemberPaymentsApiView } from '@/features/payments/components/MemberPaymentsApiView';
import { MyPaymentsView } from '@/features/payments/components/MyPaymentsView';
import { StaffPaymentsApiView } from '@/features/payments/components/StaffPaymentsApiView';
import { TransactionsView } from '@/features/payments/components/TransactionsView';
import { CounterPaymentPanel } from '@/features/payments/components/CounterPaymentPanel';
import { readCounterHandoff } from '@/features/payments/counterHandoff';

export function PaymentsPage({ viewer }: { viewer: { role: UserRole; id: number } }) {
  const location = useLocation();
  if (viewer.role === UserRole.MEMBER) {
    return USE_MOCK_API ? (
      <MyPaymentsView memberId={viewer.id} />
    ) : (
      <MemberPaymentsApiView key={viewer.id} memberId={viewer.id} />
    );
  }

  if (viewer.role !== UserRole.MANAGER && viewer.role !== UserRole.RECEPTIONIST) return null;

  // BR29: Chỉ RECEPTIONIST mới được ghi nhận thu tiền tại quầy. MANAGER chỉ xem, lọc, đối soát và xuất báo cáo.
  const handoff =
    viewer.role === UserRole.RECEPTIONIST
      ? readCounterHandoff(location.state, location.search)
      : null;
  const counterPanel =
    viewer.role === UserRole.RECEPTIONIST ? (
      <CounterPaymentPanel
        key={viewer.id + ':' + location.key}
        viewerId={viewer.id}
        handoff={handoff}
      />
    ) : null;

  return USE_MOCK_API ? (
    <TransactionsView counterPanel={counterPanel} />
  ) : (
    <StaffPaymentsApiView
      key={viewer.role + ':' + viewer.id}
      viewerId={viewer.id}
      viewerRole={viewer.role}
      counterPanel={counterPanel}
    />
  );
}
