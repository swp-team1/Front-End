import { PaymentMethod, PaymentStatus } from '@/shared/constants/enums';
import {
  detectOnlineGateway,
  findReconciliationPayment,
  isSubscriptionCancelledPayment,
  resolveSePayTransfer,
  type ParsedSePayCheckout,
} from '@/features/payments/sepayCheckout';
import type { MemberPaymentRecord } from '@/features/payments/types';

/**
 * Trạng thái màn checkout của một gói đăng ký, suy ra thuần từ dữ liệu BE (không có state giả lập):
 * - paid: đã có giao dịch PAID → chuyển sang trang kết quả.
 * - reconciliation: có giao dịch RECONCILIATION_REQUIRED → khóa mọi thao tác trả tiền.
 * - qr: giao dịch ONLINE PENDING của SePay với QR hợp lệ và khớp bản ghi → hiện QR.
 * - unresolved: PENDING của SePay nhưng chưa có checkoutUrl → chỉ được phục hồi bằng cùng idempotencyKey.
 * - blocked: PENDING nhưng không an toàn để trả tiền (cổng cũ/không rõ, URL lạ hoặc lệch dữ liệu).
 * - failed: giao dịch ONLINE gần nhất đã FAILED (hủy / hết hạn / thất bại). `retryable` theo `canRetryOnline` của BE.
 * - ready: chưa có giao dịch online nào → cho phép tạo QR.
 * - unverified: chưa đọc được lịch sử giao dịch/gói của subscription nên KHÔNG được hiện QR hay cho tạo mới
 *   (có thể đang có khoản cần đối soát mà FE chưa biết). `payment` là phiên PENDING đã biết (nếu có).
 */
export type CheckoutView =
  | { kind: 'paid'; payment: MemberPaymentRecord }
  | { kind: 'reconciliation'; payment: MemberPaymentRecord }
  | { kind: 'qr'; payment: MemberPaymentRecord; transfer: ParsedSePayCheckout }
  | { kind: 'unresolved'; payment: MemberPaymentRecord }
  | {
      kind: 'blocked';
      payment: MemberPaymentRecord;
      reason: 'legacy-gateway' | 'unknown-gateway' | 'unsafe-checkout-url';
    }
  | { kind: 'failed'; payment: MemberPaymentRecord; retryable: boolean }
  | { kind: 'unverified'; payment: MemberPaymentRecord | null }
  | { kind: 'ready' };

/** Thứ tự tiến triển của trạng thái: trạng thái đã đóng/đối soát không bao giờ quay lại PENDING. */
const STATUS_RANK: Record<PaymentStatus, number> = {
  [PaymentStatus.PENDING]: 0,
  [PaymentStatus.FAILED]: 1,
  [PaymentStatus.RECONCILIATION_REQUIRED]: 2,
  [PaymentStatus.PAID]: 3,
  [PaymentStatus.REFUNDED]: 4,
};

function rankOf(payment: MemberPaymentRecord): number {
  return STATUS_RANK[payment.status] ?? 0;
}

/**
 * Hai nguồn (danh sách `/payments/me` và chi tiết `/payments/{id}`) được cache độc lập nên có thể lệch nhau
 * theo thứ tự phản hồi. Với cùng một ID, bản ở trạng thái "tiến xa hơn" luôn thắng: bản PENDING cũ
 * không bao giờ ghi đè PAID / RECONCILIATION_REQUIRED / FAILED.
 */
function pickNewer(
  fromList: MemberPaymentRecord,
  tracked: MemberPaymentRecord,
): MemberPaymentRecord {
  return rankOf(fromList) > rankOf(tracked) ? fromList : tracked;
}

/** Hai nguồn đang báo trạng thái khác nhau cho cùng một giao dịch → cần đọc lại cả hai. */
export function hasStatusConflict(
  paymentsForSubscription: readonly MemberPaymentRecord[],
  tracked?: MemberPaymentRecord | null,
): boolean {
  if (!tracked) return false;
  const fromList = paymentsForSubscription.find((p) => p.id === tracked.id);
  return fromList !== undefined && fromList.status !== tracked.status;
}

function newest(items: readonly MemberPaymentRecord[]): MemberPaymentRecord | undefined {
  return [...items].sort((a, b) => {
    const diff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
    return Number.isFinite(diff) && diff !== 0 ? diff : b.id - a.id;
  })[0];
}

/**
 * @param paymentsForSubscription danh sách giao dịch của gói (từ `GET /payments/me`).
 * @param tracked bản ghi mới hơn (poll `GET /payments/{id}` hoặc kết quả POST) sẽ thế chỗ bản trong danh sách.
 */
export function resolveCheckoutView(
  paymentsForSubscription: readonly MemberPaymentRecord[],
  tracked?: MemberPaymentRecord | null,
  options: { historyVerified?: boolean } = {},
): CheckoutView {
  const subscriptionId = paymentsForSubscription[0]?.subscriptionId ?? tracked?.subscriptionId;
  const merged = paymentsForSubscription.filter(
    (p) => p.subscriptionId === subscriptionId && p.id !== tracked?.id,
  );
  if (tracked && tracked.subscriptionId === subscriptionId) {
    const fromList = paymentsForSubscription.find((p) => p.id === tracked.id);
    merged.push(fromList ? pickNewer(fromList, tracked) : tracked);
  }
  const view = resolveMergedView(merged);
  if (options.historyVerified === false) {
    // Chỉ các màn có thể dẫn tới chuyển tiền (QR, lấy lại QR, tạo mới) mới cần chờ xác minh lịch sử.
    if (view.kind === 'qr' || view.kind === 'unresolved') {
      return { kind: 'unverified', payment: view.payment };
    }
    if (view.kind === 'ready') return { kind: 'unverified', payment: null };
  }
  return view;
}

function resolveMergedView(merged: readonly MemberPaymentRecord[]): CheckoutView {
  const paid = newest(merged.filter((p) => p.status === PaymentStatus.PAID));
  if (paid) return { kind: 'paid', payment: paid };

  const reconciliation = findReconciliationPayment(merged);
  if (reconciliation) return { kind: 'reconciliation', payment: reconciliation };

  const pending = newest(
    merged.filter((p) => p.method === PaymentMethod.ONLINE && p.status === PaymentStatus.PENDING),
  );
  if (pending) {
    const gateway = detectOnlineGateway(pending);
    if (gateway === 'LEGACY_PAYOS' || gateway === 'LEGACY_VNPAY') {
      return { kind: 'blocked', payment: pending, reason: 'legacy-gateway' };
    }
    const transfer = resolveSePayTransfer(pending);
    if (transfer) return { kind: 'qr', payment: pending, transfer };
    if (pending.checkoutUrl === null && pending.provider === 'SEPAY') {
      return { kind: 'unresolved', payment: pending };
    }
    return {
      kind: 'blocked',
      payment: pending,
      reason: pending.checkoutUrl !== null ? 'unsafe-checkout-url' : 'unknown-gateway',
    };
  }

  const failed = newest(
    merged.filter((p) => p.method === PaymentMethod.ONLINE && p.status === PaymentStatus.FAILED),
  );
  if (failed) {
    // Gói đã bị hủy thì không còn gì để thanh toán lại, dù cờ `canRetryOnline` của giao dịch vẫn true.
    const retryable = failed.canRetryOnline === true && !isSubscriptionCancelledPayment(failed);
    return { kind: 'failed', payment: failed, retryable };
  }

  return { kind: 'ready' };
}
