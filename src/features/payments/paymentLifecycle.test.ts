import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentStatus } from '@/shared/constants/enums';
import { paymentsApi } from '@/features/payments/api/paymentsApi';
import { PAYMENT_EXPIRED_REASON, PaymentOutcomeState } from '@/features/payments/types';
import { resetPaymentsMock } from '@/mocks/paymentsMock';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

describe('vòng đời thanh toán mock', () => {
  beforeEach(() => {
    vi.setSystemTime(new Date('2026-12-05T03:00:00Z'));
    resetPaymentsMock();
  });
  afterEach(() => vi.useRealTimers());

  it('giữ PENDING trước hạn và đối soát hết hạn theo nguồn mock ở đúng mốc', async () => {
    const checkout = await paymentsApi.getCheckout(9001, 4);
    expect(checkout.startDate).toBe('2026-12-05');
    expect(checkout.endDate).toBe('2027-03-04');

    const deadline = Date.parse(checkout.expiresAt);
    vi.setSystemTime(deadline - 1);
    expect(await paymentsApi.getById(9001, 4)).toMatchObject({ status: PaymentStatus.PENDING });

    vi.setSystemTime(deadline);
    await expect(paymentsApi.simulate(9001, 4, 'PAID')).rejects.toMatchObject({ code: 409 });
    await expect(paymentsApi.cancel(9001, 4)).rejects.toMatchObject({ code: 409 });
    const expired = {
      id: 9001,
      status: PaymentStatus.FAILED,
      failureReason: PAYMENT_EXPIRED_REASON,
    };
    expect(await paymentsApi.getById(9001, 4)).toMatchObject(expired);
    expect(await paymentsApi.listMine(4)).toContainEqual(expect.objectContaining(expired));
    expect(await paymentsApi.list({ status: PaymentOutcomeState.EXPIRED })).toContainEqual(
      expect.objectContaining(expired),
    );
  });

  it('chỉ một thao tác đồng thời có thể đổi trạng thái PENDING', async () => {
    const attempts = await Promise.allSettled([
      paymentsApi.cancel(9001, 4),
      paymentsApi.simulate(9001, 4, 'PAID'),
    ]);
    expect(attempts.filter((attempt) => attempt.status === 'fulfilled')).toHaveLength(1);
    expect(attempts).toContainEqual(
      expect.objectContaining({
        status: 'rejected',
        reason: expect.objectContaining({ code: 409 }),
      }),
    );
    expect((await paymentsApi.getById(9001, 4)).status).not.toBe(PaymentStatus.PENDING);
  });
});
