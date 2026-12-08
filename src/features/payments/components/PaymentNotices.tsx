import { AlertTriangle, FlaskConical } from 'lucide-react';
import { USE_MOCK_API } from '@/shared/api/httpClient';

/** Báo cho người xem biết màn này đang dùng dữ liệu mock (BE dev chưa có API thanh toán). */
export function MockDataNotice() {
  if (!USE_MOCK_API) return null;
  return (
    <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        Đang dùng <strong>dữ liệu mock</strong>: BE nhánh dev chưa có API thanh toán / PayOS. Trạng
        thái “Đã hủy (mock)” và “Hết hạn (mock)” chỉ là mô phỏng giao diện.
      </span>
    </div>
  );
}

export function PaymentsUnavailable() {
  return (
    <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-5" role="status">
      <h1 className="font-semibold text-slate-900">Thanh toán chưa khả dụng</h1>
      <p className="text-sm text-slate-600">Giao diện thanh toán chưa tích hợp API.</p>
    </section>
  );
}

/** Hiện lỗi tải dữ liệu hoặc thao tác thanh toán. */
export function PaymentErrorState({ error }: { error: Error }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{error.message}</span>
    </div>
  );
}

/** Nhãn nhỏ gắn cạnh nút chưa có API (xuất Excel, hóa đơn PDF). */
export function NotSupportedTag() {
  return (
    <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
      Chưa hỗ trợ
    </span>
  );
}
