import { StatusBadge } from '@/shared/components/StatusBadge';
import { getPaymentDisplayState, PAYMENT_STATE_META } from '@/features/payments/paymentStatus';
import type { PaymentItem } from '@/features/payments/types';

export function PaymentStatusBadge({ payment }: { payment: PaymentItem }) {
  const meta = PAYMENT_STATE_META[getPaymentDisplayState(payment)];
  return <StatusBadge label={meta.label} tone={meta.tone} className="whitespace-nowrap" />;
}
