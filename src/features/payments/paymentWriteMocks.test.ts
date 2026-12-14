import { afterEach, expect, it, vi } from 'vitest';
import { PaymentMethod, PaymentStatus, SubscriptionStatus } from '@/shared/constants/enums';
import { paymentsApi } from '@/features/payments/api/paymentsApi';
import {
  mockCreateSubscription,
  mockListActivePackages,
  resetMembershipsMock,
} from '@/mocks/membershipsMock';
import { mockCancelPayment, mockSimulatePaid, resetPaymentsMock } from '@/mocks/paymentsMock';

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCK', 'true'));

afterEach(() => {
  resetMembershipsMock();
  resetPaymentsMock();
});

it('thu tại quầy cùng key chỉ tạo một giao dịch và đồng bộ gói trong mock', async () => {
  const signal = new AbortController().signal;
  const member = await paymentsApi.getCounterMember(101, signal);
  const available = (await mockListActivePackages()).data;
  const subscription = (
    await mockCreateSubscription(101, { membershipPackageId: available[0]!.id })
  ).data;
  const input = {
    viewerId: 8,
    member,
    subscription,
    paymentMethod: PaymentMethod.BANK_TRANSFER,
    confirmedAmount: subscription.price,
  };
  const [first, replay] = await Promise.all([
    paymentsApi.recordCounterPayment(input),
    paymentsApi.recordCounterPayment(input),
  ]);
  expect(first).toEqual(replay);
  expect(first.status).toBe(PaymentStatus.PAID);
  expect(
    (await paymentsApi.listCounterSubscriptions(101, signal)).find(
      (item) => item.id === subscription.id,
    )?.status,
  ).toBe(SubscriptionStatus.SCHEDULED);
  await expect(paymentsApi.recordCounterPayment({ ...input, viewerId: 9 })).rejects.toMatchObject({
    code: 409,
  });
  expect(
    (await paymentsApi.list({})).filter((item) => item.subscriptionId === subscription.id),
  ).toHaveLength(1);
});

it('sau hủy PayOS mock nhiều lượt retry dùng cùng giao dịch mới, và khóa retry sau PAID', async () => {
  await mockCancelPayment(9001, 4);
  const [first, replay] = await Promise.all([
    paymentsApi.retryMockCheckout(9001, 4),
    paymentsApi.retryMockCheckout(9001, 4),
  ]);
  expect(first.id).not.toBe(9001);
  expect(replay.id).toBe(first.id);
  expect(first.status).toBe(PaymentStatus.PENDING);
  await mockSimulatePaid(first.id, 4);
  await expect(paymentsApi.retryMockCheckout(9001, 4)).rejects.toMatchObject({ code: 409 });
});
