import { describe, expect, it, vi } from 'vitest';
import { PaymentMethod, PaymentStatus } from '@/shared/constants/enums';
import {
  canContinueCheckout,
  getPaymentDisplayState,
  summarizePayments,
} from '@/features/payments/paymentStatus';
import {
  PAYMENT_EXPIRED_REASON,
  PaymentOutcomeState,
  type PaymentItem,
} from '@/features/payments/types';

function makePayment(overrides: Partial<PaymentItem>): PaymentItem {
  return {
    id: 1,
    subscriptionId: 1,
    memberId: 4,
    memberName: 'Test',
    memberEmail: 'test@sportcore.vn',
    packageName: 'Gói test',
    amount: 100_000,
    method: PaymentMethod.ONLINE,
    status: PaymentStatus.PENDING,
    orderCode: '1',
    transactionReference: null,
    receivedByName: null,
    createdAt: '2026-12-05T01:00:00Z',
    paidAt: null,
    ...overrides,
  };
}

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});
describe('paymentStatus (trạng thái hiển thị theo hợp đồng BE)', () => {
  it('FAILED không có dấu hiệu hủy/hết hạn vẫn hiển thị là FAILED', () => {
    expect(getPaymentDisplayState(makePayment({ status: PaymentStatus.FAILED }))).toBe(
      PaymentStatus.FAILED,
    );
  });

  it("FAILED có cancelledAt → Đã hủy; failureReason 'Payment expired' → Hết hạn (chỉ suy từ dữ liệu BE trả về)", () => {
    expect(
      getPaymentDisplayState(
        makePayment({
          status: PaymentStatus.FAILED,
          cancelledAt: '2026-12-05T01:05:00Z',
          failureReason: 'Cancelled',
        }),
      ),
    ).toBe(PaymentOutcomeState.CANCELLED);
    expect(
      getPaymentDisplayState(
        makePayment({ status: PaymentStatus.FAILED, failureReason: PAYMENT_EXPIRED_REASON }),
      ),
    ).toBe(PaymentOutcomeState.EXPIRED);
    expect(
      getPaymentDisplayState(
        makePayment({ status: PaymentStatus.FAILED, failureReason: 'Late SePay confirmation' }),
      ),
    ).toBe(PaymentStatus.FAILED);
  });

  it('chỉ FAILED mới được suy ra Đã hủy/Hết hạn, các trạng thái khác giữ nguyên', () => {
    expect(
      getPaymentDisplayState(
        makePayment({
          status: PaymentStatus.RECONCILIATION_REQUIRED,
          cancelledAt: '2026-12-05T01:05:00Z',
        }),
      ),
    ).toBe(PaymentStatus.RECONCILIATION_REQUIRED);
    expect(getPaymentDisplayState(makePayment({ status: PaymentStatus.PAID }))).toBe(
      PaymentStatus.PAID,
    );
  });

  it('chỉ thanh toán VietQR đang chờ mới được tiếp tục checkout', () => {
    expect(canContinueCheckout(makePayment({}))).toBe(true);
    expect(canContinueCheckout(makePayment({ method: PaymentMethod.CASH }))).toBe(false);
    expect(canContinueCheckout(makePayment({ status: PaymentStatus.PAID }))).toBe(false);
    expect(
      canContinueCheckout(
        makePayment({ status: PaymentStatus.FAILED, cancelledAt: '2026-12-05T01:05:00Z' }),
      ),
    ).toBe(false);
  });

  it('tính 3 thẻ số liệu: chỉ cộng tiền giao dịch PAID', () => {
    const summary = summarizePayments([
      makePayment({ id: 1, status: PaymentStatus.PAID, amount: 1_000_000 }),
      makePayment({
        id: 2,
        status: PaymentStatus.PAID,
        amount: 500_000,
        method: PaymentMethod.CASH,
      }),
      makePayment({ id: 3, status: PaymentStatus.PENDING, amount: 700_000 }),
      makePayment({ id: 4, status: PaymentStatus.FAILED, amount: 900_000 }),
    ]);
    expect(summary).toEqual({ totalCollected: 1_500_000, onlinePaidCount: 1, pendingCount: 1 });
  });
});
