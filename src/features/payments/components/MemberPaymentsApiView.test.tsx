import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PaymentMethod, PaymentStatus, SubscriptionStatus } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { paymentsApi } from '@/features/payments/api/paymentsApi';
import { MemberPaymentsApiView } from '@/features/payments/components/MemberPaymentsApiView';
import type {
  InvoiceResponseDto,
  MemberPaymentRecord,
  SubscriptionResponseDto,
} from '@/features/payments/types';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

function renderView(memberId = 4) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemberPaymentsApiView memberId={memberId} />
    </QueryClientProvider>,
  );
}

const PAID_PAYMENT: MemberPaymentRecord = {
  id: 101,
  subscriptionId: 201,
  amount: 1_950_000,
  method: PaymentMethod.BANK_TRANSFER,
  status: PaymentStatus.PAID,
  transactionReference: 'FT261208001',
  checkoutUrl: null,
  paidAt: '2026-12-08T02:30:00Z',
  createdAt: '2026-12-08T02:20:00Z',
};

const PENDING_PAYMENT: MemberPaymentRecord = {
  id: 102,
  subscriptionId: 202,
  amount: 650_000,
  method: PaymentMethod.ONLINE,
  status: PaymentStatus.PENDING,
  transactionReference: 'PAYOS-LINK-102',
  checkoutUrl: 'https://stub.local/checkout/102',
  paidAt: null,
  createdAt: '2026-12-08T03:00:00Z',
};

const SUBSCRIPTIONS: SubscriptionResponseDto[] = [
  {
    id: 201,
    membershipPackageId: 10,
    membershipPackageName: 'Gói Quý Pro',
    status: SubscriptionStatus.SCHEDULED,
    price: 1_950_000,
    startDate: '2026-12-15',
    endDate: '2027-03-14',
    remainingSessions: null,
  },
  {
    id: 202,
    membershipPackageId: 11,
    membershipPackageName: 'Gói Tháng Cơ bản',
    status: SubscriptionStatus.PENDING_PAYMENT,
    price: 650_000,
    startDate: '2026-12-08',
    endDate: '2027-01-06',
    remainingSessions: 12,
  },
];

const INVOICE_101: InvoiceResponseDto = {
  id: 301,
  paymentId: 101,
  subscriptionId: 201,
  invoiceNumber: 'INV-000000000101',
  totalAmount: 1_950_000,
  issuedAt: '2026-12-08T02:30:05Z',
};

const HISTORY_PAYMENT = { ...PENDING_PAYMENT, id: 4 };
const PAYMENT_BEHIND_INVOICE = { ...PAID_PAYMENT, id: 5 };
const NEW_INVOICE = { ...INVOICE_101, paymentId: 5, invoiceNumber: 'INV-000000000005' };

describe('MemberPaymentsApiView (Phase 1 API thật)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('hiển thị trạng thái đang tải rồi chuyển sang trạng thái rỗng khi API trả mảng rỗng', async () => {
    let resolvePayments!: (value: MemberPaymentRecord[]) => void;
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockReturnValue(
      new Promise<MemberPaymentRecord[]>((resolve) => {
        resolvePayments = resolve;
      }),
    );
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([]);
    vi.spyOn(paymentsApi, 'listMyInvoices').mockResolvedValue([]);

    renderView();
    expect(screen.getByText('Đang tải lịch sử thanh toán…')).toBeInTheDocument();
    expect(screen.queryByText('Bạn chưa có thanh toán nào.')).toBeNull();

    resolvePayments([]);
    expect(await screen.findByText('Bạn chưa có thanh toán nào.')).toBeInTheDocument();
    expect(await screen.findByText('Bạn chưa có hóa đơn nào.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Chi tiết giao dịch')).toBeNull();
  });

  it('phân biệt lỗi API với danh sách rỗng và cho phép thử lại', async () => {
    const user = userEvent.setup();
    const listSpy = vi
      .spyOn(paymentsApi, 'listMyRealPayments')
      .mockRejectedValueOnce(new ApiClientError(500, 'Internal server error'))
      .mockResolvedValueOnce([]);
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([]);
    vi.spyOn(paymentsApi, 'listMyInvoices').mockResolvedValue([]);

    renderView();
    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error');
    expect(screen.queryByText('Bạn chưa có thanh toán nào.')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('Bạn chưa có thanh toán nào.')).toBeInTheDocument();
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it('nối đủ 5 endpoint đọc, hiển thị đúng BANK_TRANSFER, SCHEDULED, hóa đơn JSON và chuyển focus khi chọn', async () => {
    const user = userEvent.setup();
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([PAID_PAYMENT, PENDING_PAYMENT]);
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue(SUBSCRIPTIONS);
    vi.spyOn(paymentsApi, 'listMyInvoices').mockResolvedValue([INVOICE_101]);
    const getDetailSpy = vi
      .spyOn(paymentsApi, 'getRealPaymentById')
      .mockImplementation(async (id) => (id === 101 ? PAID_PAYMENT : PENDING_PAYMENT));
    const getInvoiceSpy = vi
      .spyOn(paymentsApi, 'getInvoiceByPaymentId')
      .mockResolvedValue(INVOICE_101);

    renderView();

    expect((await screen.findAllByText('Gói Quý Pro')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Chuyển khoản').length).toBeGreaterThan(0);
    expect(await screen.findByText('Chờ kích hoạt')).toBeInTheDocument();
    expect(screen.getByText('15/12/2026 – 14/03/2027')).toBeInTheDocument();
    expect(screen.getAllByText('INV-000000000101').length).toBeGreaterThan(0);
    expect(await screen.findByRole('button', { name: /Tải hóa đơn PDF/ })).toBeDisabled();
    expect(screen.queryByText(/dữ liệu mock/i)).toBeNull();
    expect(screen.queryByRole('link', { name: 'Tiếp tục thanh toán' })).toBeNull();
    expect(getDetailSpy).toHaveBeenCalledWith(101);
    expect(getInvoiceSpy).toHaveBeenCalledWith(101);

    // Chọn giao dịch PENDING #102 → đưa focus vào tiêu đề chi tiết và KHÔNG gọi API invoice
    await user.click(screen.getByRole('button', { name: 'Xem giao dịch #102' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '#102', level: 2 })).toHaveFocus();
    });
    expect(getDetailSpy).toHaveBeenCalledWith(102);
    expect(getInvoiceSpy).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Giao dịch đang chờ xác nhận từ hệ thống/)).toBeInTheDocument();
    expect(screen.getByText('08/12/2026 – 06/01/2027')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
  });

  it('mở giao dịch #5 từ hóa đơn khi lịch sử mới có #4', async () => {
    const user = userEvent.setup();
    let resolveDetail!: (payment: MemberPaymentRecord) => void;
    const deferredDetail = new Promise<MemberPaymentRecord>((resolve) => {
      resolveDetail = resolve;
    });
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([HISTORY_PAYMENT]);
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([]);
    vi.spyOn(paymentsApi, 'listMyInvoices').mockResolvedValue([NEW_INVOICE]);
    const detailSpy = vi
      .spyOn(paymentsApi, 'getRealPaymentById')
      .mockImplementation(async (id) => (id === 5 ? deferredDetail : HISTORY_PAYMENT));
    const invoiceSpy = vi
      .spyOn(paymentsApi, 'getInvoiceByPaymentId')
      .mockResolvedValue(NEW_INVOICE);

    renderView();

    const invoiceButton = await screen.findByRole('button', {
      name: 'Xem giao dịch #5 từ hóa đơn INV-000000000005',
    });
    invoiceButton.focus();
    await user.keyboard('{Enter}');
    const panel = within(screen.getByRole('complementary', { name: 'Chi tiết giao dịch' }));
    expect(panel.getByRole('heading', { name: '#5' })).toHaveFocus();
    expect(panel.getByText('Đang tải chi tiết giao dịch…')).toBeInTheDocument();
    expect(detailSpy).toHaveBeenLastCalledWith(5);
    expect(invoiceSpy).not.toHaveBeenCalled();

    resolveDetail(PAYMENT_BEHIND_INVOICE);
    expect(await panel.findByText(NEW_INVOICE.invoiceNumber)).toBeInTheDocument();
    expect(panel.getByRole('heading', { name: '#5' })).toHaveFocus();
    expect(invoiceSpy).toHaveBeenCalledExactlyOnceWith(5);
  });

  it('giữ panel hóa đơn khi lịch sử lỗi và cho thử lại chi tiết sau 500 hoặc 404', async () => {
    const user = userEvent.setup();
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockRejectedValue(
      new ApiClientError(500, 'Không tải được lịch sử'),
    );
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([]);
    vi.spyOn(paymentsApi, 'listMyInvoices').mockResolvedValue([NEW_INVOICE]);
    const detailSpy = vi
      .spyOn(paymentsApi, 'getRealPaymentById')
      .mockRejectedValueOnce(new ApiClientError(500, 'Không tải được chi tiết'))
      .mockRejectedValueOnce(new ApiClientError(404, 'Resource not found'))
      .mockResolvedValueOnce(PAYMENT_BEHIND_INVOICE);
    vi.spyOn(paymentsApi, 'getInvoiceByPaymentId').mockResolvedValue(NEW_INVOICE);

    renderView();

    expect(await screen.findByText('Không tải được lịch sử')).toBeInTheDocument();
    await user.click(
      await screen.findByRole('button', {
        name: 'Xem giao dịch #5 từ hóa đơn INV-000000000005',
      }),
    );
    const panel = within(screen.getByRole('complementary', { name: 'Chi tiết giao dịch' }));
    expect(await panel.findByRole('alert')).toHaveTextContent('Không tải được chi tiết');
    expect(panel.getByRole('heading', { name: '#5' })).toHaveFocus();

    await user.click(panel.getByRole('button', { name: 'Thử lại' }));
    expect(await panel.findByText('Không tìm thấy giao dịch này.')).toBeInTheDocument();
    expect(panel.getByRole('heading', { name: '#5' })).toBeInTheDocument();
    await user.click(panel.getByRole('button', { name: 'Thử lại' }));
    expect(await panel.findByText(NEW_INVOICE.invoiceNumber)).toBeInTheDocument();
    expect(detailSpy.mock.calls).toEqual([[5], [5], [5]]);
  });

  it('giữ giao dịch đang chọn khi request của giao dịch trước về muộn', async () => {
    const user = userEvent.setup();
    let resolveDetail!: (payment: MemberPaymentRecord) => void;
    const deferredDetail = new Promise<MemberPaymentRecord>((resolve) => {
      resolveDetail = resolve;
    });
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([HISTORY_PAYMENT]);
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([]);
    vi.spyOn(paymentsApi, 'listMyInvoices').mockResolvedValue([NEW_INVOICE]);
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockImplementation(async (id) =>
      id === 5 ? deferredDetail : HISTORY_PAYMENT,
    );
    const invoiceSpy = vi
      .spyOn(paymentsApi, 'getInvoiceByPaymentId')
      .mockResolvedValue(NEW_INVOICE);

    renderView();
    const row = await screen.findByRole('button', { name: 'Xem giao dịch #4' });
    await user.click(
      await screen.findByRole('button', {
        name: 'Xem giao dịch #5 từ hóa đơn INV-000000000005',
      }),
    );
    const panel = within(screen.getByRole('complementary', { name: 'Chi tiết giao dịch' }));
    expect(panel.getByRole('heading', { name: '#5' })).toHaveFocus();
    await user.click(row);
    expect(panel.getByRole('heading', { name: '#4' })).toHaveFocus();
    await act(async () => {
      resolveDetail(PAYMENT_BEHIND_INVOICE);
      await deferredDetail;
    });
    expect(panel.getByRole('heading', { name: '#4' })).toHaveFocus();
    expect(panel.queryByText(NEW_INVOICE.invoiceNumber)).not.toBeInTheDocument();
    expect(invoiceSpy).not.toHaveBeenCalled();
  });

  it('xử lý 404 của GET /invoices/payments/{id} không làm hỏng chi tiết giao dịch', async () => {
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([PAID_PAYMENT]);
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([]);
    vi.spyOn(paymentsApi, 'listMyInvoices').mockResolvedValue([]);
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(PAID_PAYMENT);
    vi.spyOn(paymentsApi, 'getInvoiceByPaymentId').mockRejectedValue(
      new ApiClientError(404, 'Invoice not found'),
    );

    renderView();
    // Khi không có subscription khớp, hiển thị đúng mã đăng ký từ BE thay vì tự bịa tên gói
    expect(await screen.findByText('Đăng ký #201')).toBeInTheDocument();
    expect(await screen.findByText('Chưa có hóa đơn cho giao dịch này.')).toBeInTheDocument();
  });
});
