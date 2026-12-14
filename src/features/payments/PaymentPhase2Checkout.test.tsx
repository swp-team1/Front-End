import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PaymentMethod, PaymentStatus, SubscriptionStatus } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { paymentsApi } from '@/features/payments/api/paymentsApi';
import { SUBSCRIPTION_QUERY_KEYS } from '@/features/payments/hooks/usePayments';
import { PaymentCheckoutPage } from '@/features/payments/pages/PaymentCheckoutPage';
import { PaymentResultPage } from '@/features/payments/pages/PaymentResultPage';
import {
  buildPayosIdempotencyKey,
  detectOnlineGateway,
  evaluateOfflinePaymentEligibility,
  findBlockingFailedOnlinePayment,
  formatCountdownSeconds,
  getRealPaymentMethodLabel,
  isSafeCheckoutUrl,
  resolveCallbackPaymentId,
} from '@/features/payments/payosCheckout';
import type { MemberPaymentRecord, SubscriptionResponseDto } from '@/features/payments/types';

function makeRecord(overrides: Partial<MemberPaymentRecord> = {}): MemberPaymentRecord {
  return {
    id: 800,
    subscriptionId: 301,
    memberId: 4,
    memberName: 'Nguyễn Minh Quân',
    amount: 1_950_000,
    method: PaymentMethod.ONLINE,
    status: PaymentStatus.PENDING,
    transactionReference: 'payos-link-800',
    checkoutUrl: 'https://pay.payos.vn/web/payos-link-800',
    paidAt: null,
    createdAt: '2026-12-08T05:00:00Z',
    expiresAt: null,
    cancelledAt: null,
    failureReason: null,
    ...overrides,
  };
}

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

const PENDING_SUB: SubscriptionResponseDto = {
  id: 301,
  membershipPackageId: 10,
  membershipPackageName: 'Gói Quý Pro',
  status: SubscriptionStatus.PENDING_PAYMENT,
  price: 1_950_000,
  startDate: '2026-12-08',
  endDate: '2027-03-07',
  remainingSessions: null,
};

function renderRealPaymentApp(
  initialEntry: string | { pathname: string; state?: unknown },
  client?: QueryClient,
) {
  const queryClient =
    client ?? new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route
              path={ROUTES.PAYMENT_SUBSCRIPTION_CHECKOUT}
              element={<PaymentCheckoutPage memberId={4} entry="subscription" />}
            />
            <Route
              path={ROUTES.PAYMENT_CHECKOUT}
              element={<PaymentCheckoutPage memberId={4} entry="payment" />}
            />
            <Route
              path={ROUTES.PAYMENT_RETURN}
              element={<PaymentResultPage memberId={4} source="return" />}
            />
            <Route
              path={ROUTES.PAYMENT_CANCEL}
              element={<PaymentResultPage memberId={4} source="cancel" />}
            />
            <Route path={ROUTES.PAYMENTS} element={<h1>Payments Home</h1>} />
            <Route path={ROUTES.MEMBERSHIPS} element={<h1>Memberships Home</h1>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

describe('payosCheckout pure helpers (security, gateway, idempotency, callback)', () => {
  it('chặn thu tại quầy với giao dịch PAID hoặc FAILED chưa được BE cho phép thay thế', () => {
    expect(
      evaluateOfflinePaymentEligibility([makeRecord({ status: PaymentStatus.PAID })]),
    ).toMatchObject({
      allowed: false,
      reason: 'ALREADY_PAID',
    });
    expect(
      evaluateOfflinePaymentEligibility([makeRecord({ status: PaymentStatus.FAILED })]),
    ).toMatchObject({
      allowed: false,
      reason: 'ONLINE_RETRY_BLOCKED',
    });
  });
  it('chỉ mở liên kết HTTPS của đúng cổng hoặc stub PayOS cục bộ trong dev/test', () => {
    expect(isSafeCheckoutUrl('https://pay.payos.vn/web/abc123')).toBe(true);
    expect(isSafeCheckoutUrl('http://127.0.0.1:18080/payos-checkout/1')).toBe(true);
    expect(isSafeCheckoutUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeCheckoutUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeCheckoutUrl('http://evil.example.com/pay')).toBe(false);
    expect(isSafeCheckoutUrl('https://user:pass@pay.payos.vn/web/1')).toBe(false);
    expect(isSafeCheckoutUrl('https://example.test/checkout')).toBe(false);
    expect(isSafeCheckoutUrl('https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html')).toBe(false);
    expect(isSafeCheckoutUrl('https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html', 'VNPAY')).toBe(
      true,
    );
    expect(isSafeCheckoutUrl('')).toBe(false);
    expect(isSafeCheckoutUrl(null)).toBe(false);
  });

  it('không mặc định ONLINE là PayOS; nhận diện VNPAY/PayOS/UNKNOWN chính xác', () => {
    const payos: Pick<MemberPaymentRecord, 'method' | 'checkoutUrl' | 'transactionReference'> = {
      method: PaymentMethod.ONLINE,
      checkoutUrl: 'https://pay.payos.vn/web/link-1',
      transactionReference: 'link-1',
    };
    const vnpay: Pick<MemberPaymentRecord, 'method' | 'checkoutUrl' | 'transactionReference'> = {
      method: PaymentMethod.ONLINE,
      checkoutUrl: 'https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html?vnp_TxnRef=VNP1',
      transactionReference: 'VNP1765200000000ABCDEF12',
    };
    const unknownOnline: Pick<
      MemberPaymentRecord,
      'method' | 'checkoutUrl' | 'transactionReference'
    > = {
      method: PaymentMethod.ONLINE,
      checkoutUrl: null,
      transactionReference: 'FT261208001',
    };

    expect(detectOnlineGateway(payos)).toBe('PAYOS');
    expect(getRealPaymentMethodLabel(payos)).toBe('PayOS');
    expect(detectOnlineGateway(vnpay)).toBe('VNPAY');
    expect(getRealPaymentMethodLabel(vnpay)).toBe('VNPAY');
    expect(detectOnlineGateway(unknownOnline)).toBe('UNKNOWN');
    expect(getRealPaymentMethodLabel(unknownOnline)).toBe('Trực tuyến (Online)');
    expect(detectOnlineGateway({ ...unknownOnline, provider: 'PAYOS' })).toBe('PAYOS');
    expect(detectOnlineGateway({ ...payos, provider: 'VNPAY' })).toBe('VNPAY');
    expect(
      detectOnlineGateway({ ...unknownOnline, checkoutUrl: 'https://example.test/?vnp_TxnRef=1' }),
    ).toBe('UNKNOWN');
  });

  it('sinh idempotencyKey xác định theo subscription & lượt, chỉ tăng lượt sau khi ONLINE thất bại', () => {
    expect(buildPayosIdempotencyKey(301, [])).toBe('payos-sub-301-attempt-1');
    expect(
      buildPayosIdempotencyKey(301, [
        { method: PaymentMethod.ONLINE, status: PaymentStatus.PENDING },
      ]),
    ).toBe('payos-sub-301-attempt-1');
    expect(
      buildPayosIdempotencyKey(301, [
        { method: PaymentMethod.ONLINE, status: PaymentStatus.FAILED },
      ]),
    ).toBe('payos-sub-301-attempt-2');
  });

  it('parse callback từ ?paymentId= hoặc ?orderCode=, từ chối tham số lặp/lệch và bỏ qua ?status=', () => {
    expect(resolveCallbackPaymentId(new URLSearchParams('orderCode=77&status=PAID&code=00'))).toBe(
      77,
    );
    expect(resolveCallbackPaymentId(new URLSearchParams('paymentId=77'))).toBe(77);
    expect(resolveCallbackPaymentId(new URLSearchParams('paymentId=77&orderCode=77'))).toBe(77);
    expect(resolveCallbackPaymentId(new URLSearchParams('paymentId=77&orderCode=88'))).toBeNull();
    expect(resolveCallbackPaymentId(new URLSearchParams('orderCode=77&orderCode=78'))).toBeNull();
    expect(resolveCallbackPaymentId(new URLSearchParams('orderCode=abc'))).toBeNull();
  });

  it('nhận diện giao dịch ONLINE FAILED chặn tạo lại PayOS và định dạng countdown chính xác', () => {
    const failedOlder = makeRecord({
      id: 701,
      status: PaymentStatus.FAILED,
      createdAt: '2026-12-08T04:00:00Z',
    });
    const failedNewer = makeRecord({
      id: 702,
      status: PaymentStatus.FAILED,
      createdAt: '2026-12-08T04:10:00Z',
    });
    const cashFailed = makeRecord({
      id: 703,
      method: PaymentMethod.CASH,
      status: PaymentStatus.FAILED,
      createdAt: '2026-12-08T04:20:00Z',
    });
    expect(findBlockingFailedOnlinePayment([cashFailed])).toBeNull();
    expect(findBlockingFailedOnlinePayment([failedOlder, failedNewer, cashFailed])?.id).toBe(702);
    expect(formatCountdownSeconds(65)).toBe('01:05');
    expect(formatCountdownSeconds(3665)).toBe('01:01:05');
    expect(formatCountdownSeconds(-5)).toBe('00:00');
  });
});

describe('Payment Phase 2 Real API Checkout & Callback UI', () => {
  afterEach(() => {
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('tạo PayOS checkout idempotent từ /payments/subscriptions/:id/checkout, khôi phục sau 502 bằng cùng key, hiện countdown thật khi có expiresAt và không có nút hủy', async () => {
    const user = userEvent.setup();
    const futureExpiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([]);
    const createSpy = vi
      .spyOn(paymentsApi, 'createPayosCheckout')
      .mockRejectedValueOnce(
        new ApiClientError(
          502,
          'PayOS checkout could not be confirmed; retry with the same idempotencyKey',
        ),
      )
      .mockResolvedValueOnce(
        makeRecord({
          id: 801,
          transactionReference: 'payos-link-801',
          checkoutUrl: 'https://pay.payos.vn/web/payos-link-801',
          expiresAt: futureExpiresAt,
        }),
      );

    renderRealPaymentApp({
      pathname: '/payments/subscriptions/301/checkout',
      state: { from: 'memberships', subscription: PENDING_SUB },
    });

    expect(await screen.findByRole('heading', { name: 'Gói Quý Pro' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Về gói thành viên/ })).toHaveAttribute(
      'href',
      ROUTES.MEMBERSHIPS,
    );
    // Trước khi BE trả expiresAt: không có countdown giả, không có nút hủy, không có công cụ mock
    expect(screen.queryByText(/Hết hạn sau/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Hủy thanh toán/ })).toBeNull();
    expect(screen.queryByText(/Công cụ mock/)).toBeNull();

    // Lần 1 gặp 502 → hiển thị lỗi và nút thử lại cùng idempotencyKey
    await user.click(screen.getByRole('button', { name: 'Tạo link thanh toán PayOS' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/cùng mã chống trùng lặp/);
    expect(createSpy).toHaveBeenNthCalledWith(1, {
      subscriptionId: 301,
      idempotencyKey: 'payos-sub-301-attempt-1',
    });

    // Lần 2 retry → gửi chính xác cùng idempotencyKey, nhận link PayOS an toàn + countdown thật từ BE
    await user.click(screen.getByRole('button', { name: 'Thử lại tạo link thanh toán PayOS' }));
    const payLink = await screen.findByRole('link', { name: /Mở trang thanh toán PayOS/ });
    expect(payLink).toHaveAttribute('href', 'https://pay.payos.vn/web/payos-link-801');
    expect(screen.getByText(/Hết hạn sau \d{2}:\d{2}/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hủy thanh toán/ })).toBeNull();
    expect(createSpy).toHaveBeenNthCalledWith(2, {
      subscriptionId: 301,
      idempotencyKey: 'payos-sub-301-attempt-1',
    });
  });

  it('không tạo liên kết khi giao dịch đổi sang cần đối soát sau lượt đọc đầu', async () => {
    const user = userEvent.setup();
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    vi.spyOn(paymentsApi, 'listMyRealPayments')
      .mockResolvedValueOnce([])
      .mockResolvedValue([makeRecord({ status: PaymentStatus.RECONCILIATION_REQUIRED })]);
    const create = vi.spyOn(paymentsApi, 'createPayosCheckout');

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    const start = await screen.findByRole('button', { name: 'Tạo link thanh toán PayOS' });
    await waitFor(() => expect(start).toBeEnabled());
    await user.click(start);
    expect(await screen.findByText(/Trạng thái thanh toán đã thay đổi/)).toBeVisible();
    expect(create).not.toHaveBeenCalled();
  });

  it('tái sử dụng ngay giao dịch PENDING đã tồn tại (F5 / nhiều tab) mà không gọi POST trùng', async () => {
    const existingPending = makeRecord({
      id: 802,
      transactionReference: 'payos-link-802',
      checkoutUrl: 'https://pay.payos.vn/web/payos-link-802',
      createdAt: '2026-12-08T05:05:00Z',
      expiresAt: new Date(Date.now() + 8 * 60 * 1000).toISOString(),
    });
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([existingPending]);
    const createSpy = vi.spyOn(paymentsApi, 'createPayosCheckout');

    // Mở thẳng URL không có location.state (giả lập F5 / tab mới)
    renderRealPaymentApp('/payments/subscriptions/301/checkout');

    const payLink = await screen.findByRole('link', { name: /Mở trang thanh toán PayOS/ });
    expect(payLink).toHaveAttribute('href', 'https://pay.payos.vn/web/payos-link-802');
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('ẩn link PayOS và chủ động refetch BE khi expiresAt đã qua mốc dự kiến (không tự giả EXPIRED)', async () => {
    const pastExpiresAt = new Date(Date.now() - 60 * 1000).toISOString();
    const expiredPending = makeRecord({
      id: 810,
      transactionReference: 'payos-link-810',
      checkoutUrl: 'https://pay.payos.vn/web/payos-link-810',
      expiresAt: pastExpiresAt,
    });
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    const listSpy = vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([expiredPending]);

    renderRealPaymentApp('/payments/subscriptions/301/checkout');

    expect(
      await screen.findByText(/Đã quá hạn dự kiến — đang đồng bộ hệ thống/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Mở trang thanh toán PayOS/ })).toBeNull();
    await waitFor(() => {
      expect(listSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('chặn tạo link PayOS mới sau khi giao dịch ONLINE trước đó đã FAILED (hủy/hết hạn) để tránh duplicate payment', async () => {
    const failedOnline = makeRecord({
      id: 811,
      status: PaymentStatus.FAILED,
      transactionReference: 'payos-link-811',
      checkoutUrl: 'https://pay.payos.vn/web/payos-link-811',
      cancelledAt: '2026-12-08T05:10:00Z',
      failureReason: 'Payment expired',
    });
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([failedOnline]);
    const createSpy = vi.spyOn(paymentsApi, 'createPayosCheckout');

    renderRealPaymentApp('/payments/subscriptions/301/checkout');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Tạm khóa tạo liên kết PayOS mới để tránh thanh toán trùng/);
    expect(alert).toHaveTextContent(/#811/);
    expect(alert).toHaveTextContent(/Payment expired/);
    expect(screen.queryByRole('button', { name: /Tạo link thanh toán PayOS/ })).toBeNull();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('tự đồng bộ lại nếu tab khác vừa tạo PENDING gây 409', async () => {
    const user = userEvent.setup();
    const createdByOtherTab = makeRecord({
      id: 803,
      transactionReference: 'payos-link-803',
      checkoutUrl: 'https://pay.payos.vn/web/payos-link-803',
      createdAt: '2026-12-08T05:10:00Z',
      expiresAt: new Date(Date.now() + 12 * 60 * 1000).toISOString(),
    });
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    vi.spyOn(paymentsApi, 'listMyRealPayments')
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValue([createdByOtherTab]);
    const create = vi
      .spyOn(paymentsApi, 'createPayosCheckout')
      .mockRejectedValueOnce(
        new ApiClientError(409, 'A pending payment already exists for this subscription'),
      );

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    await user.click(await screen.findByRole('button', { name: 'Tạo link thanh toán PayOS' }));

    const payLink = await screen.findByRole('link', { name: /Mở trang thanh toán PayOS/ });
    expect(payLink).toHaveAttribute('href', 'https://pay.payos.vn/web/payos-link-803');
    expect(create).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('chặn chuyển hướng nếu BE trả checkoutUrl không an toàn', async () => {
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([
      makeRecord({
        id: 804,
        transactionReference: 'bad-link',
        checkoutUrl: 'javascript:alert(1)',
        createdAt: '2026-12-08T05:12:00Z',
      }),
    ]);

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    expect(await screen.findByRole('alert')).toHaveTextContent(/không hợp lệ hoặc không an toàn/);
    expect(screen.queryByRole('link', { name: /Mở trang thanh toán PayOS/ })).toBeNull();
  });

  it('BR14: /payments/return?orderCode=805&status=PAID vẫn hiển thị chờ xác nhận nếu BE trả PENDING', async () => {
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(
      makeRecord({
        id: 805,
        transactionReference: 'payos-link-805',
        checkoutUrl: 'https://pay.payos.vn/web/payos-link-805',
        createdAt: '2026-12-08T05:15:00Z',
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      }),
    );
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);

    renderRealPaymentApp('/payments/return?orderCode=805&status=PAID&code=00&cancel=false');

    expect(
      await screen.findByRole('heading', { name: 'Đang chờ hệ thống xác nhận' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Thanh toán thành công' })).toBeNull();
    expect(screen.getByRole('link', { name: /Mở lại trang thanh toán PayOS/ })).toHaveAttribute(
      'href',
      'https://pay.payos.vn/web/payos-link-805',
    );
  });

  it('/payments/return?orderCode=806 xác nhận PAID từ BE, tải hóa đơn PDF thật và invalidate cache ["subscriptions"]', async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(
      makeRecord({
        id: 806,
        status: PaymentStatus.PAID,
        transactionReference: 'FT261208806',
        checkoutUrl: 'https://pay.payos.vn/web/payos-link-806',
        paidAt: '2026-12-08T05:20:00Z',
        createdAt: '2026-12-08T05:15:00Z',
      }),
    );
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([
      { ...PENDING_SUB, status: SubscriptionStatus.ACTIVE },
    ]);
    vi.spyOn(paymentsApi, 'getInvoiceByPaymentId').mockResolvedValue({
      id: 901,
      paymentId: 806,
      subscriptionId: 301,
      invoiceNumber: 'INV-000000000806',
      totalAmount: 1_950_000,
      issuedAt: '2026-12-08T05:20:02Z',
    });
    const downloadSpy = vi.spyOn(paymentsApi, 'downloadInvoicePdfByPayment').mockResolvedValueOnce({
      blob: new Blob(['%PDF-1.4 invoice 806'], { type: 'application/pdf' }),
      filename: 'INV-000000000806.pdf',
    });
    const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:invoice-806');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    renderRealPaymentApp('/payments/return?orderCode=806', queryClient);

    expect(
      await screen.findByRole('heading', { name: 'Thanh toán thành công' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('INV-000000000806')).toBeInTheDocument();
    expect(screen.getByText('Đang hoạt động')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Xem gói tập của tôi' })).toHaveAttribute(
      'href',
      ROUTES.MEMBERSHIPS,
    );
    const pdfButton = screen.getByRole('button', { name: 'Tải hóa đơn PDF' });
    expect(pdfButton).toBeEnabled();
    await user.click(pdfButton);
    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledExactlyOnceWith(
        806,
        'INV-000000000806.pdf',
        expect.any(AbortSignal),
      );
    });
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:invoice-806');
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: SUBSCRIPTION_QUERY_KEYS.all });
    });
  });

  it('/payments/cancel?orderCode=807 báo đúng trạng thái PENDING từ BE (không giả trạng thái Đã hủy và không bật nút hủy)', async () => {
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(
      makeRecord({
        id: 807,
        transactionReference: 'payos-link-807',
        checkoutUrl: 'https://pay.payos.vn/web/payos-link-807',
        createdAt: '2026-12-08T05:25:00Z',
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      }),
    );
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);

    renderRealPaymentApp('/payments/cancel?orderCode=807&cancel=true&status=CANCELLED');

    expect(
      await screen.findByRole('heading', { name: 'Bạn đã rời trang thanh toán' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/vẫn ở trạng thái Chờ thanh toán/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hủy thanh toán/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Kiểm tra lại trạng thái/ })).toBeInTheDocument();
  });

  it('bỏ qua callback PAID và khóa trả lại khi BE báo webhook trễ cần đối soát', async () => {
    const user = userEvent.setup();
    const expired = makeRecord({
      id: 808,
      provider: 'PAYOS',
      status: PaymentStatus.FAILED,
      cancelledAt: '2026-12-08T05:32:00Z',
      failureReason: 'Payment expired',
    });
    const getDetail = vi
      .spyOn(paymentsApi, 'getRealPaymentById')
      .mockResolvedValueOnce(expired)
      .mockResolvedValue({
        ...expired,
        status: PaymentStatus.RECONCILIATION_REQUIRED,
        failureReason: 'Late PayOS confirmation received; refund required',
      });
    const getInvoice = vi.spyOn(paymentsApi, 'getInvoiceByPaymentId');
    const createCheckout = vi.spyOn(paymentsApi, 'createPayosCheckout');
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);

    renderRealPaymentApp('/payments/return?orderCode=808&status=PAID');
    await screen.findByRole('heading', {
      name: 'Thanh toán chưa hoàn tất — Thất bại',
    });
    expect(screen.getByText('Payment expired')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Kiểm tra lại trạng thái/ }));
    expect(getDetail).toHaveBeenCalledTimes(2);
    expect(
      await screen.findByRole('heading', {
        name: 'Giao dịch đang chờ đối soát — không thanh toán lại',
      }),
    ).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Thử thanh toán lại' })).toBeNull();
    expect(getInvoice).not.toHaveBeenCalled();
    expect(createCheckout).not.toHaveBeenCalled();
  });

  it('ưu tiên trạng thái BE mới nhất khi nhấn Kiểm tra trạng thái sau khi payment vừa tạo chuyển sang FAILED (không giữ snapshot PENDING cũ)', async () => {
    const user = userEvent.setup();
    const pending820 = makeRecord({
      id: 820,
      transactionReference: 'payos-link-820',
      checkoutUrl: 'https://pay.payos.vn/web/payos-link-820',
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
    const failed820 = makeRecord({
      id: 820,
      status: PaymentStatus.FAILED,
      transactionReference: 'payos-link-820',
      checkoutUrl: 'https://pay.payos.vn/web/payos-link-820',
      cancelledAt: '2026-12-09T05:10:00Z',
      failureReason: 'Payment expired',
    });

    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    let serverPayments: MemberPaymentRecord[] = [];
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockImplementation(async () => serverPayments);
    vi.spyOn(paymentsApi, 'createPayosCheckout').mockImplementation(async () => {
      serverPayments = [pending820];
      return pending820;
    });

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    await user.click(await screen.findByRole('button', { name: 'Tạo link thanh toán PayOS' }));
    expect(
      await screen.findByRole('link', { name: /Mở trang thanh toán PayOS/ }),
    ).toBeInTheDocument();

    // BE chuyển #820 sang FAILED → người dùng nhấn Kiểm tra trạng thái
    serverPayments = [failed820];
    await user.click(screen.getByRole('button', { name: 'Kiểm tra trạng thái' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Tạm khóa tạo liên kết PayOS mới để tránh thanh toán trùng/);
    expect(alert).toHaveTextContent(/#820/);
    expect(alert).toHaveTextContent(/Payment expired/);
    expect(screen.queryByRole('link', { name: /Mở trang thanh toán PayOS/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Tạo link thanh toán PayOS/ })).toBeNull();
  });

  it('chuyển thẳng sang kết quả PAID khi payment vừa tạo được BE xác nhận PAID sau Kiểm tra trạng thái', async () => {
    const user = userEvent.setup();
    const pending821 = makeRecord({
      id: 821,
      transactionReference: 'payos-link-821',
      checkoutUrl: 'https://pay.payos.vn/web/payos-link-821',
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
    const paid821 = makeRecord({
      id: 821,
      status: PaymentStatus.PAID,
      transactionReference: 'FT-PAID-821',
      checkoutUrl: 'https://pay.payos.vn/web/payos-link-821',
      paidAt: '2026-12-09T05:12:00Z',
    });

    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    let serverPayments: MemberPaymentRecord[] = [];
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockImplementation(async () => serverPayments);
    vi.spyOn(paymentsApi, 'createPayosCheckout').mockImplementation(async () => {
      serverPayments = [pending821];
      return pending821;
    });
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(paid821);
    vi.spyOn(paymentsApi, 'getInvoiceByPaymentId').mockResolvedValue({
      id: 921,
      paymentId: 821,
      subscriptionId: 301,
      invoiceNumber: 'INV-000000000821',
      totalAmount: 1_950_000,
      issuedAt: '2026-12-09T05:12:02Z',
    });

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    await user.click(await screen.findByRole('button', { name: 'Tạo link thanh toán PayOS' }));
    expect(
      await screen.findByRole('link', { name: /Mở trang thanh toán PayOS/ }),
    ).toBeInTheDocument();

    // BE chuyển #821 sang PAID (ngay cả khi subscription vẫn trả PENDING_PAYMENT trong nhịp refetch đầu)
    serverPayments = [paid821];
    await user.click(screen.getByRole('button', { name: 'Kiểm tra trạng thái' }));

    expect(
      await screen.findByRole('heading', { name: 'Thanh toán thành công' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('INV-000000000821')).toBeInTheDocument();
  });

  it('khóa mở link và khóa recover PayOS đối với giao dịch ONLINE PENDING lịch sử chưa xác định được provider (UNKNOWN)', async () => {
    const unknownHistorical = makeRecord({
      id: 822,
      transactionReference: null,
      checkoutUrl: null,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([unknownHistorical]);
    const createSpy = vi.spyOn(paymentsApi, 'createPayosCheckout');

    renderRealPaymentApp('/payments/subscriptions/301/checkout');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Chưa xác định được cổng thanh toán cho giao dịch #822/);
    expect(screen.queryByRole('link', { name: /Mở trang thanh toán PayOS/ })).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Tạo link thanh toán PayOS|Thử lại tạo link/ }),
    ).toBeNull();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('giữ nguyên recovery 502 cho giao dịch PENDING checkoutUrl=null vừa do chính PayOS checkout tạo ra', async () => {
    const user = userEvent.setup();
    const partial502Payment = makeRecord({
      id: 824,
      transactionReference: null,
      checkoutUrl: null,
      expiresAt: new Date(Date.now() + 12 * 60 * 1000).toISOString(),
    });
    const recoveredPayos = makeRecord({
      id: 824,
      transactionReference: 'payos-link-824',
      checkoutUrl: 'https://pay.payos.vn/web/payos-link-824',
      expiresAt: new Date(Date.now() + 12 * 60 * 1000).toISOString(),
    });

    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    let serverPayments: MemberPaymentRecord[] = [];
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockImplementation(async () => serverPayments);
    const createSpy = vi
      .spyOn(paymentsApi, 'createPayosCheckout')
      .mockImplementationOnce(async () => {
        serverPayments = [partial502Payment];
        throw new ApiClientError(
          502,
          'PayOS checkout could not be confirmed; retry with the same idempotencyKey',
        );
      })
      .mockImplementationOnce(async () => {
        serverPayments = [recoveredPayos];
        return recoveredPayos;
      });

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    await user.click(await screen.findByRole('button', { name: 'Tạo link thanh toán PayOS' }));

    // BE đã lưu #824 (checkoutUrl=null, transactionReference=null) sau 502 nhưng vì do chính PayOS flow tạo nên vẫn cho retry cùng key
    expect(await screen.findByRole('alert')).toHaveTextContent(/cùng mã chống trùng lặp/);
    const retryBtn = screen.getByRole('button', { name: 'Thử lại tạo link thanh toán PayOS' });
    await user.click(retryBtn);

    const payLink = await screen.findByRole('link', { name: /Mở trang thanh toán PayOS/ });
    expect(payLink).toHaveAttribute('href', 'https://pay.payos.vn/web/payos-link-824');
    expect(createSpy).toHaveBeenNthCalledWith(1, {
      subscriptionId: 301,
      idempotencyKey: 'payos-sub-301-attempt-1',
    });
    expect(createSpy).toHaveBeenNthCalledWith(2, {
      subscriptionId: 301,
      idempotencyKey: 'payos-sub-301-attempt-1',
    });
  });

  it('khôi phục giao dịch PayOS do BE xác nhận trong tab chưa có recovery marker', async () => {
    const user = userEvent.setup();
    const pending = makeRecord({
      id: 825,
      provider: 'PAYOS',
      checkoutUrl: null,
      transactionReference: null,
    });
    const recovered = makeRecord({ id: 825, provider: 'PAYOS' });
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    let payments = [pending];
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockImplementation(async () => payments);
    const createSpy = vi.spyOn(paymentsApi, 'createPayosCheckout').mockImplementation(async () => {
      payments = [recovered];
      return recovered;
    });

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    await user.click(
      await screen.findByRole('button', { name: 'Thử lại tạo link thanh toán PayOS' }),
    );

    expect(createSpy).toHaveBeenCalledExactlyOnceWith({
      subscriptionId: 301,
      idempotencyKey: 'payos-sub-301-attempt-1',
    });
    expect(
      await screen.findByRole('link', { name: 'Mở trang thanh toán PayOS' }),
    ).toBeInTheDocument();
  });

  it('khi 409 trả về giao dịch PENDING thuộc provider UNKNOWN từ tab khác, không tự nhận là PayOS', async () => {
    const user = userEvent.setup();
    const otherProviderPending = makeRecord({
      id: 825,
      transactionReference: 'OTHER-GW-825',
      checkoutUrl: null,
      expiresAt: new Date(Date.now() + 12 * 60 * 1000).toISOString(),
    });
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    vi.spyOn(paymentsApi, 'listMyRealPayments')
      .mockResolvedValueOnce([])
      .mockResolvedValue([otherProviderPending]);
    vi.spyOn(paymentsApi, 'createPayosCheckout').mockRejectedValueOnce(
      new ApiClientError(409, 'A pending payment already exists for this subscription'),
    );

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    await user.click(await screen.findByRole('button', { name: 'Tạo link thanh toán PayOS' }));

    expect(
      await screen.findByText(/Chưa xác định được cổng thanh toán cho giao dịch #825/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Mở trang thanh toán PayOS/ })).toBeNull();
  });

  it('khi gặp 503 (PayOS chưa cấu hình) phải xóa recovery marker và không nhận nhầm giao dịch UNKNOWN là 502 recovery', async () => {
    const user = userEvent.setup();
    const unknownPartial = makeRecord({
      id: 827,
      transactionReference: null,
      checkoutUrl: null,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    vi.spyOn(paymentsApi, 'listMyRealPayments')
      .mockResolvedValueOnce([])
      .mockResolvedValue([unknownPartial]);
    vi.spyOn(paymentsApi, 'createPayosCheckout').mockRejectedValueOnce(
      new ApiClientError(503, 'PayOS is not fully configured'),
    );

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    await user.click(await screen.findByRole('button', { name: 'Tạo link thanh toán PayOS' }));

    expect(
      await screen.findByText(/Chưa xác định được cổng thanh toán cho giao dịch #827/),
    ).toBeInTheDocument();
    expect(window.sessionStorage.getItem('scms-payos-recovery:4:301')).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Tạo link thanh toán PayOS|Thử lại tạo link/ }),
    ).toBeNull();
  });

  it('PaymentResultPage không cho mở lại PayOS khi giao dịch PENDING có provider UNKNOWN', async () => {
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(
      makeRecord({
        id: 826,
        transactionReference: 'OTHER-GW-826',
        checkoutUrl: 'https://other-gateway.example/pay/826',
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      }),
    );
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);

    renderRealPaymentApp('/payments/return?orderCode=826');

    expect(
      await screen.findByRole('heading', { name: 'Đang chờ hệ thống xác nhận' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      /Chưa xác định được cổng thanh toán cho giao dịch #826/,
    );
    expect(
      screen.queryByRole('link', {
        name: /Mở lại trang thanh toán PayOS|Quay lại phiên thanh toán/,
      }),
    ).toBeNull();
  });

  it('xử lý HTTP 202 Accepted khi BE trả PENDING nhưng checkoutUrl=null và hiển thị PaymentFlowStepper', async () => {
    const user = userEvent.setup();
    const acceptedPending = makeRecord({
      id: 830,
      provider: 'PAYOS',
      status: PaymentStatus.PENDING,
      checkoutUrl: null,
      transactionReference: null,
      canRetryOnline: true,
      canPayOffline: false,
    });
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([]);
    vi.spyOn(paymentsApi, 'createPayosCheckout').mockResolvedValueOnce(acceptedPending);

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    expect(
      await screen.findByRole('navigation', { name: 'Tiến trình thanh toán gói tập' }),
    ).toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Tạo link thanh toán PayOS' }));
    expect(
      await screen.findByText(/chưa nhận được liên kết từ cổng \(202 Accepted\)/),
    ).toBeInTheDocument();
    expect(screen.getByText(/không thanh toán lại hoặc nộp tiền tại quầy/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Mở trang thanh toán PayOS/ })).toBeNull();
  });

  it('hiển thị hướng dẫn đối soát cho Member và khóa tạo link mới khi giao dịch ở RECONCILIATION_REQUIRED', async () => {
    const reconRecord = makeRecord({
      id: 831,
      provider: 'PAYOS',
      status: PaymentStatus.RECONCILIATION_REQUIRED,
      checkoutUrl: null,
      failureReason: 'Late PayOS confirmation received after cancellation',
      canRetryOnline: false,
      canPayOffline: false,
    });
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([reconRecord]);

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    expect(
      await screen.findByText(/Giao dịch đang chờ đối soát — không thanh toán lại/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Vui lòng không chuyển khoản lại hoặc nộp tiền tại quầy/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo link thanh toán PayOS/ })).toBeNull();
  });

  it('PaymentResultPage hiển thị trạng thái RECONCILIATION_REQUIRED cùng PaymentFlowStepper và chặn retry', async () => {
    const reconRecord = makeRecord({
      id: 832,
      provider: 'PAYOS',
      status: PaymentStatus.RECONCILIATION_REQUIRED,
      checkoutUrl: null,
      failureReason: 'Already paid on PayOS during cancellation',
      canRetryOnline: false,
      canPayOffline: false,
    });
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(reconRecord);
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);

    renderRealPaymentApp('/payments/return?orderCode=832');
    expect(
      await screen.findByRole('heading', {
        name: 'Giao dịch đang chờ đối soát — không thanh toán lại',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Tiến trình thanh toán gói tập' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Vui lòng không chuyển khoản lại hoặc nộp tiền tại quầy/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Tạo link thanh toán PayOS mới/ })).toBeNull();
  });

  it('hủy phiên PayOS trả FAILED với canRetryOnline=true thì mở nút tạo link mới với attempt-2', async () => {
    const user = userEvent.setup();
    const initialPending = makeRecord({
      id: 833,
      provider: 'PAYOS',
      status: PaymentStatus.PENDING,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      canRetryOnline: true,
      canPayOffline: false,
    });
    const cancelledFailed = makeRecord({
      id: 833,
      provider: 'PAYOS',
      status: PaymentStatus.FAILED,
      checkoutUrl: null,
      cancelledAt: new Date().toISOString(),
      failureReason: 'Cancelled on PayOS',
      canRetryOnline: true,
      canPayOffline: true,
    });
    const retryPayment = makeRecord({
      id: 834,
      provider: 'PAYOS',
      status: PaymentStatus.PENDING,
      checkoutUrl: 'https://pay.payos.vn/web/payos-link-834',
      transactionReference: 'PAYOS-LINK-834',
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      canRetryOnline: true,
      canPayOffline: false,
    });

    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    let serverPayments: MemberPaymentRecord[] = [initialPending];
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockImplementation(async () => serverPayments);
    const cancelSpy = vi.spyOn(paymentsApi, 'cancelRealPayment').mockImplementation(async () => {
      serverPayments = [cancelledFailed];
      return cancelledFailed;
    });
    const createSpy = vi.spyOn(paymentsApi, 'createPayosCheckout').mockImplementation(async () => {
      serverPayments = [retryPayment, cancelledFailed];
      return retryPayment;
    });

    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function () {
      this.removeAttribute('open');
    };

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    await user.click(await screen.findByRole('button', { name: 'Hủy phiên PayOS' }));
    await user.click(await screen.findByRole('button', { name: 'Xác nhận hủy' }));

    expect(cancelSpy).toHaveBeenCalledWith(833, { reason: undefined });
    const retryBtn = await screen.findByRole('button', { name: 'Tạo link thanh toán PayOS mới' });
    await user.click(retryBtn);

    expect(createSpy).toHaveBeenCalledWith({
      subscriptionId: 301,
      idempotencyKey: 'payos-sub-301-attempt-2',
    });
    expect(await screen.findByRole('link', { name: /Mở trang thanh toán PayOS/ })).toHaveAttribute(
      'href',
      'https://pay.payos.vn/web/payos-link-834',
    );
  });

  it('PaymentResultPage hiển thị nút Tạo link thanh toán PayOS mới khi FAILED có canRetryOnline=true', async () => {
    const failedRetryable = makeRecord({
      id: 835,
      provider: 'PAYOS',
      status: PaymentStatus.FAILED,
      checkoutUrl: null,
      failureReason: 'Expired on PayOS',
      canRetryOnline: true,
      canPayOffline: true,
    });
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(failedRetryable);
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);

    renderRealPaymentApp('/payments/cancel?orderCode=835');
    expect(
      await screen.findByRole('heading', { name: 'Thanh toán chưa hoàn tất — Thất bại' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tạo link thanh toán PayOS mới' })).toHaveAttribute(
      'href',
      '/payments/subscriptions/301/checkout',
    );
  });
});
