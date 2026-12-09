import { PaymentsPage } from '@/features/payments/pages/PaymentsPage';
import { PaymentCheckoutPage } from '@/features/payments/pages/PaymentCheckoutPage';
import { PaymentResultPage } from '@/features/payments/pages/PaymentResultPage';
import { useAuthStore } from '@/features/auth/store/authStore';

export function PaymentsRoute() {
  const user = useAuthStore((state) => state.user);
  return user ? <PaymentsPage viewer={user} /> : null;
}

export function MemberPaymentRoute({
  page,
}: {
  page: 'subscription-checkout' | 'checkout' | 'return' | 'cancel';
}) {
  const memberId = useAuthStore((state) => state.user?.id);
  if (memberId === undefined) return null;

  if (page === 'subscription-checkout') {
    return <PaymentCheckoutPage key={memberId} memberId={memberId} entry="subscription" />;
  }
  if (page === 'checkout') {
    return <PaymentCheckoutPage key={memberId} memberId={memberId} entry="payment" />;
  }
  return <PaymentResultPage key={memberId} source={page} memberId={memberId} />;
}
