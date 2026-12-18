import { PaymentMethod, PaymentStatus, SubscriptionStatus } from '@/shared/constants/enums';
import { parsePaymentId } from '@/shared/constants/routes';
import type {
  MemberPaymentRecord,
  PaymentCheckoutNavigationState,
  PaymentProvider,
  SubscriptionResponseDto,
} from '@/features/payments/types';

export type OnlineGatewayKind = PaymentProvider | 'UNKNOWN';

const PAYOS_CHECKOUT_HOST = 'pay.payos.vn';
const SEPAY_QR_HOST = 'qr.sepay.vn';
const VNPAY_CHECKOUT_HOST = 'sandbox.vnpaytest.vn';
const VNPAY_TXN_REF_PATTERN = /^VNP\d{13}[0-9A-F]{8}$/;

function checkoutGateway(rawUrl: string | null | undefined): PaymentProvider | null {
  if (!rawUrl) return null;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (parsed.username || parsed.password) return null;
  if (parsed.protocol === 'https:' && !parsed.port) {
    if (parsed.hostname === PAYOS_CHECKOUT_HOST) return 'PAYOS';
    if (parsed.hostname === SEPAY_QR_HOST) return 'SEPAY';
    if (parsed.hostname === VNPAY_CHECKOUT_HOST) return 'VNPAY';
  }

  const allowLocalHttp = import.meta.env.DEV || import.meta.env.MODE === 'test';
  if (
    allowLocalHttp &&
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
    parsed.pathname.startsWith('/payos-checkout/')
  ) {
    return 'PAYOS';
  }
  return null;
}

export function isSafeCheckoutUrl(
  rawUrl: string | null | undefined,
  expectedGateway?: PaymentProvider,
): boolean {
  const detected = checkoutGateway(rawUrl);
  if (expectedGateway) return detected === expectedGateway;
  return detected === 'PAYOS' || detected === 'SEPAY';
}

export function detectOnlineGateway(
  payment: Pick<
    MemberPaymentRecord,
    'method' | 'provider' | 'checkoutUrl' | 'transactionReference'
  >,
): OnlineGatewayKind | null {
  if (payment.method !== PaymentMethod.ONLINE) return null;
  if (
    payment.provider === 'PAYOS' ||
    payment.provider === 'SEPAY' ||
    payment.provider === 'VNPAY'
  ) {
    return payment.provider;
  }
  if (payment.transactionReference && VNPAY_TXN_REF_PATTERN.test(payment.transactionReference)) {
    return 'VNPAY';
  }
  return checkoutGateway(payment.checkoutUrl) ?? 'UNKNOWN';
}

export function getRealPaymentMethodLabel(
  payment: Pick<
    MemberPaymentRecord,
    'method' | 'provider' | 'checkoutUrl' | 'transactionReference'
  >,
): string {
  if (payment.method === PaymentMethod.CASH) return 'Tiền mặt';
  if (payment.method === PaymentMethod.BANK_TRANSFER) return 'Chuyển khoản';
  const gateway = detectOnlineGateway(payment);
  if (gateway === 'SEPAY') return 'SePay VietQR';
  if (gateway === 'PAYOS') return 'PayOS';
  if (gateway === 'VNPAY') return 'VNPAY';
  return 'Trực tuyến (Online)';
}

/**
 * Chiến lược idempotencyKey cho PayOS checkout:
 * - Xác định theo (subscriptionId, attempt) dựa trên số lượt ONLINE đã FAILED của subscription.
 * - Cùng một subscription đang chờ thanh toán → F5, double-click, mở nhiều tab hoặc retry sau 502/timeout
 *   đều gửi chính xác CÙNG một idempotencyKey để BE replay/recover thay vì trả 409 hoặc tạo đơn trùng.
 * - Giữ số lượt cũ trong công thức để có thể tìm lại key của các giao dịch đang chờ.
 */
export function buildPayosIdempotencyKey(
  subscriptionId: number,
  paymentsForSubscription: readonly Pick<MemberPaymentRecord, 'method' | 'status'>[],
): string {
  const failedOnlineCount = paymentsForSubscription.filter(
    (p) => p.method === PaymentMethod.ONLINE && p.status === PaymentStatus.FAILED,
  ).length;
  return `payos-sub-${subscriptionId}-attempt-${failedOnlineCount + 1}`;
}

/**
 * Tìm giao dịch đang ở trạng thái RECONCILIATION_REQUIRED cho gói đăng ký.
 * Khi tồn tại giao dịch này, mọi hành động tạo PayOS mới hay thu tại quầy đều bị chặn tuyệt đối.
 */
export function findReconciliationPayment<
  T extends Pick<MemberPaymentRecord, 'id' | 'status' | 'createdAt'>,
>(paymentsForSubscription: readonly T[]): T | null {
  const items = paymentsForSubscription.filter(
    (p) => p.status === PaymentStatus.RECONCILIATION_REQUIRED,
  );
  if (items.length === 0) return null;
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
 * Chặn tạo lượt PayOS mới nếu gói đăng ký có giao dịch ONLINE FAILED mà BE chưa xác nhận
 * `canRetryOnline === true` (bảo toàn an toàn ngược nếu payload cũ không có cờ này).
 *
 * BE 9dbbe9a / 2885b04 chỉ bật `canRetryOnline = true` khi giao dịch không cần đối soát
 * và cổng thanh toán đã xác nhận đóng liên kết cũ (CANCELLED/EXPIRED).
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
  if (failedOnline.length === 0) return null;
  return failedOnline.reduce((latest, current) => {
    const latestMs = Date.parse(latest.createdAt);
    const currentMs = Date.parse(current.createdAt);
    if (Number.isFinite(currentMs) && Number.isFinite(latestMs) && currentMs !== latestMs) {
      return currentMs > latestMs ? current : latest;
    }
    return current.id > latest.id ? current : latest;
  });
}

/**
 * Đánh giá xem gói PENDING_PAYMENT có đủ điều kiện thu tại quầy hay bị chặn bởi
 * giao dịch online đang chờ / cần đối soát / chưa có cờ `canPayOffline = true` từ BE.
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

export interface PayosRecoveryMarker {
  memberId: number;
  subscriptionId: number;
  idempotencyKey: string;
  paymentId?: number;
}

function getRecoveryMarkerKey(memberId: number, subscriptionId: number): string {
  return `scms-payos-recovery:${memberId}:${subscriptionId}`;
}

/**
 * Đánh dấu phiên khôi phục 502 do chính PayOS checkout vừa khởi tạo trong tab hiện tại
 * (chỉ lưu ID số và idempotencyKey trong sessionStorage, không lưu token hay dữ liệu nhạy cảm).
 * Nhờ đó phân biệt được giao dịch PENDING chưa có checkoutUrl do PayOS 502 tạo ra
 * với giao dịch ONLINE lịch sử không rõ provider.
 */
export function readPayosRecoveryMarker(
  memberId: number,
  subscriptionId: number,
): PayosRecoveryMarker | null {
  try {
    const raw = window.sessionStorage.getItem(getRecoveryMarkerKey(memberId, subscriptionId));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const rec = parsed as Record<string, unknown>;
    if (
      rec.memberId !== memberId ||
      rec.subscriptionId !== subscriptionId ||
      typeof rec.idempotencyKey !== 'string' ||
      !rec.idempotencyKey.trim()
    ) {
      return null;
    }
    const paymentId =
      typeof rec.paymentId === 'number' && Number.isSafeInteger(rec.paymentId) && rec.paymentId > 0
        ? rec.paymentId
        : undefined;
    return { memberId, subscriptionId, idempotencyKey: rec.idempotencyKey, paymentId };
  } catch {
    return null;
  }
}

export function writePayosRecoveryMarker(marker: PayosRecoveryMarker): void {
  try {
    window.sessionStorage.setItem(
      getRecoveryMarkerKey(marker.memberId, marker.subscriptionId),
      JSON.stringify(marker),
    );
  } catch {
    // Bỏ qua nếu trình duyệt chặn sessionStorage; state bộ nhớ vẫn giữ trong cùng phiên.
  }
}

export function clearPayosRecoveryMarker(memberId: number, subscriptionId: number): void {
  try {
    window.sessionStorage.removeItem(getRecoveryMarkerKey(memberId, subscriptionId));
  } catch {
    // Bỏ qua lỗi storage.
  }
}

export function isOwnedPayos502RecoveryPayment(
  payment: Pick<
    MemberPaymentRecord,
    | 'id'
    | 'subscriptionId'
    | 'method'
    | 'provider'
    | 'status'
    | 'checkoutUrl'
    | 'transactionReference'
  >,
  marker: PayosRecoveryMarker | null,
): boolean {
  if (!marker || payment.provider === 'VNPAY') return false;
  if (payment.subscriptionId !== marker.subscriptionId) return false;
  if (payment.method !== PaymentMethod.ONLINE || payment.status !== PaymentStatus.PENDING) {
    return false;
  }
  // Khi PayOS 502 trong PaymentTransactionService.createOrRecoverCheckout, BE giữ Payment PENDING
  // với checkoutUrl=null và transactionReference=null. Nếu payment đã có link/reference lạ thì KHÔNG coi là 502 recovery.
  if (payment.checkoutUrl !== null || payment.transactionReference !== null) {
    return false;
  }
  if (marker.paymentId !== undefined && marker.paymentId !== payment.id) {
    return false;
  }
  return true;
}

/**
 * Trích xuất paymentId từ query string callback (/payments/return, /payments/cancel).
 * - Hỗ trợ cả ?paymentId=<id> (link nội bộ / mock) và ?orderCode=<id> (PayOS redirect thật, vì BE đặt orderCode = payment.id).
 * - Từ chối nếu tham số bị lặp, sai định dạng, hoặc cả paymentId và orderCode cùng xuất hiện nhưng khác nhau.
 * - Không bao giờ đọc hay tin status/code/cancel trên query URL (BR14).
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
