import { ApiClientError } from '@/shared/types/api';

/**
 * Việt hóa thông báo lỗi thanh toán từ BE (BE trả tiếng Anh, xem PaymentService /
 * PaymentTransactionService tại commit 606dabc). So khớp theo nội dung thông báo gốc trước,
 * sau đó mới theo mã HTTP, để người dùng không bao giờ thấy chuỗi tiếng Anh thô.
 */
const MESSAGE_RULES: readonly [RegExp, string][] = [
  [
    /SePay is not fully configured/i,
    'Cổng thanh toán VietQR (SePay) chưa được cấu hình trên máy chủ. Vui lòng thanh toán tại quầy lễ tân hoặc liên hệ nhân viên trung tâm.',
  ],
  [
    /pending payment already exists/i,
    'Gói đăng ký này đã có một phiên thanh toán đang chờ. Hãy kiểm tra lại trạng thái trước khi tạo mã QR mới.',
  ],
  [
    /requires gateway reconciliation/i,
    'Gói đăng ký này có giao dịch đang chờ đối soát. Vui lòng không thanh toán lại, hãy liên hệ quầy lễ tân.',
  ],
  [/already has a paid payment/i, 'Gói đăng ký này đã được thanh toán.'],
  [
    /not awaiting payment/i,
    'Gói đăng ký không còn ở trạng thái chờ thanh toán. Hãy tải lại trang để xem trạng thái mới nhất.',
  ],
  [
    /idempotency key was already used/i,
    'Yêu cầu thanh toán này đã được dùng cho một giao dịch khác. Hãy tải lại trang rồi thử lại.',
  ],
  [
    /only pending payments can be cancelled/i,
    'Chỉ có thể hủy giao dịch đang chờ thanh toán. Trạng thái giao dịch có thể đã thay đổi, hãy kiểm tra lại.',
  ],
  [
    /checkout status is unresolved/i,
    'Chưa xác nhận được phiên thanh toán. Không thanh toán lại cho đến khi đối soát xong.',
  ],
  [/offline payments must use/i, 'Chỉ ghi nhận tiền mặt hoặc chuyển khoản tại quầy.'],
  [/^payment\b.*not found|resource.*not found/i, 'Không tìm thấy giao dịch thanh toán này.'],
  [/subscription.*not found/i, 'Không tìm thấy gói đăng ký này.'],
  [/cancellation reason must not exceed/i, 'Lý do hủy tối đa 500 ký tự.'],
  [
    /network error|failed to fetch|timeout of \d+ms exceeded/i,
    'Mất kết nối tới máy chủ. Kiểm tra mạng rồi thử lại.',
  ],
];

const STATUS_FALLBACKS: Record<number, string> = {
  400: 'Dữ liệu thanh toán không hợp lệ.',
  401: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  403: 'Bạn không có quyền thực hiện thao tác thanh toán này.',
  404: 'Không tìm thấy giao dịch thanh toán này.',
  409: 'Trạng thái thanh toán đã thay đổi. Hãy kiểm tra lại trước khi thao tác tiếp.',
  429: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.',
  502: 'Chưa xác nhận được phiên thanh toán với cổng VietQR. Hãy thử lại bằng cùng mã yêu cầu.',
  503: 'Dịch vụ thanh toán tạm thời không khả dụng. Vui lòng thử lại sau hoặc thanh toán tại quầy.',
  504: 'Máy chủ phản hồi quá lâu. Hãy kiểm tra trạng thái trước khi thử lại.',
};

export const NETWORK_ERROR_MESSAGE = 'Mất kết nối tới máy chủ. Kiểm tra mạng rồi thử lại.';
export const GENERIC_PAYMENT_ERROR = 'Không thể xử lý thanh toán. Vui lòng thử lại.';

const VIETNAMESE_CHARS = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

/** True khi lỗi là mất mạng/timeout (không có phản hồi HTTP từ BE). */
export function isNetworkFailure(error: unknown): boolean {
  if (error instanceof ApiClientError) {
    return (
      !Number.isInteger(error.code) ||
      error.code <= 0 ||
      /network error|timeout of/i.test(error.message)
    );
  }
  return error instanceof TypeError;
}

export function localizePaymentError(error: unknown): string {
  if (isNetworkFailure(error)) return NETWORK_ERROR_MESSAGE;
  if (error instanceof ApiClientError) {
    const matched = MESSAGE_RULES.find(([pattern]) => pattern.test(error.message));
    if (matched) return matched[1];
    // Thông báo BE đã là tiếng Việt (ví dụ từ mock hoặc lỗi nội bộ FE) thì giữ nguyên.
    if (VIETNAMESE_CHARS.test(error.message)) return error.message;
    return STATUS_FALLBACKS[error.code] ?? GENERIC_PAYMENT_ERROR;
  }
  if (error instanceof Error && VIETNAMESE_CHARS.test(error.message)) return error.message;
  return GENERIC_PAYMENT_ERROR;
}

const FAILURE_REASON_RULES: readonly [RegExp, string][] = [
  [/^cancelled$/i, 'Đã hủy phiên thanh toán'],
  [/^payment expired$/i, 'Phiên thanh toán đã hết hạn'],
  [/^subscription cancelled$/i, 'Gói đăng ký đã bị hủy nên phiên thanh toán được đóng'],
  [
    /subscription has another payment requiring reconciliation/i,
    'Gói đăng ký đang có giao dịch khác chờ đối soát',
  ],
  [
    /late sepay confirmation received; refund required/i,
    'Tiền chuyển khoản đến sau khi phiên đã đóng — cần hoàn tiền',
  ],
  [
    /legacy payos payment requires manual reconciliation/i,
    'Giao dịch PayOS cũ cần đối soát thủ công sau khi đổi cổng thanh toán',
  ],
  [/late payos confirmation received/i, 'Tiền đến muộn qua PayOS (cũ) — cần đối soát'],
  [/cancelled on payos/i, 'Đã hủy trên PayOS (cũ)'],
  [/expired on payos/i, 'Hết hạn trên PayOS (cũ)'],
];

/**
 * Việt hóa `failureReason` của BE (tiếng Anh, có thể nối nhiều đoạn bằng " | ").
 * Đoạn nào chưa có mẫu thì giữ nguyên để không làm mất dữ liệu đối soát.
 */
export function localizeFailureReason(reason: string): string {
  return reason
    .split(' | ')
    .map((part) => {
      const trimmed = part.trim();
      return FAILURE_REASON_RULES.find(([pattern]) => pattern.test(trimmed))?.[1] ?? trimmed;
    })
    .join('; ');
}
