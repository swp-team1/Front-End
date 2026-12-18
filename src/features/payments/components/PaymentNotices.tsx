import { AlertTriangle, FlaskConical } from 'lucide-react';
import { USE_MOCK_API } from '@/shared/api/httpClient';

/** Báo cho người xem biết màn này đang dùng dữ liệu mock. */
export function MockDataNotice() {
  if (!USE_MOCK_API) return null;
  return (
    <div className="flex items-start gap-2 rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-sm text-warn">
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        Đang dùng <strong>dữ liệu mock</strong>. Thanh toán VietQR ở đây chỉ là mô phỏng giao diện,
        không có tiền thật và không gọi SePay.
      </span>
    </div>
  );
}

/** Hiện lỗi tải dữ liệu hoặc thao tác thanh toán. */
export function PaymentErrorState({ error }: { error: Error }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-danger/40 bg-danger-soft p-4 text-sm text-danger"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{error.message}</span>
    </div>
  );
}

/** Nhãn nhỏ gắn cạnh nút chưa có API (xuất Excel, hóa đơn PDF). */
export function NotSupportedTag() {
  return (
    <span className="whitespace-nowrap rounded-md bg-raised px-2 py-0.5 text-xs font-medium text-muted">
      Chưa hỗ trợ
    </span>
  );
}
