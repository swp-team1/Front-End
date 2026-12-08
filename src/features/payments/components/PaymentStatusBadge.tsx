import { StatusBadge } from '@/shared/components/StatusBadge';
import type { PaymentStatus } from '@/shared/constants/enums';
import { getPaymentDisplayState, PAYMENT_STATE_META } from '@/features/payments/paymentStatus';
import type { MockPaymentUiState } from '@/features/payments/types';

export function PaymentStatusBadge({
  payment,
}: {
  payment: { status: PaymentStatus; mockUiState?: MockPaymentUiState };
}) {
  const meta = PAYMENT_STATE_META[getPaymentDisplayState(payment)];
  return <StatusBadge label={meta.label} tone={meta.tone} className="whitespace-nowrap" />;
}
