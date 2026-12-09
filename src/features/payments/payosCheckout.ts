import { PaymentMethod, PaymentStatus, SubscriptionStatus } from '@/shared/constants/enums';
import { parsePaymentId } from '@/shared/constants/routes';
import type {
  MemberPaymentRecord,
  PaymentCheckoutNavigationState,
  SubscriptionResponseDto,
} from '@/features/payments/types';

export type OnlineGatewayKind = 'PAYOS' | 'VNPAY' | 'UNKNOWN';

const VNPAY_HOST_PATTERN = /(^|\.)vnpay(test)?\.vn$/i;
const PAYOS_HOST_PATTERN = /(^|\.)payos\.vn$/i;
const VNPAY_TXN_REF_PATTERN = /^VNP\d{13}[0-9A-F]{8}$/;

/**
 * Xác thực checkoutUrl trước khi điều hướng trình duyệt:
 * - Chặn mọi scheme nguy hiểm (javascript:, data:, vbscript:, file:, URL có user/password).
 * - Chỉ cho phép https:// ở mọi môi trường.
 * - Chỉ cho phép http:// với localhost / 127.0.0.1 khi chạy dev/test (phục vụ mock gateway cục bộ).
 */
export function isSafeCheckoutUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || !rawUrl.trim()) return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }

  if (parsed.username || parsed.password) return false;
  if (parsed.protocol === 'https:') return Boolean(parsed.hostname);

  const allowLocalHttp = import.meta.env.DEV || import.meta.env.MODE === 'test';
  if (
    allowLocalHttp &&
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
  ) {
    return true;
  }

  return false;
}

/**
 * Phân biệt cổng thanh toán của giao dịch ONLINE ở chế độ API thật.
 * Lưu ý contract BE: PaymentResponse chưa có trường provider/gateway riêng nên FE
 * chỉ gắn nhãn PayOS/VNPAY khi có dấu hiệu rõ ràng từ checkoutUrl hoặc transactionReference;
 * mọi trường hợp còn lại trả UNKNOWN để không mặc định sai tất cả ONLINE là PayOS.
 */
export function detectOnlineGateway(
  payment: Pick<MemberPaymentRecord, 'method' | 'checkoutUrl' | 'transactionReference'>,
): OnlineGatewayKind | null {
  if (payment.method !== PaymentMethod.ONLINE) return null;

  if (payment.transactionReference && VNPAY_TXN_REF_PATTERN.test(payment.transactionReference)) {
    return 'VNPAY';
  }

  if (payment.checkoutUrl) {
    try {
      const parsed = new URL(payment.checkoutUrl);
      if (VNPAY_HOST_PATTERN.test(parsed.hostname) || parsed.searchParams.has('vnp_TxnRef')) {
        return 'VNPAY';
      }
      if (
        PAYOS_HOST_PATTERN.test(parsed.hostname) ||
        ((parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
          parsed.pathname.includes('payos'))
      ) {
        return 'PAYOS';
      }
    } catch {
      return 'UNKNOWN';
    }
  }

  return 'UNKNOWN';
}

export function getRealPaymentMethodLabel(
  payment: Pick<MemberPaymentRecord, 'method' | 'checkoutUrl' | 'transactionReference'>,
): string {
  if (payment.method === PaymentMethod.CASH) return 'Tiền mặt';
  if (payment.method === PaymentMethod.BANK_TRANSFER) return 'Chuyển khoản';
  const gateway = detectOnlineGateway(payment);
  if (gateway === 'PAYOS') return 'PayOS';
  if (gateway === 'VNPAY') return 'VNPAY';
  return 'Trực tuyến (Online)';
}

/**
 * Chiến lược idempotencyKey cho PayOS checkout:
 * - Xác định theo (subscriptionId, attempt) dựa trên số lượt ONLINE đã FAILED của subscription.
 * - Cùng một subscription đang chờ thanh toán → F5, double-click, mở nhiều tab hoặc retry sau 502/timeout
 *   đều gửi chính xác CÙNG một idempotencyKey để BE replay/recover thay vì trả 409 hoặc tạo đơn trùng.
 * - Khi lượt trước chuyển sang FAILED, attempt tăng thêm 1 để tạo giao dịch mới hợp lệ.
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
 * Chặn tạo lượt PayOS mới nếu gói đăng ký đã có giao dịch ONLINE ở trạng thái FAILED.
 *
 * Lý do an toàn với BE d2f6a39:
 * - PayosGateway.createCheckout() không gửi `expiredAt` lên PayOS nên link PayOS cũ không tự hết hạn trên cổng.
 * - PaymentService.cancelPendingPayment() và cron expirePendingPayments() chỉ đổi DB nội bộ sang FAILED,
 *   không gọi API hủy link trên PayOS.
 * - PaymentTransactionService.processPayosWebhook() chỉ chặn replay khi `status == PAID`, chưa chặn
 *   webhook thành công đến trễ cho giao dịch đã FAILED.
 * Nếu FE cho tạo link PayOS thứ hai, hội viên có nguy cơ thanh toán trùng 2 lần (duplicate payment).
 */
export function findBlockingFailedOnlinePayment<
  T extends Pick<MemberPaymentRecord, 'id' | 'method' | 'status' | 'createdAt'>,
>(paymentsForSubscription: readonly T[]): T | null {
  const failedOnline = paymentsForSubscription.filter(
    (p) => p.method === PaymentMethod.ONLINE && p.status === PaymentStatus.FAILED,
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
    'id' | 'subscriptionId' | 'method' | 'status' | 'checkoutUrl' | 'transactionReference'
  >,
  marker: PayosRecoveryMarker | null,
): boolean {
  if (!marker) return false;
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
