// BE dev 606dabc (SePay VietQR) — hợp đồng ghi:
// - POST /payments/online/checkout: idempotent theo `idempotencyKey`; 201 khi có QR, 202 khi chưa xác nhận.
// - POST /payments/{id}/cancel: chỉ hủy được giao dịch PENDING, đóng ngay thành FAILED (+ cancelledAt).
//   SePay không có link để hủy phía cổng, nên tiền chuyển muộn sẽ do BE chuyển sang RECONCILIATION_REQUIRED.
// - POST /payments/offline: chặn khi có giao dịch PENDING / RECONCILIATION_REQUIRED cùng gói.
// Quyền thu tại quầy trên FE vẫn khóa chặt chỉ dành cho RECEPTIONIST theo BR29 (không mở cho MANAGER).
export const realPaymentWrites = {
  offline: true,
  cancelSepay: true,
} as const satisfies Record<string, boolean>;

export const COUNTER_PAYMENT_LOCKED =
  'Tạm khóa ghi nhận tại quầy. Hệ thống chưa bảo đảm đối soát khi có giao dịch trực tuyến hoặc yêu cầu trùng.';
export const SEPAY_CANCEL_LOCKED = 'Tạm khóa hủy phiên thanh toán VietQR trên hệ thống này.';
