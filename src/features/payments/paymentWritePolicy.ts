// BE dev 9dbbe9a (gồm 2885b04) đã bổ sung:
// - PaymentStatus.RECONCILIATION_REQUIRED, canRetryOnline, canPayOffline, HTTP 202 Accepted
// - Xác minh đóng link PayOS (CANCELLED/ALREADY_CLOSED) trước khi đánh dấu FAILED
// - AuditLog RECORD_OFFLINE_PAYMENT và chặn thu tại quầy khi có PENDING hoặc RECONCILIATION_REQUIRED
// Quyền thu tại quầy trên FE vẫn khóa chặt chỉ dành cho RECEPTIONIST theo BR29 (không mở cho MANAGER).
export const realPaymentWrites = {
  offline: true,
  cancelPayos: true,
} as const satisfies Record<string, boolean>;

export const COUNTER_PAYMENT_LOCKED =
  'Tạm khóa ghi nhận tại quầy. Hệ thống chưa bảo đảm đối soát khi có giao dịch trực tuyến hoặc yêu cầu trùng.';
export const PAYOS_CANCEL_LOCKED =
  'Tạm khóa xác nhận hủy cho đến khi hệ thống có thể xác minh liên kết đã đóng trên PayOS.';
