import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentMethod, PaymentStatus, SubscriptionStatus } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { paymentsApi } from '@/features/payments/api/paymentsApi';
import { SUBSCRIPTION_QUERY_KEYS } from '@/features/payments/hooks/usePayments';
import { PaymentCheckoutPage } from '@/features/payments/pages/PaymentCheckoutPage';
import { PaymentResultPage } from '@/features/payments/pages/PaymentResultPage';
import { hasStatusConflict, resolveCheckoutView } from '@/features/payments/checkoutState';
import {
  buildSePayIdempotencyKey,
  detectOnlineGateway,
  evaluateOfflinePaymentEligibility,
  findBlockingFailedOnlinePayment,
  formatCountdownSeconds,
  getRealPaymentMethodLabel,
  isSafeCheckoutUrl,
  isSubscriptionCancelledPayment,
  parseSePayCheckoutUrl,
  resolveCallbackPaymentId,
  resolveSePayTransfer,
} from '@/features/payments/sepayCheckout';
import type { MemberPaymentRecord, SubscriptionResponseDto } from '@/features/payments/types';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

/** URL QR đúng định dạng BE (`SePayGateway.buildCheckoutQrUrl`). */
function qrUrl(id: number, amount = 1_950_000, extra = ''): string {
  return `https://qr.sepay.vn/img?acc=0123456789&bank=MBBank&amount=${amount}&des=DH${id}&template=compact${extra}`;
}

function makeRecord(overrides: Partial<MemberPaymentRecord> = {}): MemberPaymentRecord {
  const id = overrides.id ?? 800;
  return {
    id,
    subscriptionId: 301,
    memberId: 4,
    memberName: 'Nguyễn Minh Quân',
    amount: 1_950_000,
    method: PaymentMethod.ONLINE,
    status: PaymentStatus.PENDING,
    provider: 'SEPAY',
    transactionReference: `DH${id}`,
    checkoutUrl: qrUrl(id),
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

const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60 * 1000).toISOString();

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

/** Giả lập "BE": danh sách giao dịch thay đổi được giữa các lần đọc, mọi API đọc đều lấy từ đây. */
function useFakeBackend(initial: MemberPaymentRecord[] = []) {
  const backend = { payments: initial };
  vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
  vi.spyOn(paymentsApi, 'listMyRealPayments').mockImplementation(async () => backend.payments);
  vi.spyOn(paymentsApi, 'getRealPaymentById').mockImplementation(async (id: number) => {
    const found = backend.payments.find((p) => p.id === id);
    if (!found) throw new ApiClientError(404, 'Payment not found with identifier: ' + id);
    return found;
  });
  return backend;
}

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

beforeAll(() => {
  // jsdom chưa có <dialog>.showModal/close.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});

describe('sepayCheckout — hàm thuần (an toàn URL, nhận diện cổng, idempotency, callback)', () => {
  it('chặn thu tại quầy với giao dịch PAID hoặc FAILED chưa được BE cho phép thay thế', () => {
    expect(
      evaluateOfflinePaymentEligibility([makeRecord({ status: PaymentStatus.PAID })]),
    ).toMatchObject({ allowed: false, reason: 'ALREADY_PAID' });
    expect(
      evaluateOfflinePaymentEligibility([
        makeRecord({ status: PaymentStatus.FAILED, canPayOffline: false }),
      ]),
    ).toMatchObject({ allowed: false, reason: 'ONLINE_RETRY_BLOCKED' });
    expect(
      evaluateOfflinePaymentEligibility([
        makeRecord({ status: PaymentStatus.FAILED, canPayOffline: true }),
      ]),
    ).toEqual({ allowed: true });
  });

  it('chỉ chấp nhận QR HTTPS của qr.sepay.vn (hoặc stub http localhost trong dev/test)', () => {
    expect(isSafeCheckoutUrl(qrUrl(1))).toBe(true);
    expect(
      isSafeCheckoutUrl('http://127.0.0.1:18080/img?acc=0123456789&bank=MB&amount=1000&des=DH1'),
    ).toBe(true);
    expect(isSafeCheckoutUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeCheckoutUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(
      isSafeCheckoutUrl('http://evil.example.com/img?acc=0123456789&bank=MB&amount=1000&des=DH1'),
    ).toBe(false);
    expect(
      isSafeCheckoutUrl(
        'https://user:pass@qr.sepay.vn/img?acc=0123456789&bank=MB&amount=1000&des=DH1',
      ),
    ).toBe(false);
    expect(
      isSafeCheckoutUrl(
        'https://qr.sepay.vn.evil.test/img?acc=0123456789&bank=MB&amount=1000&des=DH1',
      ),
    ).toBe(false);
    expect(
      isSafeCheckoutUrl('https://qr.sepay.vn:8443/img?acc=0123456789&bank=MB&amount=1000&des=DH1'),
    ).toBe(false);
    expect(
      isSafeCheckoutUrl('https://qr.sepay.vn/other?acc=0123456789&bank=MB&amount=1000&des=DH1'),
    ).toBe(false);
    expect(isSafeCheckoutUrl('https://pay.payos.vn/web/abc123')).toBe(false);
    expect(
      isSafeCheckoutUrl('https://qr.sepay.vn/img?acc=0123456789&bank=MB&amount=0&des=DH1'),
    ).toBe(false);
    expect(isSafeCheckoutUrl('https://qr.sepay.vn/img?acc=0123456789&bank=MB&amount=1000')).toBe(
      false,
    );
    expect(isSafeCheckoutUrl(qrUrl(1, 1000, '&des=DH2'))).toBe(false);
    expect(isSafeCheckoutUrl('')).toBe(false);
    expect(isSafeCheckoutUrl(null)).toBe(false);
  });

  it('tách ngân hàng, số tài khoản, số tiền, nội dung từ checkoutUrl và đối chiếu với bản ghi', () => {
    expect(parseSePayCheckoutUrl(qrUrl(55, 1_200_000))).toMatchObject({
      bankCode: 'MBBank',
      accountNumber: '0123456789',
      amount: 1_200_000,
      transferContent: 'DH55',
    });
    const record = makeRecord({ id: 55, amount: 1_200_000, checkoutUrl: qrUrl(55, 1_200_000) });
    expect(resolveSePayTransfer(record)).not.toBeNull();
    // Số tiền, mã nội dung hoặc mã tham chiếu lệch → không hiển thị QR.
    expect(resolveSePayTransfer({ ...record, amount: 1_199_000 })).toBeNull();
    expect(resolveSePayTransfer({ ...record, id: 56 })).toBeNull();
    expect(resolveSePayTransfer({ ...record, transactionReference: 'DH99' })).toBeNull();
    // Phiên PENDING luôn có transactionReference = nội dung chuyển khoản; thiếu là dữ liệu không đáng tin.
    expect(resolveSePayTransfer({ ...record, transactionReference: null })).toBeNull();
  });

  it('[P3] chặn nội dung DH12 cho giao dịch #2 dù thiếu hay trùng transactionReference (không dùng endsWith)', () => {
    const base = makeRecord({ id: 2, checkoutUrl: qrUrl(12), transactionReference: null });
    expect(resolveSePayTransfer(base)).toBeNull();
    expect(resolveSePayTransfer({ ...base, transactionReference: 'DH12' })).toBeNull();
    expect(
      resolveSePayTransfer({ ...base, checkoutUrl: qrUrl(2), transactionReference: 'DH2' }),
    ).not.toBeNull();
    // Mã tham chiếu phải khớp tuyệt đối, kể cả chữ hoa/thường.
    expect(
      resolveSePayTransfer({ ...base, checkoutUrl: qrUrl(2), transactionReference: 'dh2' }),
    ).toBeNull();
  });

  it('[P3] không truyền tiếp tham số lạ/lặp; URL ảnh QR được dựng lại từ giá trị đã kiểm tra', () => {
    expect(parseSePayCheckoutUrl(qrUrl(7, 1_000, '&evil=1'))).toBeNull();
    expect(parseSePayCheckoutUrl(qrUrl(7, 1_000, '&template=compact'))).toBeNull();
    expect(parseSePayCheckoutUrl(qrUrl(7).replace('template=compact', 'template=a b!'))).toBeNull();
    const parsed = parseSePayCheckoutUrl(qrUrl(7));
    expect(parsed?.qrImageUrl).toBe(qrUrl(7));
    const withoutTemplate = parseSePayCheckoutUrl(
      'https://qr.sepay.vn/img?acc=0123456789&bank=MBBank&amount=1000&des=DH7',
    );
    expect(withoutTemplate?.qrImageUrl).toBe(
      'https://qr.sepay.vn/img?acc=0123456789&bank=MBBank&amount=1000&des=DH7',
    );
  });

  it('nhận diện SEPAY / PayOS cũ / VNPAY cũ / UNKNOWN, không mặc định ONLINE là SePay', () => {
    const base = { method: PaymentMethod.ONLINE, provider: null } as const;
    const sepay = { ...base, checkoutUrl: qrUrl(1), transactionReference: 'DH1' };
    const payos = {
      ...base,
      checkoutUrl: 'https://pay.payos.vn/web/link-1',
      transactionReference: 'link-1',
    };
    const vnpay = {
      ...base,
      checkoutUrl: 'https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html?vnp_TxnRef=VNP1',
      transactionReference: 'VNP1765200000000ABCDEF12',
    };
    const unknown = { ...base, checkoutUrl: null, transactionReference: 'FT261208001' };

    expect(detectOnlineGateway(sepay)).toBe('SEPAY');
    expect(getRealPaymentMethodLabel(sepay)).toBe('VietQR (SePay)');
    expect(detectOnlineGateway(payos)).toBe('LEGACY_PAYOS');
    expect(getRealPaymentMethodLabel(payos)).toBe('PayOS (cũ)');
    expect(detectOnlineGateway(vnpay)).toBe('LEGACY_VNPAY');
    expect(getRealPaymentMethodLabel(vnpay)).toBe('VNPAY (cũ)');
    expect(detectOnlineGateway(unknown)).toBe('UNKNOWN');
    expect(getRealPaymentMethodLabel(unknown)).toBe('Trực tuyến (Online)');
    expect(detectOnlineGateway({ ...unknown, provider: 'SEPAY' })).toBe('SEPAY');
    expect(detectOnlineGateway({ ...unknown, method: PaymentMethod.CASH })).toBeNull();
    expect(getRealPaymentMethodLabel({ ...unknown, method: PaymentMethod.CASH })).toBe('Tiền mặt');
  });

  it('sinh idempotencyKey xác định theo subscription & lượt, chỉ tăng lượt sau khi ONLINE thất bại', () => {
    expect(buildSePayIdempotencyKey(301, [])).toBe('sepay-sub-301-attempt-1');
    expect(
      buildSePayIdempotencyKey(301, [
        { method: PaymentMethod.ONLINE, status: PaymentStatus.PENDING },
      ]),
    ).toBe('sepay-sub-301-attempt-1');
    expect(
      buildSePayIdempotencyKey(301, [
        { method: PaymentMethod.ONLINE, status: PaymentStatus.FAILED },
      ]),
    ).toBe('sepay-sub-301-attempt-2');
    expect(
      buildSePayIdempotencyKey(301, [{ method: PaymentMethod.CASH, status: PaymentStatus.FAILED }]),
    ).toBe('sepay-sub-301-attempt-1');
  });

  it('parse callback từ ?paymentId= hoặc ?orderCode= (liên kết PayOS cũ), từ chối tham số lặp/lệch và bỏ qua ?status=', () => {
    expect(resolveCallbackPaymentId(new URLSearchParams('orderCode=77&status=PAID&code=00'))).toBe(
      77,
    );
    expect(resolveCallbackPaymentId(new URLSearchParams('paymentId=77'))).toBe(77);
    expect(resolveCallbackPaymentId(new URLSearchParams('paymentId=77&orderCode=77'))).toBe(77);
    expect(resolveCallbackPaymentId(new URLSearchParams('paymentId=77&orderCode=88'))).toBeNull();
    expect(resolveCallbackPaymentId(new URLSearchParams('orderCode=77&orderCode=78'))).toBeNull();
    expect(resolveCallbackPaymentId(new URLSearchParams('orderCode=abc'))).toBeNull();
  });

  it('nhận diện giao dịch bị đóng vì cả gói bị hủy (failureReason "Subscription cancelled") và không cho thử lại dù BE vẫn để canRetryOnline', () => {
    const cancelledBySubscription = makeRecord({
      id: 711,
      status: PaymentStatus.FAILED,
      cancelledAt: '2026-12-08T05:05:00Z',
      failureReason: 'Subscription cancelled',
      canRetryOnline: true,
    });
    expect(isSubscriptionCancelledPayment(cancelledBySubscription)).toBe(true);
    expect(
      isSubscriptionCancelledPayment({ ...cancelledBySubscription, failureReason: 'Cancelled' }),
    ).toBe(false);
    expect(
      isSubscriptionCancelledPayment({
        ...cancelledBySubscription,
        status: PaymentStatus.RECONCILIATION_REQUIRED,
      }),
    ).toBe(false);

    const view = resolveCheckoutView([cancelledBySubscription], null, { historyVerified: true });
    expect(view.kind).toBe('failed');
    expect(view.kind === 'failed' && view.retryable).toBe(false);
  });

  it('chỉ coi giao dịch ONLINE FAILED là chặn khi BE không cho thử lại; định dạng countdown chính xác', () => {
    const failedOlder = makeRecord({
      id: 701,
      status: PaymentStatus.FAILED,
      canRetryOnline: false,
      createdAt: '2026-12-08T04:00:00Z',
    });
    const failedNewer = makeRecord({
      id: 702,
      status: PaymentStatus.FAILED,
      canRetryOnline: false,
      createdAt: '2026-12-08T04:10:00Z',
    });
    const failedRetryable = makeRecord({
      id: 704,
      status: PaymentStatus.FAILED,
      canRetryOnline: true,
      createdAt: '2026-12-08T04:30:00Z',
    });
    const cashFailed = makeRecord({
      id: 703,
      method: PaymentMethod.CASH,
      status: PaymentStatus.FAILED,
      canRetryOnline: false,
      createdAt: '2026-12-08T04:20:00Z',
    });
    expect(findBlockingFailedOnlinePayment([cashFailed])).toBeNull();
    expect(findBlockingFailedOnlinePayment([failedRetryable])).toBeNull();
    expect(findBlockingFailedOnlinePayment([failedOlder, failedNewer, cashFailed])?.id).toBe(702);
    expect(formatCountdownSeconds(65)).toBe('01:05');
    expect(formatCountdownSeconds(3665)).toBe('01:01:05');
    expect(formatCountdownSeconds(-5)).toBe('00:00');
  });
});

describe('Checkout VietQR (SePay) — chế độ API thật', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('tạo QR idempotent, giữ nguyên key khi mất mạng, hiện QR + thông tin chuyển khoản + countdown thật', async () => {
    const user = userEvent.setup();
    const backend = useFakeBackend([]);
    const created = makeRecord({ id: 801, expiresAt: inMinutes(10) });
    const createSpy = vi
      .spyOn(paymentsApi, 'createSePayCheckout')
      .mockRejectedValueOnce(new ApiClientError(0, 'Network Error'))
      .mockImplementationOnce(async () => {
        backend.payments = [created];
        return created;
      });

    renderRealPaymentApp({
      pathname: '/payments/subscriptions/301/checkout',
      state: { from: 'memberships', subscription: PENDING_SUB },
    });

    expect(await screen.findByRole('heading', { name: 'Gói Quý Pro' })).toBeInTheDocument();
    // Trước khi có phiên: không có countdown giả, không có QR, không có nút hủy, không có công cụ mock.
    expect(screen.queryByText(/Hết hạn sau/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Hủy phiên thanh toán/ })).toBeNull();
    expect(screen.queryByText(/Công cụ mock/)).toBeNull();

    const start = await screen.findByRole('button', { name: 'Tạo mã QR thanh toán' });
    await waitFor(() => expect(start).toBeEnabled());
    await user.click(start);
    expect(await screen.findByRole('alert')).toHaveTextContent(/Mất kết nối tới máy chủ/);
    expect(createSpy).toHaveBeenNthCalledWith(1, {
      subscriptionId: 301,
      idempotencyKey: 'sepay-sub-301-attempt-1',
    });

    await user.click(screen.getByRole('button', { name: 'Thử lại lấy mã QR' }));
    expect(await screen.findByRole('img', { name: /Mã VietQR thanh toán/ })).toHaveAttribute(
      'src',
      qrUrl(801),
    );
    expect(createSpy).toHaveBeenNthCalledWith(2, {
      subscriptionId: 301,
      idempotencyKey: 'sepay-sub-301-attempt-1',
    });
    expect(createSpy).toHaveBeenCalledTimes(2);
    expect(screen.getByText('MBBank')).toBeInTheDocument();
    expect(screen.getByText('0123456789')).toBeInTheDocument();
    expect(screen.getAllByText('DH801').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/1\.950\.000/).length).toBeGreaterThan(0);
    for (const name of [
      'Sao chép tên ngân hàng',
      'Sao chép số tài khoản',
      'Sao chép số tiền',
      'Sao chép nội dung chuyển khoản',
    ]) {
      expect(screen.getByRole('button', { name })).toBeEnabled();
    }
    expect(screen.getByText(/Hết hạn sau \d{2}:\d{2}/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hủy phiên thanh toán' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo mã QR/ })).toBeNull();
  });

  it('không tạo phiên khi giao dịch đổi sang cần đối soát sau lượt đọc đầu', async () => {
    const user = userEvent.setup();
    const backend = useFakeBackend([]);
    const list = vi.mocked(paymentsApi.listMyRealPayments);
    list.mockImplementationOnce(async () => []).mockImplementation(async () => backend.payments);
    backend.payments = [makeRecord({ status: PaymentStatus.RECONCILIATION_REQUIRED })];
    const create = vi.spyOn(paymentsApi, 'createSePayCheckout');

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    const start = await screen.findByRole('button', { name: 'Tạo mã QR thanh toán' });
    await waitFor(() => expect(start).toBeEnabled());
    await user.click(start);
    expect(await screen.findByText(/Trạng thái thanh toán đã thay đổi/)).toBeVisible();
    expect(create).not.toHaveBeenCalled();
  });

  it('tái sử dụng ngay giao dịch PENDING đã tồn tại (F5 / nhiều tab) mà không gọi POST trùng', async () => {
    useFakeBackend([makeRecord({ id: 802, expiresAt: inMinutes(8) })]);
    const createSpy = vi.spyOn(paymentsApi, 'createSePayCheckout');

    // Mở thẳng URL không có location.state (giả lập F5 / tab mới)
    renderRealPaymentApp('/payments/subscriptions/301/checkout');

    expect(await screen.findByRole('img', { name: /Mã VietQR thanh toán/ })).toHaveAttribute(
      'src',
      qrUrl(802),
    );
    expect(screen.getAllByText('DH802').length).toBeGreaterThan(0);
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('mở theo /payments/checkout/:paymentId cũng hiện đúng QR của giao dịch đó', async () => {
    useFakeBackend([makeRecord({ id: 803, expiresAt: inMinutes(8) })]);

    renderRealPaymentApp('/payments/checkout/803');

    expect(await screen.findByRole('img', { name: /Mã VietQR thanh toán/ })).toHaveAttribute(
      'src',
      qrUrl(803),
    );
  });

  it('khi chạm expiresAt: khóa sao chép, cảnh báo, đọc lại BE và không tự giả trạng thái hết hạn', async () => {
    const backend = useFakeBackend([makeRecord({ id: 810, expiresAt: inMinutes(-1) })]);

    renderRealPaymentApp('/payments/subscriptions/301/checkout');

    expect(
      await screen.findByText(/Đã quá hạn dự kiến — đang đồng bộ hệ thống/),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/Phiên #810 đã quá hạn — mã QR đã được ẩn/);
    // [P2] Hết hạn thì ẩn hẳn QR, nút sao chép và lời mời quét; chỉ còn cảnh báo không chuyển tiền.
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Sao chép/ })).toBeNull();
    expect(screen.queryByText(/Mở app ngân hàng/)).toBeNull();
    expect(screen.queryByText(/Quét mã VietQR/)).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(/Đừng quét hay chuyển khoản vào mã này/);
    await waitFor(() => {
      expect(vi.mocked(paymentsApi.listMyRealPayments).mock.calls.length).toBeGreaterThanOrEqual(2);
    });
    // BE vẫn trả PENDING → FE vẫn hiển thị PENDING, không tự đổi sang "Hết hạn".
    expect(backend.payments[0]?.status).toBe(PaymentStatus.PENDING);
    expect(screen.queryByText('Hết hạn')).toBeNull();
  });

  it('BE đã đóng phiên vì hết hạn → hiện "đã hết hạn" và cho tạo QR mới với attempt-2', async () => {
    const user = userEvent.setup();
    const expired = makeRecord({
      id: 811,
      status: PaymentStatus.FAILED,
      failureReason: 'Payment expired',
      canRetryOnline: true,
      canPayOffline: true,
    });
    const backend = useFakeBackend([expired]);
    const replacement = makeRecord({
      id: 812,
      createdAt: '2026-12-08T05:30:00Z',
      expiresAt: inMinutes(15),
    });
    const createSpy = vi.spyOn(paymentsApi, 'createSePayCheckout').mockImplementation(async () => {
      backend.payments = [replacement, expired];
      return replacement;
    });

    renderRealPaymentApp('/payments/subscriptions/301/checkout');

    expect(await screen.findByText(/Phiên thanh toán #811 đã hết hạn/)).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();
    const retry = screen.getByRole('button', { name: 'Tạo mã QR mới' });
    await waitFor(() => expect(retry).toBeEnabled());
    await user.click(retry);

    expect(await screen.findByRole('img', { name: /Mã VietQR thanh toán/ })).toHaveAttribute(
      'src',
      qrUrl(812),
    );
    expect(createSpy).toHaveBeenCalledExactlyOnceWith({
      subscriptionId: 301,
      idempotencyKey: 'sepay-sub-301-attempt-2',
    });
  });

  it('khóa tạo QR mới khi BE không cho thử lại (tiền đến muộn cần hoàn), tránh duplicate payment', async () => {
    useFakeBackend([
      makeRecord({
        id: 813,
        status: PaymentStatus.FAILED,
        cancelledAt: '2026-12-08T05:10:00Z',
        failureReason: 'Late SePay confirmation received; refund required',
        canRetryOnline: false,
        canPayOffline: false,
      }),
    ]);
    const createSpy = vi.spyOn(paymentsApi, 'createSePayCheckout');

    renderRealPaymentApp('/payments/subscriptions/301/checkout');

    expect(await screen.findByText(/Phiên thanh toán #813 đã bị hủy/)).toBeInTheDocument();
    expect(screen.getByText(/Hệ thống đang chặn tạo mã QR mới/)).toBeInTheDocument();
    expect(
      screen.getByText(/Tiền chuyển khoản đến sau khi phiên đã đóng — cần hoàn tiền/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo mã QR/ })).toBeNull();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('tự đồng bộ lại nếu tab khác vừa tạo PENDING gây 409 — không hiện lỗi thừa', async () => {
    const user = userEvent.setup();
    const backend = useFakeBackend([]);
    const createdByOtherTab = makeRecord({ id: 804, expiresAt: inMinutes(12) });
    const create = vi.spyOn(paymentsApi, 'createSePayCheckout').mockImplementationOnce(async () => {
      backend.payments = [createdByOtherTab];
      throw new ApiClientError(409, 'A pending payment already exists for this subscription');
    });

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    const start = await screen.findByRole('button', { name: 'Tạo mã QR thanh toán' });
    await waitFor(() => expect(start).toBeEnabled());
    await user.click(start);

    expect(await screen.findByRole('img', { name: /Mã VietQR thanh toán/ })).toBeInTheDocument();
    expect(screen.getAllByText('DH804').length).toBeGreaterThan(0);
    expect(create).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('409 nhưng BE không có giao dịch mới → báo lỗi tiếng Việt thay vì chuỗi tiếng Anh thô', async () => {
    const user = userEvent.setup();
    useFakeBackend([]);
    vi.spyOn(paymentsApi, 'createSePayCheckout').mockRejectedValueOnce(
      new ApiClientError(409, 'Subscription 301 is not awaiting payment'),
    );

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    const start = await screen.findByRole('button', { name: 'Tạo mã QR thanh toán' });
    await waitFor(() => expect(start).toBeEnabled());
    await user.click(start);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/không còn ở trạng thái chờ thanh toán/);
    expect(alert).not.toHaveTextContent(/awaiting payment/);
  });

  it('503 SePay chưa cấu hình → thông báo tiếng Việt, vẫn cho thử lại', async () => {
    const user = userEvent.setup();
    useFakeBackend([]);
    vi.spyOn(paymentsApi, 'createSePayCheckout').mockRejectedValueOnce(
      new ApiClientError(503, 'SePay is not fully configured'),
    );

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    const start = await screen.findByRole('button', { name: 'Tạo mã QR thanh toán' });
    await waitFor(() => expect(start).toBeEnabled());
    await user.click(start);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Cổng thanh toán VietQR \(SePay\) chưa được cấu hình/,
    );
    expect(screen.getByRole('button', { name: 'Thử lại lấy mã QR' })).toBeInTheDocument();
  });

  it('HTTP 202: PENDING nhưng checkoutUrl=null → báo chưa có QR, retry cùng key để lấy QR, không tạo trùng', async () => {
    const user = userEvent.setup();
    const backend = useFakeBackend([]);
    const accepted = makeRecord({ id: 830, checkoutUrl: null, expiresAt: inMinutes(15) });
    const completed = makeRecord({ id: 830, expiresAt: accepted.expiresAt });
    const createSpy = vi
      .spyOn(paymentsApi, 'createSePayCheckout')
      .mockImplementationOnce(async () => {
        backend.payments = [accepted];
        return accepted;
      })
      .mockImplementationOnce(async () => {
        backend.payments = [completed];
        return completed;
      });

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    expect(
      await screen.findByRole('navigation', { name: 'Tiến trình thanh toán gói tập' }),
    ).toBeInTheDocument();
    const start = await screen.findByRole('button', { name: 'Tạo mã QR thanh toán' });
    await waitFor(() => expect(start).toBeEnabled());
    await user.click(start);

    expect(await screen.findByText(/chưa nhận được mã QR từ máy chủ/)).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();
    await user.click(await screen.findByRole('button', { name: 'Thử lại lấy mã QR' }));
    expect(await screen.findByRole('img', { name: /Mã VietQR thanh toán/ })).toBeInTheDocument();
    for (const call of createSpy.mock.calls) {
      expect(call[0]).toEqual({ subscriptionId: 301, idempotencyKey: 'sepay-sub-301-attempt-1' });
    }
    expect(createSpy).toHaveBeenCalledTimes(2);
  });

  it('chặn hiển thị QR nếu checkoutUrl không an toàn hoặc lệch số tiền/mã giao dịch', async () => {
    useFakeBackend([
      makeRecord({
        id: 805,
        transactionReference: 'bad-link',
        checkoutUrl: 'javascript:alert(1)',
        createdAt: '2026-12-08T05:12:00Z',
      }),
    ]);

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    expect(await screen.findByRole('alert')).toHaveTextContent(/không hợp lệ/);
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Sao chép/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Tạo mã QR/ })).toBeNull();
  });

  it('QR sai số tiền so với giao dịch bị chặn (tránh chuyển nhầm)', async () => {
    useFakeBackend([
      makeRecord({ id: 806, checkoutUrl: qrUrl(806, 1_000_000), expiresAt: inMinutes(10) }),
    ]);

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Thông tin thanh toán của giao dịch #806 không hợp lệ/,
    );
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();
  });

  it('giao dịch PayOS cũ đang PENDING chỉ hiển thị lịch sử, không mở lại, không cho tạo mới', async () => {
    useFakeBackend([
      makeRecord({
        id: 807,
        provider: null,
        transactionReference: 'payos-link-807',
        checkoutUrl: 'https://pay.payos.vn/web/payos-link-807',
        expiresAt: inMinutes(10),
      }),
    ]);
    const createSpy = vi.spyOn(paymentsApi, 'createSePayCheckout');

    renderRealPaymentApp('/payments/subscriptions/301/checkout');

    expect(await screen.findByText(/Giao dịch #807 thuộc cổng thanh toán cũ/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /payos/i })).toBeNull();
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Tạo mã QR|Thử lại lấy mã QR/ })).toBeNull();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('khóa giao dịch ONLINE PENDING chưa xác định được cổng (UNKNOWN)', async () => {
    useFakeBackend([
      makeRecord({
        id: 822,
        provider: null,
        transactionReference: null,
        checkoutUrl: null,
        expiresAt: inMinutes(10),
      }),
    ]);
    const createSpy = vi.spyOn(paymentsApi, 'createSePayCheckout');

    renderRealPaymentApp('/payments/subscriptions/301/checkout');

    expect(
      await screen.findByText(/Chưa xác định được cổng thanh toán cho giao dịch #822/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo mã QR|Thử lại lấy mã QR/ })).toBeNull();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('hiển thị hướng dẫn đối soát cho Member và khóa tạo QR khi giao dịch ở RECONCILIATION_REQUIRED', async () => {
    useFakeBackend([
      makeRecord({
        id: 831,
        status: PaymentStatus.RECONCILIATION_REQUIRED,
        checkoutUrl: null,
        failureReason: 'Late SePay confirmation received; refund required',
        canRetryOnline: false,
        canPayOffline: false,
      }),
    ]);

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    expect(
      await screen.findByText(/Giao dịch đang chờ đối soát — không thanh toán lại/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Vui lòng không chuyển khoản lại hoặc nộp tiền tại quầy/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo mã QR/ })).toBeNull();
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();
  });

  it('chỉ BE xác nhận PAID: bấm Kiểm tra trạng thái → sang kết quả thành công kèm hóa đơn', async () => {
    const user = userEvent.setup();
    const pending = makeRecord({ id: 821, expiresAt: inMinutes(10) });
    const backend = useFakeBackend([pending]);
    vi.spyOn(paymentsApi, 'getInvoiceByPaymentId').mockResolvedValue({
      id: 921,
      paymentId: 821,
      subscriptionId: 301,
      invoiceNumber: 'INV-000000000821',
      totalAmount: 1_950_000,
      issuedAt: '2026-12-09T05:12:02Z',
    });

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    expect(await screen.findByRole('img', { name: /Mã VietQR thanh toán/ })).toBeInTheDocument();
    // Không có nút/đường nào để người dùng tự đánh dấu "đã thanh toán".
    expect(screen.queryByRole('button', { name: /Tôi đã chuyển khoản|Giả lập/ })).toBeNull();

    backend.payments = [
      {
        ...pending,
        status: PaymentStatus.PAID,
        transactionReference: 'FT-BANK-821',
        paidAt: '2026-12-09T05:12:00Z',
      },
    ];
    await user.click(screen.getByRole('button', { name: 'Kiểm tra trạng thái' }));

    expect(
      await screen.findByRole('heading', { name: 'Thanh toán thành công' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('INV-000000000821')).toBeInTheDocument();
  });

  it('BE chuyển phiên sang FAILED (hết hạn) khi người dùng nhấn Kiểm tra → bỏ QR cũ, không giữ snapshot PENDING', async () => {
    const user = userEvent.setup();
    const pending = makeRecord({ id: 820, expiresAt: inMinutes(10) });
    const backend = useFakeBackend([pending]);

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    expect(await screen.findByRole('img', { name: /Mã VietQR thanh toán/ })).toBeInTheDocument();

    backend.payments = [
      {
        ...pending,
        status: PaymentStatus.FAILED,
        failureReason: 'Payment expired',
        canRetryOnline: true,
      },
    ];
    await user.click(screen.getByRole('button', { name: 'Kiểm tra trạng thái' }));

    expect(await screen.findByText(/Phiên thanh toán #820 đã hết hạn/)).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Tạo mã QR mới' })).toBeInTheDocument();
  });

  it('mất mạng khi đồng bộ: giữ nguyên QR đang hiển thị và báo mất kết nối, không giả trạng thái', async () => {
    const user = userEvent.setup();
    const pending = makeRecord({ id: 840, expiresAt: inMinutes(10) });
    useFakeBackend([pending]);

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    expect(await screen.findByRole('img', { name: /Mã VietQR thanh toán/ })).toBeInTheDocument();

    vi.mocked(paymentsApi.getRealPaymentById).mockRejectedValue(
      new ApiClientError(0, 'Network Error'),
    );
    vi.mocked(paymentsApi.listMyRealPayments).mockRejectedValue(
      new ApiClientError(0, 'Network Error'),
    );
    await user.click(screen.getByRole('button', { name: 'Kiểm tra trạng thái' }));

    expect(await screen.findByText(/Đang mất kết nối tới máy chủ/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Mã VietQR thanh toán/ })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Thanh toán thành công' })).toBeNull();
  });

  it('hủy phiên QR → BE trả FAILED+cancelledAt → hiện "đã bị hủy" và mở nút tạo QR mới với attempt-2', async () => {
    const user = userEvent.setup();
    const pending = makeRecord({ id: 833, expiresAt: inMinutes(10) });
    const cancelled = makeRecord({
      id: 833,
      status: PaymentStatus.FAILED,
      cancelledAt: '2026-12-08T05:03:00Z',
      failureReason: 'Cancelled',
      canRetryOnline: true,
      canPayOffline: true,
    });
    const retry = makeRecord({
      id: 834,
      createdAt: '2026-12-08T05:20:00Z',
      expiresAt: inMinutes(15),
    });
    const backend = useFakeBackend([pending]);
    const cancelSpy = vi.spyOn(paymentsApi, 'cancelRealPayment').mockImplementation(async () => {
      backend.payments = [cancelled];
      return cancelled;
    });
    const createSpy = vi.spyOn(paymentsApi, 'createSePayCheckout').mockImplementation(async () => {
      backend.payments = [retry, cancelled];
      return retry;
    });

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    await user.click(await screen.findByRole('button', { name: 'Hủy phiên thanh toán' }));
    expect(await screen.findByText(/đừng hủy/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Xác nhận hủy' }));

    expect(cancelSpy).toHaveBeenCalledWith(833, { reason: undefined });
    expect(await screen.findByText(/Phiên thanh toán #833 đã bị hủy/)).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Tạo mã QR mới' }));

    expect(createSpy).toHaveBeenCalledWith({
      subscriptionId: 301,
      idempotencyKey: 'sepay-sub-301-attempt-2',
    });
    expect(await screen.findByRole('img', { name: /Mã VietQR thanh toán/ })).toHaveAttribute(
      'src',
      qrUrl(834),
    );
  });

  it('hủy thất bại do giao dịch đã đổi trạng thái → thông báo tiếng Việt trong hộp thoại, không đổi trạng thái', async () => {
    const user = userEvent.setup();
    useFakeBackend([makeRecord({ id: 835, expiresAt: inMinutes(10) })]);
    vi.spyOn(paymentsApi, 'cancelRealPayment').mockRejectedValueOnce(
      new ApiClientError(409, 'Only pending payments can be cancelled'),
    );

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    await user.click(await screen.findByRole('button', { name: 'Hủy phiên thanh toán' }));
    await user.click(await screen.findByRole('button', { name: 'Xác nhận hủy' }));

    const dialog = await screen.findByRole('dialog', { hidden: true });
    expect(
      await within(dialog).findByText(/Chỉ có thể hủy giao dịch đang chờ thanh toán/),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Mã VietQR thanh toán/ })).toBeInTheDocument();
  });
});

describe('Gói đã hủy (POST /subscriptions/{id}/cancel) — QR không còn hướng dẫn chuyển tiền', () => {
  const CANCELLED_SUB: SubscriptionResponseDto = {
    ...PENDING_SUB,
    status: SubscriptionStatus.CANCELLED,
  };
  const closedBySubscription = (id: number) =>
    makeRecord({
      id,
      status: PaymentStatus.FAILED,
      cancelledAt: '2026-12-08T05:05:00Z',
      failureReason: 'Subscription cancelled',
      canRetryOnline: true, // BE vẫn để true: FE không được dựa vào cờ này khi gói đã hủy
      canPayOffline: true,
    });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mở checkout của gói đã hủy: không có ảnh QR, không có "Tạo mã QR mới", báo rõ đừng chuyển khoản', async () => {
    const createSpy = vi.spyOn(paymentsApi, 'createSePayCheckout');
    useFakeBackend([closedBySubscription(841)]);
    vi.mocked(paymentsApi.listMySubscriptions).mockResolvedValue([CANCELLED_SUB]);

    renderRealPaymentApp('/payments/subscriptions/301/checkout');

    expect(
      await screen.findByText(/Mã QR của gói này đã đóng: đừng chuyển khoản/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Tạo mã QR|Sao chép/ })).toBeNull();
    expect(screen.queryByText(/Mở app ngân hàng/)).toBeNull();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('đang xem QR thì gói bị hủy ở nơi khác → bấm Kiểm tra trạng thái: QR biến mất, hết countdown, không tạo phiên mới', async () => {
    const user = userEvent.setup();
    const pending = makeRecord({ id: 842, expiresAt: inMinutes(10) });
    const backend = useFakeBackend([pending]);
    const createSpy = vi.spyOn(paymentsApi, 'createSePayCheckout');

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    expect(await screen.findByRole('img', { name: /Mã VietQR thanh toán/ })).toBeInTheDocument();

    backend.payments = [closedBySubscription(842)];
    vi.mocked(paymentsApi.listMySubscriptions).mockResolvedValue([CANCELLED_SUB]);
    await user.click(screen.getByRole('button', { name: 'Kiểm tra trạng thái' }));

    expect(
      await screen.findByText(/Mã QR của gói này đã đóng: đừng chuyển khoản/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();
    expect(screen.queryByText(/Hết hạn sau/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Tạo mã QR/ })).toBeNull();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('webhook trễ sau khi hủy → RECONCILIATION_REQUIRED: vẫn hiện hướng dẫn đối soát, không QR, không nhắc thanh toán lại', async () => {
    useFakeBackend([
      makeRecord({
        id: 843,
        status: PaymentStatus.RECONCILIATION_REQUIRED,
        checkoutUrl: null,
        failureReason: 'Subscription cancelled | Late SePay confirmation received; refund required',
        canRetryOnline: false,
        canPayOffline: false,
      }),
    ]);
    vi.mocked(paymentsApi.listMySubscriptions).mockResolvedValue([CANCELLED_SUB]);

    renderRealPaymentApp('/payments/subscriptions/301/checkout');

    expect(
      await screen.findByText(/Giao dịch đang chờ đối soát — không thanh toán lại/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Tạo mã QR/ })).toBeNull();
  });

  it('trang kết quả của phiên bị đóng vì gói hủy: giải thích, không mời tạo QR mới/kiểm tra lại, chỉ dẫn về Gói tập', async () => {
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([closedBySubscription(844)]);
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(closedBySubscription(844));
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([CANCELLED_SUB]);

    renderRealPaymentApp('/payments/return?paymentId=844');

    expect(
      await screen.findByText(/Gói đăng ký đã bị hủy nên phiên thanh toán này được đóng/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Gói đăng ký đã bị hủy nên phiên thanh toán được đóng/),
    ).toBeInTheDocument(); // lý do việt hóa
    expect(screen.queryByRole('link', { name: 'Tạo mã QR mới' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Kiểm tra lại trạng thái/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Xem gói tập của tôi' })).toHaveAttribute(
      'href',
      ROUTES.MEMBERSHIPS,
    );
  });
});

describe('Trang kết quả thanh toán — chế độ API thật', () => {
  beforeEach(() => {
    // Mặc định gói không có giao dịch nào khác; từng test ghi đè khi cần.
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([]);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('BR14: /payments/return?orderCode=805&status=PAID vẫn chờ xác nhận nếu BE trả PENDING, cho quay lại QR', async () => {
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(
      makeRecord({ id: 805, expiresAt: inMinutes(10) }),
    );
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);

    renderRealPaymentApp('/payments/return?orderCode=805&status=PAID&code=00&cancel=false');

    expect(
      await screen.findByRole('heading', { name: 'Đang chờ hệ thống xác nhận' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Thanh toán thành công' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Quay lại mã QR thanh toán' })).toHaveAttribute(
      'href',
      '/payments/checkout/805',
    );
  });

  it('/payments/return?paymentId=806 xác nhận PAID từ BE, tải hóa đơn PDF thật và invalidate cache ["subscriptions"]', async () => {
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

    renderRealPaymentApp('/payments/return?paymentId=806', queryClient);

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

  it('/payments/cancel?orderCode=807 báo đúng trạng thái PENDING từ BE (không giả "Đã hủy")', async () => {
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(
      makeRecord({ id: 807, expiresAt: inMinutes(10) }),
    );
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);

    renderRealPaymentApp('/payments/cancel?orderCode=807&cancel=true&status=CANCELLED');

    expect(
      await screen.findByRole('heading', { name: 'Bạn đã rời trang thanh toán' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/vẫn ở trạng thái Chờ thanh toán/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hủy phiên thanh toán/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Kiểm tra lại trạng thái/ })).toBeInTheDocument();
  });

  it('bỏ qua ?status=PAID và chuyển sang đối soát khi BE báo webhook trễ; không tạo thanh toán mới', async () => {
    const user = userEvent.setup();
    const expired = makeRecord({
      id: 808,
      status: PaymentStatus.FAILED,
      failureReason: 'Payment expired',
      canRetryOnline: false,
    });
    const getDetail = vi
      .spyOn(paymentsApi, 'getRealPaymentById')
      .mockResolvedValueOnce(expired)
      .mockResolvedValue({
        ...expired,
        status: PaymentStatus.RECONCILIATION_REQUIRED,
        failureReason: 'Late SePay confirmation received; refund required',
      });
    const getInvoice = vi.spyOn(paymentsApi, 'getInvoiceByPaymentId');
    const createCheckout = vi.spyOn(paymentsApi, 'createSePayCheckout');
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);

    renderRealPaymentApp('/payments/return?paymentId=808&status=PAID');
    await screen.findByRole('heading', { name: 'Phiên thanh toán đã hết hạn' });
    expect(screen.queryByRole('link', { name: 'Tạo mã QR mới' })).toBeNull();
    await user.click(screen.getByRole('button', { name: /Kiểm tra lại trạng thái/ }));
    expect(getDetail).toHaveBeenCalledTimes(2);
    expect(
      await screen.findByRole('heading', {
        name: 'Giao dịch đang chờ đối soát — không thanh toán lại',
      }),
    ).toBeVisible();
    expect(getInvoice).not.toHaveBeenCalled();
    expect(createCheckout).not.toHaveBeenCalled();
  });

  it('không cho quay lại QR khi giao dịch PENDING thuộc cổng UNKNOWN', async () => {
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(
      makeRecord({
        id: 826,
        provider: null,
        transactionReference: 'OTHER-GW-826',
        checkoutUrl: 'https://other-gateway.example/pay/826',
        expiresAt: inMinutes(10),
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
    expect(screen.queryByRole('link', { name: 'Quay lại mã QR thanh toán' })).toBeNull();
  });

  it('giao dịch PayOS cũ PENDING hiển thị lịch sử, không có đường quay lại thanh toán', async () => {
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(
      makeRecord({
        id: 827,
        provider: null,
        transactionReference: 'payos-link-827',
        checkoutUrl: 'https://pay.payos.vn/web/payos-link-827',
        expiresAt: inMinutes(10),
      }),
    );
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);

    renderRealPaymentApp('/payments/return?orderCode=827');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /cổng thanh toán cũ \(PayOS \(cũ\)\)/,
    );
    expect(screen.queryByRole('link', { name: 'Quay lại mã QR thanh toán' })).toBeNull();
  });

  it('hiển thị RECONCILIATION_REQUIRED cùng PaymentFlowStepper và chặn retry', async () => {
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(
      makeRecord({
        id: 832,
        status: PaymentStatus.RECONCILIATION_REQUIRED,
        checkoutUrl: null,
        failureReason: 'Late SePay confirmation received; refund required',
        canRetryOnline: false,
        canPayOffline: false,
      }),
    );
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);

    renderRealPaymentApp('/payments/return?paymentId=832');
    expect(
      await screen.findByRole('heading', {
        name: 'Giao dịch đang chờ đối soát — không thanh toán lại',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Tiến trình thanh toán gói tập' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Tạo mã QR/ })).toBeNull();
  });

  it.each([
    [
      'đã bị hủy',
      { cancelledAt: '2026-12-08T05:03:00Z', failureReason: 'Cancelled' },
      'Phiên thanh toán đã bị hủy',
    ],
    ['đã hết hạn', { failureReason: 'Payment expired' }, 'Phiên thanh toán đã hết hạn'],
    ['thất bại chung', { failureReason: 'Something else' }, 'Thanh toán chưa hoàn tất — Thất bại'],
  ])(
    'FAILED %s có canRetryOnline=true → tiêu đề đúng và nút "Tạo mã QR mới"',
    async (_n, extra, title) => {
      vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(
        makeRecord({
          id: 835,
          status: PaymentStatus.FAILED,
          canRetryOnline: true,
          canPayOffline: true,
          ...extra,
        }),
      );
      vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);

      renderRealPaymentApp('/payments/cancel?paymentId=835');
      expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Tạo mã QR mới' })).toHaveAttribute(
        'href',
        '/payments/subscriptions/301/checkout',
      );
    },
  );

  it('lịch sử PayOS cũ đã FAILED (provider NULL) vẫn hiển thị đúng và không mở đường tạo QR mới', async () => {
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(
      makeRecord({
        id: 836,
        provider: null,
        status: PaymentStatus.FAILED,
        transactionReference: 'payos-link-836',
        checkoutUrl: 'https://pay.payos.vn/web/payos-link-836',
        failureReason: 'Cancelled on PayOS',
        canRetryOnline: false,
        canPayOffline: false,
      }),
    );
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);

    renderRealPaymentApp('/payments/return?orderCode=836');
    expect(
      await screen.findByRole('heading', { name: 'Thanh toán chưa hoàn tất — Thất bại' }),
    ).toBeInTheDocument();
    expect(screen.getByText('PayOS (cũ)')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tạo mã QR mới' })).toBeNull();
  });
});

describe('Review độc lập SePay — chặn QR khi chưa xác minh lịch sử gói (P1)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const reconciled = makeRecord({
    id: 1,
    status: PaymentStatus.RECONCILIATION_REQUIRED,
    cancelledAt: '2026-12-08T05:01:00Z',
    failureReason: 'Cancelled | Late SePay confirmation received; refund required',
    canRetryOnline: false,
    canPayOffline: false,
    createdAt: '2026-12-08T04:50:00Z',
  });
  const pendingTwo = makeRecord({
    id: 2,
    createdAt: '2026-12-08T05:00:00Z',
    expiresAt: inMinutes(10),
  });
  const networkError = () => new ApiClientError(0, 'Network Error');

  it('F5 /payments/checkout/2 khi /payments/me lỗi: không hiện QR, không có nút sao chép, báo chưa kiểm tra được', async () => {
    useFakeBackend([reconciled, pendingTwo]);
    vi.mocked(paymentsApi.listMyRealPayments).mockRejectedValue(networkError());

    renderRealPaymentApp('/payments/checkout/2');

    expect(
      await screen.findByText('Chưa kiểm tra được lịch sử giao dịch của gói'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Sao chép/ })).toBeNull();
    expect(screen.queryByText(/Mở app ngân hàng/)).toBeNull();
    expect(screen.queryByText('0123456789')).toBeNull();
    expect(screen.queryByRole('button', { name: /Tạo mã QR/ })).toBeNull();
  });

  it('khi mạng phục hồi, lịch sử có khoản cần đối soát → hiện đối soát thay vì QR (nhấn Kiểm tra trạng thái)', async () => {
    const user = userEvent.setup();
    useFakeBackend([reconciled, pendingTwo]);
    vi.mocked(paymentsApi.listMyRealPayments).mockRejectedValueOnce(networkError());

    renderRealPaymentApp('/payments/subscriptions/301/checkout');
    expect(
      await screen.findByText('Chưa kiểm tra được lịch sử giao dịch của gói'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Kiểm tra trạng thái' }));

    expect(await screen.findByText(/Giao dịch đang chờ đối soát/)).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Sao chép/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Tạo mã QR/ })).toBeNull();
  });

  it('tự thử lại danh sách khi lần đọc đầu lỗi (không cần thao tác): hết lỗi thì mới hiện QR', async () => {
    useFakeBackend([pendingTwo]);
    const listSpy = vi.mocked(paymentsApi.listMyRealPayments);
    listSpy.mockRejectedValueOnce(networkError());

    renderRealPaymentApp('/payments/checkout/2');
    expect(
      await screen.findByText('Chưa kiểm tra được lịch sử giao dịch của gói'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();

    expect(
      await screen.findByRole('img', { name: /Mã VietQR thanh toán/ }, { timeout: 8000 }),
    ).toBeInTheDocument();
    expect(listSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
  }, 15000);

  it('danh sách phản hồi chậm: chưa hiện QR cho tới khi lịch sử được xác minh', async () => {
    useFakeBackend([pendingTwo]);
    let release: (value: MemberPaymentRecord[]) => void = () => {};
    vi.mocked(paymentsApi.listMyRealPayments).mockImplementation(
      () => new Promise<MemberPaymentRecord[]>((resolve) => (release = resolve)),
    );

    renderRealPaymentApp('/payments/checkout/2');
    expect(await screen.findByText('Đang kiểm tra lịch sử giao dịch của gói…')).toBeInTheDocument();
    await waitFor(() => expect(paymentsApi.getRealPaymentById).toHaveBeenCalled());
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Sao chép/ })).toBeNull();

    release([pendingTwo]);
    expect(await screen.findByRole('img', { name: /Mã VietQR thanh toán/ })).toBeInTheDocument();
  });

  it('gói đăng ký chưa đọc được (entry theo giao dịch) cũng không hiện QR', async () => {
    useFakeBackend([pendingTwo]);
    vi.mocked(paymentsApi.listMySubscriptions).mockRejectedValue(networkError());

    renderRealPaymentApp('/payments/checkout/2');

    expect(
      await screen.findByText('Chưa kiểm tra được lịch sử giao dịch của gói'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();
  });
});

describe('Review độc lập SePay — nguồn dữ liệu lệch nhau không được đưa phiên đã đóng về màn quét (P1)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const stalePending = makeRecord({ id: 9, expiresAt: inMinutes(10) });

  it.each([
    ['PAID', { status: PaymentStatus.PAID, paidAt: '2026-12-08T05:10:00Z' }, 'paid'],
    [
      'RECONCILIATION_REQUIRED',
      {
        status: PaymentStatus.RECONCILIATION_REQUIRED,
        failureReason: 'Late SePay confirmation received; refund required',
        canRetryOnline: false,
      },
      'reconciliation',
    ],
    [
      'FAILED',
      { status: PaymentStatus.FAILED, failureReason: 'Payment expired', canRetryOnline: true },
      'failed',
    ],
  ] as const)(
    'danh sách báo %s nhưng chi tiết cũ vẫn PENDING có QR hợp lệ → không trả "qr"',
    (_name, closed, expectedKind) => {
      const fromList = { ...stalePending, ...closed };
      const view = resolveCheckoutView([fromList], stalePending);
      expect(view.kind).toBe(expectedKind);
      expect(hasStatusConflict([fromList], stalePending)).toBe(true);
      // Chiều ngược lại: danh sách PENDING cũ, chi tiết đã đóng → cũng không trả "qr".
      expect(resolveCheckoutView([stalePending], fromList).kind).toBe(expectedKind);
    },
  );

  it('cùng trạng thái ở hai nguồn thì không coi là lệch', () => {
    expect(hasStatusConflict([stalePending], stalePending)).toBe(false);
    expect(hasStatusConflict([], stalePending)).toBe(false);
    expect(hasStatusConflict([stalePending], null)).toBe(false);
  });

  it('resolveCheckoutView trả "unverified" thay cho QR / màn tạo mới khi chưa xác minh lịch sử', () => {
    expect(resolveCheckoutView([], stalePending, { historyVerified: false })).toMatchObject({
      kind: 'unverified',
      payment: { id: 9 },
    });
    expect(resolveCheckoutView([], null, { historyVerified: false })).toEqual({
      kind: 'unverified',
      payment: null,
    });
    // Trạng thái đã đóng/đối soát an toàn nên vẫn hiển thị đúng dù chưa xác minh.
    expect(
      resolveCheckoutView(
        [],
        { ...stalePending, status: PaymentStatus.FAILED },
        { historyVerified: false },
      ).kind,
    ).toBe('failed');
    expect(resolveCheckoutView([], stalePending, { historyVerified: true }).kind).toBe('qr');
  });

  it('trên màn hình: danh sách FAILED mà chi tiết kẹt PENDING → ẩn QR, hiện phiên đã đóng và đọc lại cả hai nguồn', async () => {
    const failed = {
      ...stalePending,
      status: PaymentStatus.FAILED,
      failureReason: 'Payment expired',
      canRetryOnline: true,
    };
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([failed]);
    const detailSpy = vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(stalePending);

    renderRealPaymentApp('/payments/checkout/9');

    expect(await screen.findByText(/Phiên thanh toán #9 đã hết hạn/)).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Sao chép/ })).toBeNull();
    // Đồng bộ lại cả danh sách lẫn chi tiết thay vì tin bản cũ.
    await waitFor(() => expect(detailSpy.mock.calls.length).toBeGreaterThanOrEqual(2));
    await waitFor(() =>
      expect(vi.mocked(paymentsApi.listMyRealPayments).mock.calls.length).toBeGreaterThanOrEqual(2),
    );
  });
});

describe('Review độc lập SePay — trang kết quả với lịch sử PayOS sau migration V6 (P2)', () => {
  beforeEach(() => {
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUB]);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** DTO thật sau V6: FAILED cũ giữ nguyên cờ retry/offline = true, PENDING cũ → RECONCILIATION_REQUIRED, provider NULL. */
  const legacyCancelled = makeRecord({
    id: 6,
    provider: null,
    status: PaymentStatus.FAILED,
    transactionReference: 'payos-link-6',
    checkoutUrl: 'https://pay.payos.vn/web/payos-link-6',
    cancelledAt: '2026-12-01T05:03:00Z',
    failureReason: 'Cancelled',
    canRetryOnline: true,
    canPayOffline: true,
    createdAt: '2026-12-01T05:00:00Z',
  });
  const legacyReconciliation = makeRecord({
    id: 7,
    provider: null,
    status: PaymentStatus.RECONCILIATION_REQUIRED,
    transactionReference: 'payos-link-7',
    checkoutUrl: null,
    failureReason: 'Payment was pending when its gateway was replaced',
    canRetryOnline: false,
    canPayOffline: false,
    createdAt: '2026-12-02T05:00:00Z',
  });

  it('giao dịch PayOS cũ đã hủy + cùng gói có giao dịch cần đối soát → không mời "Tạo mã QR mới"', async () => {
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(legacyCancelled);
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([
      legacyCancelled,
      legacyReconciliation,
    ]);

    renderRealPaymentApp('/payments/return?orderCode=6');

    expect(
      await screen.findByRole('heading', { name: 'Phiên thanh toán đã bị hủy' }),
    ).toBeInTheDocument();
    expect(screen.getByText('PayOS (cũ)')).toBeInTheDocument();
    expect(await screen.findByText(/đang có giao dịch #7 cần đối soát/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tạo mã QR mới' })).toBeNull();
    expect(screen.queryByText(/Phiên VietQR này đã đóng/)).toBeNull();
    expect(screen.getByRole('button', { name: /Kiểm tra lại trạng thái/ })).toBeInTheDocument();
  });

  it('giao dịch PayOS cũ đã hủy, gói không có khoản nào khác → nói đúng là cổng cũ rồi mới cho tạo QR mới', async () => {
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(legacyCancelled);
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([legacyCancelled]);

    renderRealPaymentApp('/payments/return?orderCode=6');

    expect(await screen.findByRole('link', { name: 'Tạo mã QR mới' })).toHaveAttribute(
      'href',
      '/payments/subscriptions/301/checkout',
    );
    expect(
      screen.getByText(/thuộc cổng thanh toán cũ \(PayOS \(cũ\)\) và đã đóng/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Phiên VietQR này đã đóng/)).toBeNull();
  });

  it('chưa đọc được lịch sử của gói (lỗi) → chưa mời tạo QR mới, cho kiểm tra lại', async () => {
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(legacyCancelled);
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockRejectedValue(
      new ApiClientError(0, 'Network Error'),
    );

    renderRealPaymentApp('/payments/return?orderCode=6');

    expect(
      await screen.findByText(/Chưa kiểm tra được các giao dịch khác của gói/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tạo mã QR mới' })).toBeNull();
    expect(screen.getByRole('button', { name: /Kiểm tra lại trạng thái/ })).toBeInTheDocument();
  });

  it('cùng gói đang có phiên VietQR PENDING → dẫn tới phiên đang chờ thay vì tạo QR mới', async () => {
    const livePending = makeRecord({
      id: 20,
      createdAt: '2026-12-08T05:00:00Z',
      expiresAt: inMinutes(10),
    });
    vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue(legacyCancelled);
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([livePending, legacyCancelled]);

    renderRealPaymentApp('/payments/return?orderCode=6');

    expect(
      await screen.findByRole('link', { name: /Xem phiên thanh toán đang chờ \(#20\)/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tạo mã QR mới' })).toBeNull();
  });
});
