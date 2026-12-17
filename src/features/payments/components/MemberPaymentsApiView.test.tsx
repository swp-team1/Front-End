import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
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
      <MemoryRouter>
        <MemberPaymentsApiView memberId={memberId} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const PAID_PAYMENT: MemberPaymentRecord = {
  id: 101,
  subscriptionId: 201,
  memberId: 4,
  memberName: 'Nguyễn Minh Quân',
  amount: 1_950_000,
  method: PaymentMethod.BANK_TRANSFER,
  status: PaymentStatus.PAID,
  transactionReference: 'FT261208001',
  checkoutUrl: null,
  paidAt: '2026-12-08T02:30:00Z',
  createdAt: '2026-12-08T02:20:00Z',
  expiresAt: null,
  cancelledAt: null,
  failureReason: null,
};

const PENDING_PAYMENT: MemberPaymentRecord = {
  id: 102,
  subscriptionId: 202,
  memberId: 4,
  memberName: 'Nguyễn Minh Quân',
  amount: 650_000,
  method: PaymentMethod.ONLINE,
  status: PaymentStatus.PENDING,
  provider: 'SEPAY',
  transactionReference: 'DH102',
  checkoutUrl:
    'https://qr.sepay.vn/img?acc=0123456789&bank=MBBank&amount=650000&des=DH102&template=compact',
  paidAt: null,
  createdAt: '2026-12-08T03:00:00Z',
  expiresAt: '2026-12-08T03:15:00Z',
  cancelledAt: null,
  failureReason: null,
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

  it('giữ khóa đối soát với một gói chờ duy nhất', async () => {
    const locked = { ...PENDING_PAYMENT, status: PaymentStatus.RECONCILIATION_REQUIRED };
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([locked]);
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(locked);
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue(SUBSCRIPTIONS);
    vi.spyOn(paymentsApi, 'listMyInvoices').mockResolvedValue([]);
    renderView();
    expect(await screen.findByText(/Cần đối soát giao dịch #102/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Thanh toán bằng VietQR' })).toBeNull();
  });

  it('không cho chọn tùy ý khi BE trả hai gói chờ', async () => {
    const locked = { ...PENDING_PAYMENT, status: PaymentStatus.RECONCILIATION_REQUIRED };
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([locked]);
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(locked);
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([
      { ...SUBSCRIPTIONS[1], id: 203, membershipPackageName: 'PT 45' },
      SUBSCRIPTIONS[1],
    ]);
    vi.spyOn(paymentsApi, 'listMyInvoices').mockResolvedValue([]);
    renderView();
    expect(await screen.findByText(/nhiều gói chờ/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Thanh toán bằng VietQR' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Gói đăng ký chờ thanh toán' })).toBeNull();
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
    const pdfButton = await screen.findByRole('button', { name: 'Tải hóa đơn PDF' });
    expect(pdfButton).toBeEnabled();
    const downloadSpy = vi.spyOn(paymentsApi, 'downloadInvoicePdfByPayment').mockResolvedValueOnce({
      blob: new Blob(['%PDF-1.4'], { type: 'application/pdf' }),
      filename: 'INV-000000000101.pdf',
    });
    const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:invoice-101');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await user.click(pdfButton);
    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledExactlyOnceWith(
        101,
        'INV-000000000101.pdf',
        expect.any(AbortSignal),
      );
    });
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:invoice-101');
    expect(screen.queryByText(/dữ liệu mock/i)).toBeNull();
    // Phase 2: gói PENDING_PAYMENT có giao dịch ONLINE PENDING → hiện nút tiếp tục thanh toán
    expect(screen.getByRole('link', { name: 'Tiếp tục thanh toán' })).toHaveAttribute(
      'href',
      '/payments/checkout/102',
    );
    expect(getDetailSpy).toHaveBeenCalledWith(101);
    expect(getInvoiceSpy).toHaveBeenCalledWith(101);

    // Chọn giao dịch PENDING #102 → đưa focus vào tiêu đề chi tiết và KHÔNG gọi API invoice
    await user.click(screen.getByRole('button', { name: 'Xem giao dịch #102' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '#102', level: 2 })).toHaveFocus();
    });
    expect(getDetailSpy).toHaveBeenCalledWith(102);
    expect(getInvoiceSpy).toHaveBeenCalledTimes(1);
    const panel = within(screen.getByRole('complementary', { name: 'Chi tiết giao dịch' }));
    expect(await panel.findByRole('link', { name: 'Tiếp tục thanh toán' })).toHaveAttribute(
      'href',
      '/payments/checkout/102',
    );
    expect(screen.getByText('08/12/2026 – 06/01/2027')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
  });

  it('không mặc định giao dịch ONLINE là SePay và chặn mở lại giao dịch VNPAY cũ', async () => {
    const vnpayPending: MemberPaymentRecord = {
      id: 109,
      subscriptionId: 202,
      memberId: 4,
      memberName: 'Nguyễn Minh Quân',
      amount: 650_000,
      method: PaymentMethod.ONLINE,
      status: PaymentStatus.PENDING,
      transactionReference: 'VNP1765200000000ABCDEF12',
      checkoutUrl:
        'https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html?vnp_TxnRef=VNP1765200000000ABCDEF12',
      paidAt: null,
      createdAt: '2026-12-08T03:10:00Z',
      expiresAt: '2026-12-08T03:25:00Z',
      cancelledAt: null,
      failureReason: null,
    };
    const unknownOnlinePaid: MemberPaymentRecord = {
      id: 108,
      subscriptionId: 201,
      memberId: 4,
      memberName: 'Nguyễn Minh Quân',
      amount: 1_950_000,
      method: PaymentMethod.ONLINE,
      status: PaymentStatus.PAID,
      transactionReference: 'FT261208999',
      checkoutUrl: null,
      paidAt: '2026-12-08T02:40:00Z',
      createdAt: '2026-12-08T02:35:00Z',
      expiresAt: null,
      cancelledAt: null,
      failureReason: null,
    };
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([
      vnpayPending,
      unknownOnlinePaid,
    ]);
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue(SUBSCRIPTIONS);
    vi.spyOn(paymentsApi, 'listMyInvoices').mockResolvedValue([]);
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(vnpayPending);

    renderView();

    expect(await screen.findByText('Trực tuyến (Online)')).toBeInTheDocument();
    expect(screen.getAllByText('VNPAY (cũ)').length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: 'Tiếp tục thanh toán' })).toBeNull();
    expect(
      await screen.findByText(/Giao dịch #109 thuộc cổng cũ — không thanh toán lại/),
    ).toBeInTheDocument();
  });

  it('khóa CTA tạo mã QR mới trên banner khi gói PENDING_PAYMENT đã có giao dịch ONLINE FAILED và hiện lý do trong panel chi tiết', async () => {
    const failedOnline: MemberPaymentRecord = {
      id: 112,
      subscriptionId: 202,
      memberId: 4,
      memberName: 'Nguyễn Minh Quân',
      amount: 650_000,
      method: PaymentMethod.ONLINE,
      status: PaymentStatus.FAILED,
      provider: 'SEPAY',
      transactionReference: 'DH112',
      checkoutUrl:
        'https://qr.sepay.vn/img?acc=0123456789&bank=MBBank&amount=650000&des=DH112&template=compact',
      paidAt: null,
      createdAt: '2026-12-08T03:00:00Z',
      expiresAt: '2026-12-08T03:15:00Z',
      cancelledAt: '2026-12-08T03:05:00Z',
      failureReason: 'Payment expired',
    };
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([failedOnline]);
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([SUBSCRIPTIONS[1]!]);
    vi.spyOn(paymentsApi, 'listMyInvoices').mockResolvedValue([]);
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(failedOnline);

    renderView();

    expect(
      await screen.findByText(/Tạm khóa tạo mã QR mới — cần đối soát giao dịch #112/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Thanh toán bằng VietQR' })).toBeNull();
    const panel = within(screen.getByRole('complementary', { name: 'Chi tiết giao dịch' }));
    expect(await panel.findByText('Phiên thanh toán đã hết hạn')).toBeInTheDocument();
  });

  it('không mở nút Tiếp tục thanh toán cho giao dịch ONLINE PENDING có provider UNKNOWN ở cả banner lẫn panel chi tiết', async () => {
    const unknownPending: MemberPaymentRecord = {
      id: 115,
      subscriptionId: 202,
      memberId: 4,
      memberName: 'Nguyễn Minh Quân',
      amount: 650_000,
      method: PaymentMethod.ONLINE,
      status: PaymentStatus.PENDING,
      transactionReference: 'OTHER-GW-115',
      checkoutUrl: 'https://stub.local/checkout/115',
      paidAt: null,
      createdAt: '2026-12-08T03:12:00Z',
      expiresAt: '2026-12-08T03:27:00Z',
      cancelledAt: null,
      failureReason: null,
    };
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([unknownPending]);
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([SUBSCRIPTIONS[1]!]);
    vi.spyOn(paymentsApi, 'listMyInvoices').mockResolvedValue([]);
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(unknownPending);

    renderView();

    expect(
      await screen.findByText(/Giao dịch #115 chưa xác định cổng thanh toán/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tiếp tục thanh toán' })).toBeNull();
    const panel = within(screen.getByRole('complementary', { name: 'Chi tiết giao dịch' }));
    expect(
      await panel.findByText(/Chưa xác định được cổng thanh toán cho giao dịch #115/),
    ).toBeInTheDocument();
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

  describe('đồng nhất hành động theo cả gói với màn checkout (review độc lập)', () => {
    const SUB = SUBSCRIPTIONS[1]!;
    const reconciled: MemberPaymentRecord = {
      ...PENDING_PAYMENT,
      id: 1,
      status: PaymentStatus.RECONCILIATION_REQUIRED,
      transactionReference: 'DH1',
      checkoutUrl: null,
      failureReason: 'Cancelled | Late SePay confirmation received; refund required',
      createdAt: '2026-12-08T02:50:00Z',
      canRetryOnline: false,
      canPayOffline: false,
    };
    const pendingNewer: MemberPaymentRecord = {
      ...PENDING_PAYMENT,
      id: 2,
      transactionReference: 'DH2',
      checkoutUrl:
        'https://qr.sepay.vn/img?acc=0123456789&bank=MBBank&amount=650000&des=DH2&template=compact',
      createdAt: '2026-12-08T03:00:00Z',
    };

    function mockBackend(payments: MemberPaymentRecord[]) {
      vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue(payments);
      vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([SUB]);
      vi.spyOn(paymentsApi, 'listMyInvoices').mockResolvedValue([]);
      vi.spyOn(paymentsApi, 'getRealPaymentById').mockImplementation(async (id: number) => {
        const found = payments.find((p) => p.id === id);
        if (!found) throw new ApiClientError(404, 'Payment not found');
        return found;
      });
    }

    it('banner: có giao dịch cần đối soát thì không mời "Tiếp tục thanh toán" dù còn PENDING khác', async () => {
      mockBackend([pendingNewer, reconciled]);
      renderView();

      expect(
        await screen.findByText(/Cần đối soát giao dịch #1 — không thanh toán lại/),
      ).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Tiếp tục thanh toán' })).toBeNull();
      expect(screen.queryByRole('link', { name: 'Thanh toán bằng VietQR' })).toBeNull();
    });

    it('panel chi tiết PENDING #2: báo gói có giao dịch #1 cần đối soát, không có link thanh toán', async () => {
      mockBackend([pendingNewer, reconciled]);
      renderView();

      const panel = within(
        await screen.findByRole('complementary', { name: 'Chi tiết giao dịch' }),
      );
      expect(await panel.findByText(/Gói này có giao dịch #1 cần đối soát/)).toBeInTheDocument();
      expect(panel.queryByRole('link', { name: 'Tiếp tục thanh toán' })).toBeNull();
    });

    it('panel chi tiết FAILED retryable (PayOS cũ sau V6) không mời "Tạo mã QR mới" khi gói đang đối soát', async () => {
      const legacyCancelled: MemberPaymentRecord = {
        ...PENDING_PAYMENT,
        id: 6,
        provider: null,
        status: PaymentStatus.FAILED,
        checkoutUrl: 'https://pay.payos.vn/web/payos-link-6',
        transactionReference: 'payos-link-6',
        cancelledAt: '2026-12-01T05:03:00Z',
        failureReason: 'Cancelled',
        createdAt: '2026-12-01T05:00:00Z',
        canRetryOnline: true,
        canPayOffline: true,
      };
      mockBackend([legacyCancelled, { ...reconciled, id: 7, createdAt: '2026-12-02T05:00:00Z' }]);
      renderView();

      const panel = within(
        await screen.findByRole('complementary', { name: 'Chi tiết giao dịch' }),
      );
      expect(await panel.findByText(/Gói này có giao dịch #7 cần đối soát/)).toBeInTheDocument();
      expect(panel.queryByRole('link', { name: 'Tạo mã QR mới' })).toBeNull();
    });

    it('FAILED retryable và gói không có khoản nào khác → vẫn có "Tạo mã QR mới" (không chặn nhầm)', async () => {
      const cancelled: MemberPaymentRecord = {
        ...pendingNewer,
        status: PaymentStatus.FAILED,
        cancelledAt: '2026-12-08T03:05:00Z',
        failureReason: 'Cancelled',
        canRetryOnline: true,
        canPayOffline: true,
      };
      mockBackend([cancelled]);
      renderView();

      const panel = within(
        await screen.findByRole('complementary', { name: 'Chi tiết giao dịch' }),
      );
      expect(await panel.findByRole('link', { name: 'Tạo mã QR mới' })).toBeInTheDocument();
    });

    it('lịch sử chưa đọc được: panel chi tiết PENDING (mở từ hóa đơn) không cho tiếp tục thanh toán', async () => {
      const user = userEvent.setup();
      mockBackend([pendingNewer]);
      vi.mocked(paymentsApi.listMyRealPayments).mockRejectedValue(
        new ApiClientError(0, 'Network Error'),
      );
      vi.mocked(paymentsApi.listMyInvoices).mockResolvedValue([
        {
          ...INVOICE_101,
          id: 302,
          paymentId: 2,
          subscriptionId: 202,
          invoiceNumber: 'INV-000000000002',
        },
      ]);
      renderView();

      await user.click(await screen.findByRole('button', { name: /Xem giao dịch #2 từ hóa đơn/ }));
      const panel = within(
        await screen.findByRole('complementary', { name: 'Chi tiết giao dịch' }),
      );
      expect(
        await panel.findByText(/Đang kiểm tra các giao dịch khác của gói/),
      ).toBeInTheDocument();
      expect(panel.queryByRole('link', { name: 'Tiếp tục thanh toán' })).toBeNull();
    });
  });
});
