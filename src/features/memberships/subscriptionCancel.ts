import { SubscriptionStatus } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import type { MemberSubscription } from '@/features/memberships/types';

/**
 * Hủy gói chờ thanh toán — `POST /api/v1/subscriptions/{id}/cancel` (BE b32d263,
 * `MemberSubscriptionService.cancelPendingSubscription`).
 *
 * Quyền: MEMBER (chỉ gói của mình, gói người khác trả 404), MANAGER, RECEPTIONIST; COACH bị 403.
 * Màn Gói tập chỉ dựng panel cho đúng ba vai trò này nên FE chỉ cần kiểm tra trạng thái.
 * Trạng thái: chỉ `PENDING_PAYMENT`. BE còn từ chối (409) khi gói đã có giao dịch PAID hoặc
 * RECONCILIATION_REQUIRED; FE không thấy danh sách giao dịch ở module này nên để BE quyết định và việt hóa lỗi.
 */
export function canCancelPendingSubscription(
  subscription: Pick<MemberSubscription, 'status'>,
): boolean {
  return subscription.status === SubscriptionStatus.PENDING_PAYMENT;
}

export const SUBSCRIPTION_CANCEL_NETWORK_ERROR =
  'Mất kết nối tới máy chủ. Kiểm tra mạng rồi thử lại.';
export const SUBSCRIPTION_CANCEL_GENERIC_ERROR = 'Không thể hủy gói đăng ký. Vui lòng thử lại.';

const MESSAGE_RULES: readonly [RegExp, string][] = [
  [
    /only pending-payment subscriptions can be cancelled/i,
    'Gói này không còn ở trạng thái chờ thanh toán nên không thể hủy. Dữ liệu đã được làm mới, hãy kiểm tra lại.',
  ],
  [
    /already has a paid payment/i,
    'Gói này đã có khoản thanh toán thành công nên không thể hủy. Dữ liệu đã được làm mới.',
  ],
  [
    /requires gateway reconciliation/i,
    'Gói này có giao dịch đang chờ đối soát nên chưa thể hủy. Đừng thanh toán lại, hãy liên hệ quầy lễ tân.',
  ],
  [/subscription.*not found|resource.*not found/i, 'Không tìm thấy gói đăng ký này.'],
];

const STATUS_FALLBACKS: Record<number, string> = {
  401: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  403: 'Bạn không có quyền hủy gói đăng ký này.',
  404: 'Không tìm thấy gói đăng ký này.',
  409: 'Trạng thái gói đã thay đổi. Dữ liệu đã được làm mới, hãy kiểm tra lại.',
  429: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.',
  503: 'Dịch vụ tạm thời không khả dụng. Vui lòng thử lại sau.',
};

const VIETNAMESE_CHARS = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

/** Lỗi do mất mạng/timeout (không có phản hồi HTTP): có thể thử lại ngay, dữ liệu chưa đổi. */
export function isSubscriptionCancelNetworkFailure(error: unknown): boolean {
  if (error instanceof ApiClientError) {
    return (
      !Number.isInteger(error.code) ||
      error.code <= 0 ||
      /network error|timeout of/i.test(error.message)
    );
  }
  return error instanceof TypeError;
}

/**
 * Lỗi mà trạng thái gói/giao dịch đã đổi (404, 409): không thể "thử lại" cùng một thao tác,
 * cần đóng hộp thoại và hiển thị dữ liệu mới.
 */
export function isSubscriptionCancelStateConflict(error: unknown): boolean {
  return error instanceof ApiClientError && (error.code === 404 || error.code === 409);
}

/** Việt hóa lỗi của API hủy gói (BE trả tiếng Anh). Không để lộ chuỗi tiếng Anh thô. */
export function localizeSubscriptionCancelError(error: unknown): string {
  if (isSubscriptionCancelNetworkFailure(error)) return SUBSCRIPTION_CANCEL_NETWORK_ERROR;
  if (error instanceof ApiClientError) {
    const matched = MESSAGE_RULES.find(([pattern]) => pattern.test(error.message));
    if (matched) return matched[1];
    if (VIETNAMESE_CHARS.test(error.message)) return error.message;
    return STATUS_FALLBACKS[error.code] ?? SUBSCRIPTION_CANCEL_GENERIC_ERROR;
  }
  return SUBSCRIPTION_CANCEL_GENERIC_ERROR;
}
