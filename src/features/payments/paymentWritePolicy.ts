// BE dev 379f548: offline replay can return 409 during a concurrent request and
// neither FAILED nor cancelledAt proves the gateway link is closed.
export const realPaymentWrites = {
  offline: false,
  cancelPayos: false,
} as const satisfies Record<string, boolean>;

export const COUNTER_PAYMENT_LOCKED =
  'Tạm khóa ghi nhận tại quầy. Hệ thống chưa bảo đảm đối soát khi có giao dịch trực tuyến hoặc yêu cầu trùng.';
export const PAYOS_CANCEL_LOCKED =
  'Tạm khóa xác nhận hủy cho đến khi hệ thống có thể xác minh liên kết đã đóng trên PayOS.';
