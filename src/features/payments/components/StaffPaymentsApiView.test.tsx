import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { paymentsApi } from '@/features/payments/api/paymentsApi';
import { StaffPaymentsApiView } from '@/features/payments/components/StaffPaymentsApiView';
import type { MemberPaymentRecord } from '@/features/payments/types';
import { PaymentMethod, PaymentStatus } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCK', 'false'));
afterEach(() => vi.restoreAllMocks());

const paid: MemberPaymentRecord = {
  id: 4,
  subscriptionId: 10,
  memberId: 14,
  memberName: 'Hội viên A',
  amount: 50_000,
  status: PaymentStatus.PAID,
  method: PaymentMethod.ONLINE,
  provider: 'VNPAY',
  transactionReference: 'REF-4',
  checkoutUrl: null,
  paidAt: '2026-12-09T06:08:00Z',
  createdAt: '2026-12-09T06:00:00Z',
  expiresAt: null,
  cancelledAt: null,
  failureReason: null,
};

const pending: MemberPaymentRecord = {
  ...paid,
  id: 5,
  memberName: 'Hội viên B',
  status: PaymentStatus.PENDING,
  paidAt: null,
};

function openStaffView() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <StaffPaymentsApiView viewerId={3} />
    </QueryClientProvider>,
  );
}

it('giữ đúng panel khi chuyển nhanh giao dịch, lấy hóa đơn theo đúng paymentId', async () => {
  const user = userEvent.setup();
  vi.spyOn(paymentsApi, 'listStaffPayments').mockResolvedValue({
    items: [paid, pending],
    page: 0,
    size: 20,
    totalElements: 2,
    totalPages: 1,
    last: true,
  });
  let resolveFirst!: (payment: MemberPaymentRecord) => void;
  const first = new Promise<MemberPaymentRecord>((resolve) => {
    resolveFirst = resolve;
  });
  const detail = vi
    .spyOn(paymentsApi, 'getRealPaymentById')
    .mockReturnValueOnce(first)
    .mockResolvedValueOnce(pending)
    .mockResolvedValueOnce(paid);
  const invoice = vi.spyOn(paymentsApi, 'getInvoiceByPaymentId').mockResolvedValue({
    id: 21,
    paymentId: 4,
    subscriptionId: 10,
    invoiceNumber: 'INV-4',
    totalAmount: paid.amount,
    issuedAt: paid.paidAt!,
  });

  openStaffView();
  await user.click(await screen.findByRole('button', { name: 'Xem giao dịch #4' }));
  expect(screen.getByRole('heading', { name: 'Chi tiết giao dịch #4' })).toHaveFocus();
  expect(screen.getByText('Đang tải chi tiết…')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Xem giao dịch #5' }));
  const panel = screen.getByRole('complementary', { name: 'Chi tiết giao dịch #5' });
  expect(await within(panel).findByText('Hội viên B')).toBeInTheDocument();
  await act(async () => resolveFirst(paid));
  expect(within(panel).queryByText('Hội viên A')).toBeNull();
  expect(invoice).not.toHaveBeenCalled();
  expect(screen.getByRole('heading', { name: 'Chi tiết giao dịch #5' })).toHaveFocus();

  await user.click(screen.getByRole('button', { name: 'Xem giao dịch #4' }));
  expect(await screen.findByText('Hóa đơn INV-4')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Tải hóa đơn PDF' })).toBeEnabled();
  expect(invoice).toHaveBeenCalledExactlyOnceWith(4);
  expect(detail.mock.calls[1]).toEqual([5]);
});

it('phân biệt lỗi danh sách và dữ liệu rỗng khi lọc và tải lại', async () => {
  const user = userEvent.setup();
  const list = vi
    .spyOn(paymentsApi, 'listStaffPayments')
    .mockRejectedValueOnce(new ApiClientError(503, 'Không kết nối được máy chủ'))
    .mockResolvedValue({
      items: [],
      page: 0,
      size: 20,
      totalElements: 0,
      totalPages: 0,
      last: true,
    });
  openStaffView();
  expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được máy chủ');
  expect(screen.queryByText('Trang này không có giao dịch phù hợp.')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Tải lại danh sách' }));
  expect(await screen.findByText('Trang này không có giao dịch phù hợp.')).toBeInTheDocument();

  await user.selectOptions(screen.getByLabelText('Trạng thái'), 'PAID');
  await user.type(screen.getByLabelText('Mã thành viên'), '14');
  await user.click(screen.getByRole('button', { name: 'Lọc' }));
  expect(list).toHaveBeenLastCalledWith(
    { status: 'PAID', memberId: 14 },
    0,
    expect.any(AbortSignal),
  );
});

it('đọc trang kế tiếp từ BE rồi về trang đầu khi áp dụng bộ lọc', async () => {
  const user = userEvent.setup();
  const list = vi.spyOn(paymentsApi, 'listStaffPayments').mockImplementation(async (_, page) => ({
    items: page === 0 ? [paid] : [pending],
    page,
    size: 20,
    totalElements: 21,
    totalPages: 2,
    last: page === 1,
  }));
  openStaffView();
  expect(await screen.findByText('21 giao dịch')).toBeInTheDocument();
  expect(screen.getByText('Trang 1 / 2')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Trang sau' }));
  expect(await screen.findByRole('button', { name: 'Xem giao dịch #5' })).toBeInTheDocument();
  expect(screen.getByText('Trang 2 / 2')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
  expect(list).toHaveBeenLastCalledWith({}, 1, expect.any(AbortSignal));
  await user.selectOptions(screen.getByLabelText('Phương thức'), 'CASH');
  await user.click(screen.getByRole('button', { name: 'Lọc' }));
  expect(await screen.findByRole('button', { name: 'Xem giao dịch #4' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Xem giao dịch #5' })).toBeNull();
  expect(list).toHaveBeenLastCalledWith({ method: 'CASH' }, 0, expect.any(AbortSignal));
});

it('hiển thị lý do lỗi, hạn/hủy cho giao dịch FAILED để đối soát và cho phép tải lại khi lỗi chi tiết', async () => {
  const user = userEvent.setup();
  const failedWithLateNote: MemberPaymentRecord = {
    ...paid,
    id: 9,
    status: PaymentStatus.FAILED,
    provider: 'PAYOS',
    paidAt: null,
    expiresAt: '2026-12-09T06:15:00Z',
    cancelledAt: '2026-12-09T06:10:00Z',
    failureReason: 'Late PayOS confirmation received; refund required',
  };
  vi.spyOn(paymentsApi, 'listStaffPayments').mockResolvedValue({
    items: [failedWithLateNote],
    page: 0,
    size: 20,
    totalElements: 1,
    totalPages: 1,
    last: true,
  });
  const detail = vi
    .spyOn(paymentsApi, 'getRealPaymentById')
    .mockRejectedValueOnce(new ApiClientError(503, 'Lỗi tạm thời khi tải chi tiết'))
    .mockResolvedValueOnce(failedWithLateNote);
  const invoice = vi.spyOn(paymentsApi, 'getInvoiceByPaymentId');

  openStaffView();
  await user.click(await screen.findByRole('button', { name: 'Xem giao dịch #9' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Lỗi tạm thời khi tải chi tiết');
  await user.click(screen.getByRole('button', { name: 'Tải lại chi tiết' }));

  const panel = screen.getByRole('complementary', { name: 'Chi tiết giao dịch #9' });
  expect(
    await within(panel).findByText('Late PayOS confirmation received; refund required'),
  ).toBeInTheDocument();
  expect(within(panel).getByText('Hạn thanh toán')).toBeInTheDocument();
  expect(within(panel).getByText('Hủy lúc')).toBeInTheDocument();
  expect(within(panel).getByText('Lý do')).toBeInTheDocument();
  expect(detail).toHaveBeenCalledTimes(2);
  expect(invoice).not.toHaveBeenCalled();
});
