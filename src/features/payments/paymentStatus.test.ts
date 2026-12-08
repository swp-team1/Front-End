import { describe, expect, it, vi } from 'vitest';
import { PaymentMethod, PaymentStatus } from '@/shared/constants/enums';
import {
  canContinueCheckout,
  getPaymentDisplayState,
  summarizePayments,
} from '@/features/payments/paymentStatus';
import { MockPaymentUiState, type PaymentItem } from '@/features/payments/types';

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
describe('paymentStatus (chế độ mock)', () => {
  it('FAILED do BE trả về hiển thị là FAILED, không tự đổi thành đã hủy / hết hạn', () => {
    expect(getPaymentDisplayState(makePayment({ status: PaymentStatus.FAILED }))).toBe(
      PaymentStatus.FAILED,
    );
  });

  it('mock gắn trạng thái giao diện riêng thì hiện trạng thái mô phỏng đó', () => {
    const payment = makePayment({
      status: PaymentStatus.FAILED,
      mockUiState: MockPaymentUiState.EXPIRED,
    });
    expect(getPaymentDisplayState(payment)).toBe(MockPaymentUiState.EXPIRED);
  });

  it('chỉ thanh toán PayOS đang chờ mới được tiếp tục checkout', () => {
    expect(canContinueCheckout(makePayment({}))).toBe(true);
    expect(canContinueCheckout(makePayment({ method: PaymentMethod.CASH }))).toBe(false);
    expect(canContinueCheckout(makePayment({ status: PaymentStatus.PAID }))).toBe(false);
    expect(canContinueCheckout(makePayment({ mockUiState: MockPaymentUiState.CANCELLED }))).toBe(
      false,
    );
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
