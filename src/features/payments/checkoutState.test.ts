import { describe, expect, it } from 'vitest';
import { PaymentMethod, PaymentStatus } from '@/shared/constants/enums';
import { resolveCheckoutView } from '@/features/payments/checkoutState';
import type { MemberPaymentRecord } from '@/features/payments/types';

const qr = (id: number, amount = 500_000) =>
  `https://qr.sepay.vn/img?acc=0123456789&bank=MBBank&amount=${amount}&des=DH${id}&template=compact`;

function rec(overrides: Partial<MemberPaymentRecord> & { id: number }): MemberPaymentRecord {
  return {
    subscriptionId: 9,
    memberId: 1,
    memberName: 'Hội viên',
    amount: 500_000,
    method: PaymentMethod.ONLINE,
    status: PaymentStatus.PENDING,
    provider: 'SEPAY',
    transactionReference: `DH${overrides.id}`,
    checkoutUrl: qr(overrides.id),
    paidAt: null,
    createdAt: '2026-12-08T05:00:00Z',
    expiresAt: null,
    cancelledAt: null,
    failureReason: null,
    canRetryOnline: true,
    canPayOffline: false,
    ...overrides,
  };
}

describe('resolveCheckoutView', () => {
  it('chưa có giao dịch nào → ready', () => {
    expect(resolveCheckoutView([])).toEqual({ kind: 'ready' });
  });

  it('PENDING với QR hợp lệ → qr kèm thông tin chuyển khoản', () => {
    const view = resolveCheckoutView([rec({ id: 10 })]);
    expect(view.kind).toBe('qr');
    if (view.kind === 'qr') {
      expect(view.transfer).toMatchObject({
        bankCode: 'MBBank',
        accountNumber: '0123456789',
        amount: 500_000,
        transferContent: 'DH10',
      });
    }
  });

  it('PENDING SePay chưa có checkoutUrl (202) → unresolved', () => {
    expect(resolveCheckoutView([rec({ id: 10, checkoutUrl: null })]).kind).toBe('unresolved');
  });

  it('PENDING không rõ cổng, URL lạ hoặc lệch số tiền → blocked với lý do tương ứng', () => {
    expect(
      resolveCheckoutView([
        rec({ id: 10, provider: null, checkoutUrl: null, transactionReference: null }),
      ]),
    ).toMatchObject({ kind: 'blocked', reason: 'unknown-gateway' });
    expect(
      resolveCheckoutView([rec({ id: 11, checkoutUrl: 'https://evil.example/img?acc=1' })]),
    ).toMatchObject({ kind: 'blocked', reason: 'unsafe-checkout-url' });
    expect(resolveCheckoutView([rec({ id: 12, checkoutUrl: qr(12, 1) })])).toMatchObject({
      kind: 'blocked',
      reason: 'unsafe-checkout-url',
    });
  });

  it('PENDING của PayOS/VNPAY cũ → blocked legacy-gateway (không bao giờ mở lại)', () => {
    expect(
      resolveCheckoutView([
        rec({
          id: 20,
          provider: null,
          transactionReference: 'p',
          checkoutUrl: 'https://pay.payos.vn/web/p',
        }),
      ]),
    ).toMatchObject({ kind: 'blocked', reason: 'legacy-gateway' });
  });

  it('PAID thắng mọi trạng thái khác; RECONCILIATION thắng PENDING', () => {
    expect(
      resolveCheckoutView([
        rec({ id: 1, status: PaymentStatus.FAILED }),
        rec({ id: 2, status: PaymentStatus.PAID }),
        rec({ id: 3 }),
      ]).kind,
    ).toBe('paid');
    expect(
      resolveCheckoutView([
        rec({ id: 1 }),
        rec({ id: 2, status: PaymentStatus.RECONCILIATION_REQUIRED }),
      ]).kind,
    ).toBe('reconciliation');
  });

  it('FAILED gần nhất: retryable theo canRetryOnline của BE (thiếu cờ coi là bị chặn)', () => {
    expect(
      resolveCheckoutView([rec({ id: 1, status: PaymentStatus.FAILED, canRetryOnline: true })]),
    ).toMatchObject({ kind: 'failed', retryable: true });
    expect(
      resolveCheckoutView([rec({ id: 1, status: PaymentStatus.FAILED, canRetryOnline: false })]),
    ).toMatchObject({ kind: 'failed', retryable: false });
    expect(
      resolveCheckoutView([
        rec({ id: 1, status: PaymentStatus.FAILED, canRetryOnline: undefined }),
      ]),
    ).toMatchObject({ kind: 'failed', retryable: false });
  });

  it('giao dịch CASH FAILED không ảnh hưởng luồng QR', () => {
    expect(
      resolveCheckoutView([
        rec({ id: 1, method: PaymentMethod.CASH, status: PaymentStatus.FAILED, checkoutUrl: null }),
      ]),
    ).toEqual({ kind: 'ready' });
  });

  it('bản ghi tracked (poll GET /payments/{id}) thế chỗ bản cũ trong danh sách', () => {
    const stale = rec({ id: 5 });
    const fresh = rec({ id: 5, status: PaymentStatus.PAID, checkoutUrl: null });
    expect(resolveCheckoutView([stale], fresh).kind).toBe('paid');
    // tracked của gói khác không được trộn vào
    expect(
      resolveCheckoutView([stale], rec({ id: 6, subscriptionId: 77, status: PaymentStatus.PAID }))
        .kind,
    ).toBe('qr');
  });

  it('chọn giao dịch PENDING mới nhất khi có nhiều bản ghi', () => {
    const view = resolveCheckoutView([
      rec({ id: 1, createdAt: '2026-12-08T05:00:00Z' }),
      rec({ id: 2, createdAt: '2026-12-08T05:10:00Z' }),
    ]);
    expect(view.kind === 'qr' && view.payment.id).toBe(2);
  });
});
