import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { CounterPaymentPanel } from '@/features/payments/components/CounterPaymentPanel';
import { readCounterHandoff } from '@/features/payments/counterHandoff';
import { paymentsApi } from '@/features/payments/api/paymentsApi';
import type { SubscriptionResponseDto } from '@/features/payments/types';
import {
  AccountStatus,
  PaymentMethod,
  PaymentStatus,
  SubscriptionStatus,
} from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';

const enabled = vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
  return { offline: false };
});
vi.mock('@/features/payments/paymentWritePolicy', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/payments/paymentWritePolicy')>()),
  realPaymentWrites: enabled,
}));

const awaitingPayment: SubscriptionResponseDto = {
  id: 31,
  membershipPackageId: 1,
  membershipPackageName: 'Gói chờ',
  status: SubscriptionStatus.PENDING_PAYMENT,
  price: 50_000,
  startDate: '2026-12-10',
  endDate: '2027-01-08',
  remainingSessions: 10,
};
const handoff = { memberId: 4, subscriptionId: 31 };

function openPanel(target = handoff) {
  vi.spyOn(paymentsApi, 'getCounterMember').mockResolvedValue({
    id: 4,
    fullName: 'Hội viên A',
    email: 'member@example.test',
    accountStatus: AccountStatus.ACTIVE,
  });
  vi.spyOn(paymentsApi, 'listCounterMemberPayments').mockResolvedValue([]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <CounterPaymentPanel viewerId={8} handoff={target} />
    </QueryClientProvider>,
  );
  return client;
}

afterEach(() => {
  enabled.offline = false;
  vi.restoreAllMocks();
});

it('không ghi nhận tiền khi đọc lại giao dịch thất bại dù cache trước đó rỗng', async () => {
  enabled.offline = true;
  vi.spyOn(paymentsApi, 'listCounterSubscriptions').mockResolvedValue([awaitingPayment]);
  const record = vi.spyOn(paymentsApi, 'recordCounterPayment');
  const user = userEvent.setup();
  openPanel();
  vi.mocked(paymentsApi.listCounterMemberPayments)
    .mockResolvedValueOnce([])
    .mockRejectedValue(new ApiClientError(503, 'Tạm thời không đọc được giao dịch'));
  await user.type(await screen.findByLabelText('Xác nhận số tiền (VND)'), '50000');
  const submit = screen.getByRole('button', { name: 'Xác nhận đã thu tiền' });
  await waitFor(() => expect(submit).toBeEnabled());
  await user.click(submit);
  expect(await screen.findByText(/Chưa xác minh được danh sách giao dịch/)).toBeVisible();
  expect(record).not.toHaveBeenCalled();
});

it('khi BE xác nhận PAID, đồng bộ cache Payment và Membership rồi hiện nút tải PDF', async () => {
  enabled.offline = true;
  vi.spyOn(paymentsApi, 'listCounterSubscriptions').mockResolvedValue([awaitingPayment]);
  vi.spyOn(paymentsApi, 'recordCounterPayment').mockResolvedValue({
    id: 7,
    subscriptionId: 31,
    memberId: 4,
    memberName: 'Hội viên A',
    amount: 50_000,
    method: PaymentMethod.CASH,
    status: PaymentStatus.PAID,
    provider: null,
    transactionReference: null,
    checkoutUrl: null,
    paidAt: '2026-12-10T01:00:00Z',
    createdAt: '2026-12-10T01:00:00Z',
    expiresAt: null,
    cancelledAt: null,
    failureReason: null,
  });
  const client = openPanel();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Xác nhận số tiền (VND)'), '50000');
  await user.click(screen.getByRole('button', { name: 'Xác nhận đã thu tiền' }));
  expect(await screen.findByText(/Đã ghi nhận giao dịch #7/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Tải hóa đơn PDF' })).toBeEnabled();
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['subscriptions'] });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['payments'] });
});

it('handoff chỉ giữ ID và từ chối gói không thuộc danh sách của hội viên đã xác minh', async () => {
  expect(
    readCounterHandoff({
      from: 'memberships',
      memberId: 4,
      subscription: { id: 31, price: 1, status: 'PENDING_PAYMENT' },
    }),
  ).toEqual(handoff);
  expect(
    readCounterHandoff({ from: 'memberships', memberId: 4, subscription: { id: '31' } }),
  ).toBeNull();
  const state = { from: 'memberships', memberId: 4, subscription: { id: 31, price: 1 } };
  const path = '?collectMemberId=4&collectSubscriptionId=31';
  expect(readCounterHandoff(null, path)).toEqual(handoff);
  expect(readCounterHandoff(state, path)).toEqual(handoff);
  expect(readCounterHandoff(state, path + '&collectMemberId=5')).toBeNull();
  expect(readCounterHandoff(state, '?collectMemberId=5&collectSubscriptionId=31')).toBeNull();
  expect(readCounterHandoff(state, '?collectMemberId=4&collectSubscriptionId=32')).toBeNull();
  expect(readCounterHandoff(null, '?collectMemberId=0&collectSubscriptionId=31')).toBeNull();
  expect(readCounterHandoff(null, '?collectMemberId=4&collectSubscriptionId=abc')).toBeNull();
  vi.spyOn(paymentsApi, 'listCounterSubscriptions').mockResolvedValue([
    { ...awaitingPayment, id: 32 },
  ]);
  openPanel();
  expect(await screen.findByText(/không nằm trong danh sách chờ thanh toán/)).toBeInTheDocument();
  expect(screen.getByLabelText('Gói chờ thanh toán')).toHaveValue('');
  expect(screen.queryByRole('button', { name: 'Xác nhận đã thu tiền' })).toBeNull();
});

it('real mode cho kiểm tra số tiền nhưng chặn cả submit trực tiếp trên form', async () => {
  vi.spyOn(paymentsApi, 'listCounterSubscriptions').mockResolvedValue([awaitingPayment]);
  const send = vi.spyOn(paymentsApi, 'recordCounterPayment');
  openPanel();
  expect(await screen.findByRole('button', { name: 'Xác nhận đã thu tiền' })).toBeDisabled();
  fireEvent.submit(screen.getByRole('form', { name: 'Ghi nhận tại quầy' }));
  expect(send).not.toHaveBeenCalled();
});

it.each([409, 504])('khóa double-submit và hiển thị hướng đối soát khi BE trả %s', async (code) => {
  enabled.offline = true;
  const list = vi
    .spyOn(paymentsApi, 'listCounterSubscriptions')
    .mockResolvedValue([awaitingPayment]);
  const send = vi
    .spyOn(paymentsApi, 'recordCounterPayment')
    .mockRejectedValue(new ApiClientError(code, 'uncertain'));
  openPanel();
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Xác nhận số tiền (VND)'), '40000');
  const form = screen.getByRole('form', { name: 'Ghi nhận tại quầy' });
  fireEvent.submit(form);
  expect(await screen.findByRole('alert')).toHaveTextContent('Số tiền xác nhận phải đúng');
  expect(send).not.toHaveBeenCalled();
  const amount = screen.getByLabelText('Xác nhận số tiền (VND)');
  await user.clear(amount);
  await user.type(amount, '50000');
  fireEvent.submit(form);
  fireEvent.submit(form);
  await waitFor(() =>
    expect(screen.getByRole('alert')).toHaveTextContent('Đối soát danh sách giao dịch'),
  );
  expect(send).toHaveBeenCalledTimes(1);
  expect(list.mock.calls.length).toBeGreaterThanOrEqual(2);
});

it('chặn thu tiền tại quầy khi gói có giao dịch RECONCILIATION_REQUIRED hoặc canPayOffline=false', async () => {
  enabled.offline = true;
  vi.spyOn(paymentsApi, 'listCounterSubscriptions').mockResolvedValue([awaitingPayment]);
  const send = vi.spyOn(paymentsApi, 'recordCounterPayment');
  vi.spyOn(paymentsApi, 'getCounterMember').mockResolvedValue({
    id: 4,
    fullName: 'Hội viên A',
    email: 'member@example.test',
    accountStatus: AccountStatus.ACTIVE,
  });
  vi.spyOn(paymentsApi, 'listCounterMemberPayments').mockResolvedValue([
    {
      id: 91,
      subscriptionId: 31,
      memberId: 4,
      memberName: 'Hội viên A',
      amount: 50_000,
      method: PaymentMethod.ONLINE,
      status: PaymentStatus.RECONCILIATION_REQUIRED,
      provider: 'PAYOS',
      transactionReference: 'PAYOS-91',
      checkoutUrl: null,
      paidAt: null,
      createdAt: '2026-12-10T01:00:00Z',
      expiresAt: null,
      cancelledAt: '2026-12-10T01:02:00Z',
      failureReason: 'Late webhook received after cancel',
      canRetryOnline: false,
      canPayOffline: false,
    },
  ]);

  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <CounterPaymentPanel viewerId={8} handoff={handoff} />
    </QueryClientProvider>,
  );

  expect(
    await screen.findByText(/Không thu tiền tại quầy — cần chuyển Quản lý đối soát \(#91\)/),
  ).toBeInTheDocument();
  expect(screen.getByText(/Tuyệt đối không thu thêm tiền mặt\/chuyển khoản/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Xác nhận đã thu tiền' })).toBeDisabled();
  fireEvent.submit(screen.getByRole('form', { name: 'Ghi nhận tại quầy' }));
  expect(send).not.toHaveBeenCalled();
});

it('cho phép thu tiền tại quầy khi giao dịch online FAILED có canPayOffline=true', async () => {
  enabled.offline = true;
  vi.spyOn(paymentsApi, 'listCounterSubscriptions').mockResolvedValue([awaitingPayment]);
  vi.spyOn(paymentsApi, 'getCounterMember').mockResolvedValue({
    id: 4,
    fullName: 'Hội viên A',
    email: 'member@example.test',
    accountStatus: AccountStatus.ACTIVE,
  });
  vi.spyOn(paymentsApi, 'listCounterMemberPayments').mockResolvedValue([
    {
      id: 92,
      subscriptionId: 31,
      memberId: 4,
      memberName: 'Hội viên A',
      amount: 50_000,
      method: PaymentMethod.ONLINE,
      status: PaymentStatus.FAILED,
      provider: 'PAYOS',
      transactionReference: 'PAYOS-92',
      checkoutUrl: null,
      paidAt: null,
      createdAt: '2026-12-10T01:00:00Z',
      expiresAt: null,
      cancelledAt: '2026-12-10T01:02:00Z',
      failureReason: 'Cancelled on PayOS',
      canRetryOnline: true,
      canPayOffline: true,
    },
  ]);
  const send = vi.spyOn(paymentsApi, 'recordCounterPayment').mockResolvedValue({
    id: 93,
    subscriptionId: 31,
    memberId: 4,
    memberName: 'Hội viên A',
    amount: 50_000,
    method: PaymentMethod.CASH,
    status: PaymentStatus.PAID,
    provider: null,
    transactionReference: null,
    checkoutUrl: null,
    paidAt: '2026-12-10T01:05:00Z',
    createdAt: '2026-12-10T01:05:00Z',
    expiresAt: null,
    cancelledAt: null,
    failureReason: null,
  });

  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <CounterPaymentPanel viewerId={8} handoff={handoff} />
    </QueryClientProvider>,
  );

  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Xác nhận số tiền (VND)'), '50000');
  await user.click(screen.getByRole('button', { name: 'Xác nhận đã thu tiền' }));
  expect(await screen.findByText(/Đã ghi nhận giao dịch #93/)).toBeInTheDocument();
  expect(send).toHaveBeenCalledTimes(1);
});

it('khóa thu tiền tới khi biết chắc hội viên không còn giao dịch online đang mở', async () => {
  enabled.offline = true;
  openPanel();
  vi.spyOn(paymentsApi, 'listCounterSubscriptions').mockResolvedValue([awaitingPayment]);
  let answer: (payments: []) => void = () => {};
  vi.spyOn(paymentsApi, 'listCounterMemberPayments').mockReturnValue(
    new Promise((resolve) => (answer = resolve)),
  );

  const submit = await screen.findByRole('button', { name: 'Xác nhận đã thu tiền' });
  expect(submit).toBeDisabled();
  answer([]);
  await waitFor(() => expect(submit).toBeEnabled());
});
