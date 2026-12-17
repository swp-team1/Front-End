import { PaymentMethod, PaymentStatus, SubscriptionStatus } from '@/shared/constants/enums';
import { parsePaymentId } from '@/shared/constants/routes';
import type {
  MemberPaymentRecord,
  PaymentCheckoutNavigationState,
  SePayTransferInfo,
  SubscriptionResponseDto,
} from '@/features/payments/types';

/**
 * Cổng online của một giao dịch ONLINE.
 * - `SEPAY`: giao dịch VietQR/SePay hiện hành (BE `provider = SEPAY`, hoặc `checkoutUrl` là QR SePay).
 * - `LEGACY_PAYOS` / `LEGACY_VNPAY`: lịch sử trước khi thay cổng (migration V5/V6 đặt `provider = NULL`).
 *   Chỉ để hiển thị lịch sử, không bao giờ mở lại link hay tạo thanh toán mới từ chúng.
 * - `UNKNOWN`: không đủ dữ liệu để nhận diện → khóa mọi thao tác trả tiền.
 */
export type OnlineGatewayKind = 'SEPAY' | 'LEGACY_PAYOS' | 'LEGACY_VNPAY' | 'UNKNOWN';

const SEPAY_QR_HOST = 'qr.sepay.vn';
const SEPAY_QR_PATH = '/img';
const LEGACY_PAYOS_HOST = 'pay.payos.vn';
const LEGACY_VNPAY_HOST = 'sandbox.vnpaytest.vn';
const VNPAY_TXN_REF_PATTERN = /^VNP\d{13}[0-9A-F]{8}$/;

const ACCOUNT_PATTERN = /^[0-9A-Za-z]{4,32}$/;
const BANK_PATTERN = /^[\p{L}\p{N} ._-]{1,40}$/u;
const AMOUNT_PATTERN = /^[1-9]\d{0,11}$/;
const TRANSFER_CODE_PATTERN = /^[A-Za-z0-9]{1,50}$/;
const TEMPLATE_PATTERN = /^[a-z0-9_-]{1,20}$/;
const ALLOWED_QUERY_KEYS: ReadonlySet<string> = new Set([
  'acc',
  'bank',
  'amount',
  'des',
  'template',
]);

function allowLocalHttp(): boolean {
  return import.meta.env.DEV || import.meta.env.MODE === 'test';
}

function parseUrl(rawUrl: string | null | undefined): URL | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    return parsed.username || parsed.password ? null : parsed;
  } catch {
    return null;
  }
}

function isLocalStubHost(parsed: URL): boolean {
  return (
    allowLocalHttp() &&
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
  );
}

export interface ParsedSePayCheckout extends SePayTransferInfo {
  qrImageUrl: string;
}

/**
 * Tách thông tin chuyển khoản từ `checkoutUrl` do BE tạo (`SePayGateway.buildCheckoutQrUrl`):
 * `https://qr.sepay.vn/img?acc=<số TK>&bank=<mã NH>&amount=<VND>&des=<DH{paymentId}>&template=compact`.
 *
 * Chỉ chấp nhận đúng host/đường dẫn/tham số kỳ vọng, không chấp nhận tham số lặp. Trả `null` nếu URL
 * không an toàn để hiển thị (FE tuyệt đối không hiển thị số tài khoản hay tải ảnh từ nguồn lạ).
 */
export function parseSePayCheckoutUrl(
  rawUrl: string | null | undefined,
): ParsedSePayCheckout | null {
  const parsed = parseUrl(rawUrl);
  if (!parsed || parsed.hash) return null;
  const isSePayHost =
    parsed.protocol === 'https:' && !parsed.port && parsed.hostname === SEPAY_QR_HOST;
  if (!isSePayHost && !isLocalStubHost(parsed)) return null;
  if (parsed.pathname !== SEPAY_QR_PATH) return null;

  const single = (key: string): string | null => {
    const values = parsed.searchParams.getAll(key);
    return values.length === 1 ? (values[0] ?? null) : null;
  };
  // Chỉ nhận đúng bộ tham số BE tạo ra; tham số lạ (hoặc lặp) khiến URL bị coi là không an toàn.
  const keys = new Set(parsed.searchParams.keys());
  for (const key of keys) {
    if (!ALLOWED_QUERY_KEYS.has(key)) return null;
  }
  const acc = single('acc');
  const bank = single('bank');
  const amount = single('amount');
  const des = single('des');
  if (!acc || !ACCOUNT_PATTERN.test(acc)) return null;
  if (!bank || !BANK_PATTERN.test(bank)) return null;
  if (!amount || !AMOUNT_PATTERN.test(amount)) return null;
  if (!des || !TRANSFER_CODE_PATTERN.test(des)) return null;
  const template = keys.has('template') ? single('template') : null;
  if (keys.has('template') && (!template || !TEMPLATE_PATTERN.test(template))) return null;

  // Dựng lại URL ảnh từ các giá trị đã kiểm tra thay vì truyền tiếp nguyên URL của máy chủ.
  const image = new URL(SEPAY_QR_PATH, parsed.origin);
  image.searchParams.set('acc', acc);
  image.searchParams.set('bank', bank);
  image.searchParams.set('amount', amount);
  image.searchParams.set('des', des);
  if (template) image.searchParams.set('template', template);

  return {
    bankCode: bank,
    accountNumber: acc,
    amount: Number(amount),
    transferContent: des,
    qrImageUrl: image.href,
  };
}

/**
 * Chỉ trả thông tin chuyển khoản khi URL an toàn VÀ khớp với chính bản ghi thanh toán:
 * - số tiền bằng `amount`;
 * - `transactionReference` BẮT BUỘC có và bằng đúng nội dung chuyển khoản (BE đặt `DH{id}` cho phiên PENDING);
 * - nội dung có dạng "<tiền tố chữ><id>" nên `DH12` không bao giờ được chấp nhận cho giao dịch #2.
 * Nhờ vậy một `checkoutUrl` bị sai lệch không thể khiến Member chuyển nhầm số tiền/nội dung.
 */
export function resolveSePayTransfer(
  payment: Pick<MemberPaymentRecord, 'id' | 'amount' | 'checkoutUrl' | 'transactionReference'>,
): ParsedSePayCheckout | null {
  const parsed = parseSePayCheckoutUrl(payment.checkoutUrl);
  if (!parsed) return null;
  if (parsed.amount !== payment.amount) return null;
  if (!new RegExp(`^[A-Za-z]+${payment.id}$`).test(parsed.transferContent)) return null;
  if (payment.transactionReference !== parsed.transferContent) return null;
  return parsed;
}

/** URL QR có phải là link SePay hợp lệ (không đối chiếu với giao dịch). */
export function isSafeCheckoutUrl(rawUrl: string | null | undefined): boolean {
  return parseSePayCheckoutUrl(rawUrl) !== null;
}

function legacyGatewayFromUrl(rawUrl: string | null | undefined): OnlineGatewayKind | null {
  const parsed = parseUrl(rawUrl);
  if (!parsed) return null;
  if (parsed.protocol === 'https:' && !parsed.port) {
    if (parsed.hostname === LEGACY_PAYOS_HOST) return 'LEGACY_PAYOS';
    if (parsed.hostname === LEGACY_VNPAY_HOST) return 'LEGACY_VNPAY';
  }
  if (isLocalStubHost(parsed) && parsed.pathname.startsWith('/payos-checkout/')) {
    return 'LEGACY_PAYOS';
  }
  return null;
}

export function detectOnlineGateway(
  payment: Pick<
    MemberPaymentRecord,
    'method' | 'provider' | 'checkoutUrl' | 'transactionReference'
  >,
): OnlineGatewayKind | null {
  if (payment.method !== PaymentMethod.ONLINE) return null;
  if (payment.provider === 'SEPAY') return 'SEPAY';
  if (parseSePayCheckoutUrl(payment.checkoutUrl)) return 'SEPAY';
  const legacy = legacyGatewayFromUrl(payment.checkoutUrl);
  if (legacy) return legacy;
  if (payment.transactionReference && VNPAY_TXN_REF_PATTERN.test(payment.transactionReference)) {
    return 'LEGACY_VNPAY';
  }
  return 'UNKNOWN';
}

export function isLegacyGateway(kind: OnlineGatewayKind | null): boolean {
  return kind === 'LEGACY_PAYOS' || kind === 'LEGACY_VNPAY';
}

export function getRealPaymentMethodLabel(
  payment: Pick<
    MemberPaymentRecord,
    'method' | 'provider' | 'checkoutUrl' | 'transactionReference'
  >,
): string {
  if (payment.method === PaymentMethod.CASH) return 'Tiền mặt';
  if (payment.method === PaymentMethod.BANK_TRANSFER) return 'Chuyển khoản';
  switch (detectOnlineGateway(payment)) {
    case 'SEPAY':
      return 'VietQR (SePay)';
    case 'LEGACY_PAYOS':
      return 'PayOS (cũ)';
    case 'LEGACY_VNPAY':
      return 'VNPAY (cũ)';
    default:
      return 'Trực tuyến (Online)';
  }
}

/**
 * Chiến lược idempotencyKey cho SePay checkout:
 * - Xác định theo (subscriptionId, lượt) với lượt = số giao dịch ONLINE đã FAILED + 1.
 * - F5, double-click, mở nhiều tab hay retry sau lỗi mạng/timeout đều gửi CÙNG một key nên BE
 *   phát lại giao dịch đã có (replay) thay vì tạo giao dịch trùng hay trả 409.
 * - Tiền tố `sepay-` tách biệt khỏi key `payos-sub-*` của giao dịch lịch sử.
 */
export function buildSePayIdempotencyKey(
  subscriptionId: number,
  paymentsForSubscription: readonly Pick<MemberPaymentRecord, 'method' | 'status'>[],
): string {
  const failedOnlineCount = paymentsForSubscription.filter(
    (p) => p.method === PaymentMethod.ONLINE && p.status === PaymentStatus.FAILED,
  ).length;
  return `sepay-sub-${subscriptionId}-attempt-${failedOnlineCount + 1}`;
}

function latestOf<T extends Pick<MemberPaymentRecord, 'id' | 'createdAt'>>(items: readonly T[]): T {
  return items.reduce((latest, current) => {
    const latestMs = Date.parse(latest.createdAt);
    const currentMs = Date.parse(current.createdAt);
    if (Number.isFinite(currentMs) && Number.isFinite(latestMs) && currentMs !== latestMs) {
      return currentMs > latestMs ? current : latest;
    }
    return current.id > latest.id ? current : latest;
  });
}

/**
 * Giao dịch bị BE đóng vì cả gói đăng ký đã bị hủy (`POST /subscriptions/{id}/cancel`, BE b32d263 đặt
 * `FAILED` + `cancelledAt` + failureReason "Subscription cancelled"). Phiên này không bao giờ được thử lại
 * hay hướng dẫn chuyển tiền nữa; tiền chuyển muộn vào mã cũ sẽ thành RECONCILIATION_REQUIRED.
 */
export function isSubscriptionCancelledPayment(
  payment: Pick<MemberPaymentRecord, 'status' | 'failureReason'>,
): boolean {
  return (
    payment.status === PaymentStatus.FAILED &&
    /(^|\|)\s*subscription cancelled\s*($|\|)/i.test(payment.failureReason ?? '')
  );
}

/**
 * Tìm giao dịch RECONCILIATION_REQUIRED của gói đăng ký. Khi tồn tại, mọi hành động tạo QR mới
 * hay thu tại quầy đều bị chặn tuyệt đối (BE cũng trả 409 ở cả hai nơi).
 */
export function findReconciliationPayment<
  T extends Pick<MemberPaymentRecord, 'id' | 'status' | 'createdAt'>,
>(paymentsForSubscription: readonly T[]): T | null {
  const items = paymentsForSubscription.filter(
    (p) => p.status === PaymentStatus.RECONCILIATION_REQUIRED,
  );
  return items.length === 0 ? null : latestOf(items);
}

/**
 * Giao dịch ONLINE FAILED mà BE không cho thử lại (`canRetryOnline !== true`).
 * Với BE 606dabc, `canRetryOnline = false` khi giao dịch FAILED có ghi chú "refund required"
 * (tiền đến muộn đang chờ hoàn). Payload cũ thiếu cờ cũng được coi là bị chặn để an toàn.
 */
export function findBlockingFailedOnlinePayment<
  T extends Pick<MemberPaymentRecord, 'id' | 'method' | 'status' | 'createdAt' | 'canRetryOnline'>,
>(paymentsForSubscription: readonly T[]): T | null {
  const failedOnline = paymentsForSubscription.filter(
    (p) =>
      p.method === PaymentMethod.ONLINE &&
      p.status === PaymentStatus.FAILED &&
      p.canRetryOnline !== true,
  );
  return failedOnline.length === 0 ? null : latestOf(failedOnline);
}

/**
 * Đánh giá gói PENDING_PAYMENT có đủ điều kiện thu tại quầy hay bị chặn bởi giao dịch online
 * đang chờ / cần đối soát / chưa có cờ `canPayOffline = true` từ BE.
 */
export function evaluateOfflinePaymentEligibility(
  paymentsForSubscription: readonly Pick<
    MemberPaymentRecord,
    'id' | 'method' | 'status' | 'createdAt' | 'canPayOffline' | 'failureReason'
  >[],
):
  | { allowed: true }
  | {
      allowed: false;
      reason:
        'RECONCILIATION_REQUIRED' | 'PENDING_PAYMENT' | 'ONLINE_RETRY_BLOCKED' | 'ALREADY_PAID';
      paymentId: number;
      detail: string | null;
    } {
  const reconciliation = findReconciliationPayment(paymentsForSubscription);
  if (reconciliation) {
    return {
      allowed: false,
      reason: 'RECONCILIATION_REQUIRED',
      paymentId: reconciliation.id,
      detail: reconciliation.failureReason,
    };
  }
  const pending = paymentsForSubscription.find((p) => p.status === PaymentStatus.PENDING);
  if (pending) {
    return {
      allowed: false,
      reason: 'PENDING_PAYMENT',
      paymentId: pending.id,
      detail: pending.failureReason,
    };
  }
  const paid = paymentsForSubscription.find((p) => p.status === PaymentStatus.PAID);
  if (paid) {
    return { allowed: false, reason: 'ALREADY_PAID', paymentId: paid.id, detail: null };
  }
  const blockingFailedOnline = paymentsForSubscription.find(
    (p) =>
      p.method === PaymentMethod.ONLINE &&
      p.status === PaymentStatus.FAILED &&
      p.canPayOffline !== true,
  );
  if (blockingFailedOnline) {
    return {
      allowed: false,
      reason: 'ONLINE_RETRY_BLOCKED',
      paymentId: blockingFailedOnline.id,
      detail: blockingFailedOnline.failureReason,
    };
  }
  return { allowed: true };
}

export function parseExpiresAtMs(expiresAt: string | null | undefined): number | null {
  if (!expiresAt) return null;
  const parsed = Date.parse(expiresAt);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatCountdownSeconds(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const mm = String(Math.floor((safe % 3600) / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return hours > 0 ? `${String(hours).padStart(2, '0')}:${mm}:${ss}` : `${mm}:${ss}`;
}

/**
 * Trích xuất paymentId từ query của trang kết quả (`/payments/return`, `/payments/cancel`).
 * SePay không chuyển hướng người dùng về FE; hai route này chỉ còn do FE tự điều hướng
 * (`?paymentId=`) và giữ `?orderCode=` để mở được các liên kết PayOS cũ đã gửi trước khi thay cổng.
 * Từ chối tham số lặp, sai định dạng hoặc paymentId/orderCode lệch nhau.
 * Không bao giờ đọc hay tin status/code/cancel trên URL (BR14).
 */
export function resolveCallbackPaymentId(searchParams: URLSearchParams): number | null {
  const paymentIds = searchParams.getAll('paymentId');
  const orderCodes = searchParams.getAll('orderCode');

  if (paymentIds.length > 1 || orderCodes.length > 1) return null;

  const parsedPaymentId = paymentIds.length === 1 ? parsePaymentId(paymentIds[0]) : null;
  const parsedOrderCode = orderCodes.length === 1 ? parsePaymentId(orderCodes[0]) : null;

  if (paymentIds.length === 1 && parsedPaymentId === null) return null;
  if (orderCodes.length === 1 && parsedOrderCode === null) return null;

  if (parsedPaymentId !== null && parsedOrderCode !== null) {
    return parsedPaymentId === parsedOrderCode ? parsedPaymentId : null;
  }

  return parsedPaymentId ?? parsedOrderCode;
}

function isSubscriptionResponseDto(value: unknown): value is SubscriptionResponseDto {
  if (!value || typeof value !== 'object') return false;
  const rec = value as Record<string, unknown>;
  return (
    typeof rec.id === 'number' &&
    Number.isSafeInteger(rec.id) &&
    rec.id > 0 &&
    typeof rec.membershipPackageId === 'number' &&
    typeof rec.membershipPackageName === 'string' &&
    typeof rec.price === 'number' &&
    typeof rec.startDate === 'string' &&
    typeof rec.endDate === 'string' &&
    typeof rec.status === 'string' &&
    Object.values(SubscriptionStatus).includes(rec.status as SubscriptionStatus) &&
    (rec.remainingSessions === null || typeof rec.remainingSessions === 'number')
  );
}

export function parsePaymentCheckoutState(state: unknown): PaymentCheckoutNavigationState {
  if (!state || typeof state !== 'object') return {};
  const rec = state as Record<string, unknown>;
  const from = rec.from === 'memberships' || rec.from === 'payments' ? rec.from : undefined;
  const subscription = isSubscriptionResponseDto(rec.subscription) ? rec.subscription : undefined;
  return { from, subscription };
}
