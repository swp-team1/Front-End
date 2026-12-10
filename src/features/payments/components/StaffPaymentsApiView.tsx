import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { PaymentMethod, PaymentStatus, UserRole } from '@/shared/constants/enums';
import { formatCurrencyVND, formatDateTimeVN } from '@/shared/utils/format';
import { paymentsApi } from '@/features/payments/api/paymentsApi';
import { PaymentErrorState } from '@/features/payments/components/PaymentNotices';
import { PaymentStatusBadge } from '@/features/payments/components/PaymentStatusBadge';
import { StaffPaymentDetails } from '@/features/payments/components/StaffPaymentDetails';
import { downloadPaymentFile } from '@/features/payments/downloadPaymentFile';
import { useStaffPayments } from '@/features/payments/hooks/usePayments';
import { PAYMENT_METHOD_LABELS, PAYMENT_STATE_META } from '@/features/payments/paymentStatus';
import { getRealPaymentMethodLabel } from '@/features/payments/payosCheckout';
import type { StaffPaymentFilters } from '@/features/payments/types';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700';
const fieldClass =
  'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm ' + focusRing;
const primaryButtonClass =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 ' +
  focusRing;
const buttonClass =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-60 ' +
  focusRing;
const columns = ['Mã', 'Thành viên', 'Số tiền', 'Phương thức', 'Trạng thái', 'Thời gian'];

export function StaffPaymentsApiView({
  viewerId,
  viewerRole = UserRole.MANAGER,
  counterPanel,
}: {
  viewerId: number;
  viewerRole?: UserRole;
  counterPanel?: ReactNode;
}) {
  const [filters, setFilters] = useState<StaffPaymentFilters>({});
  const [filterError, setFilterError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<Error | null>(null);
  const exportRequest = useRef<AbortController | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const query = useStaffPayments(viewerId, filters, page);
  const data = query.isSuccess ? query.data : undefined;

  useEffect(() => {
    if (selectedId !== null) headingRef.current?.focus();
  }, [selectedId]);

  useEffect(() => () => exportRequest.current?.abort(), []);

  function applyFilters(nextFilters: StaffPaymentFilters) {
    setFilters(nextFilters);
    setFilterError(null);
    changePage(0);
    setExportError(null);
  }

  function changePage(nextPage: number) {
    setPage(nextPage);
    setSelectedId(null);
  }

  function submitFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const status = Object.values(PaymentStatus).find((status) => status === values.get('status'));
    const method = Object.values(PaymentMethod).find((method) => method === values.get('method'));
    const rawMemberId = String(values.get('memberId') ?? '').trim();
    const parsedMemberId = rawMemberId ? Number(rawMemberId) : NaN;
    const memberId =
      Number.isSafeInteger(parsedMemberId) && parsedMemberId > 0 ? parsedMemberId : undefined;
    const fromDate = String(values.get('fromDate') ?? '').trim();
    const toDate = String(values.get('toDate') ?? '').trim();
    if (fromDate && toDate && fromDate > toDate) {
      setFilterError('Ngày bắt đầu không được lớn hơn ngày kết thúc.');
      return;
    }
    applyFilters({
      status,
      method,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      memberId,
    });
  }

  function selectPayment(id: number) {
    if (selectedId === id) headingRef.current?.focus();
    setSelectedId(id);
  }

  async function exportExcel() {
    if (exportRequest.current) return;
    const request = new AbortController();
    exportRequest.current = request;
    setIsExporting(true);
    setExportError(null);
    try {
      const file = await paymentsApi.exportStaffPayments(filters, request.signal);
      if (!request.signal.aborted) downloadPaymentFile(file, 'payments.xlsx');
    } catch (error) {
      if (!request.signal.aborted) {
        setExportError(error instanceof Error ? error : new Error('Không thể xuất tệp Excel.'));
      }
    } finally {
      if (exportRequest.current === request) exportRequest.current = null;
      if (!request.signal.aborted) setIsExporting(false);
    }
  }

  return (
    <section className="min-w-0 space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Thanh toán &amp; Hóa đơn</h1>
      {counterPanel}
      <form
        onSubmit={submitFilters}
        onReset={() => applyFilters({})}
        className="grid grid-cols-2 items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex sm:flex-wrap"
      >
        <label className="text-xs font-medium text-slate-700">
          Từ ngày
          <input type="date" name="fromDate" max="9999-12-31" className={fieldClass} />
        </label>
        <label className="text-xs font-medium text-slate-700">
          Đến ngày
          <input type="date" name="toDate" max="9999-12-31" className={fieldClass} />
        </label>
        <label className="text-xs font-medium text-slate-700">
          Trạng thái
          <select name="status" className={fieldClass}>
            <option value="">Tất cả</option>
            {Object.values(PaymentStatus).map((status) => (
              <option key={status} value={status}>
                {PAYMENT_STATE_META[status].label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-700">
          Phương thức
          <select name="method" className={fieldClass}>
            <option value="">Tất cả</option>
            {Object.values(PaymentMethod).map((method) => (
              <option key={method} value={method}>
                {method === PaymentMethod.ONLINE ? 'Trực tuyến' : PAYMENT_METHOD_LABELS[method]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-700 sm:w-28">
          Mã thành viên
          <input
            type="number"
            name="memberId"
            min={1}
            max={Number.MAX_SAFE_INTEGER}
            className={fieldClass}
            inputMode="numeric"
          />
        </label>
        <button type="submit" className={primaryButtonClass}>
          Lọc
        </button>
        <button type="reset" className={buttonClass}>
          Xóa bộ lọc
        </button>
        <button
          type="button"
          className={buttonClass + ' col-span-2 justify-self-start xl:ml-auto'}
          onClick={() => void exportExcel()}
          disabled={!data?.totalElements || isExporting}
        >
          <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
          {isExporting ? 'Đang xuất Excel…' : 'Xuất Excel'}
        </button>
      </form>
      {filterError && (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
        >
          {filterError}
        </p>
      )}
      {exportError && <PaymentErrorState error={exportError} />}

      <div className="grid min-w-0 items-start gap-4 min-[1440px]:grid-cols-[minmax(0,1fr)_320px]">
        <section
          aria-labelledby="staff-payment-list"
          className="min-w-0 rounded-xl border border-slate-200 bg-white"
        >
          <div className="flex flex-wrap justify-between gap-2 px-4 py-3">
            <h2 id="staff-payment-list" className="font-semibold text-slate-900">
              Danh sách giao dịch
            </h2>
            <p aria-live="polite" className="text-sm text-slate-600 tabular-nums">
              {data ? data.totalElements.toLocaleString('vi-VN') + ' giao dịch' : ''}
            </p>
          </div>
          {query.isPending && (
            <p role="status" className="px-4 pb-4 text-sm text-slate-600">
              Đang tải giao dịch…
            </p>
          )}
          {query.error && (
            <div className="space-y-3 px-4 pb-4">
              <PaymentErrorState error={query.error} />
              <button type="button" className={buttonClass} onClick={() => void query.refetch()}>
                Tải lại danh sách
              </button>
            </div>
          )}
          {data && data.items.length === 0 && (
            <p className="px-4 pb-4 text-sm text-slate-600">
              Trang này không có giao dịch phù hợp.
            </p>
          )}
          {data && data.items.length > 0 && (
            <div
              role="region"
              aria-label="Bảng giao dịch"
              tabIndex={0}
              className={'overflow-x-auto ' + focusRing}
            >
              <table
                aria-labelledby="staff-payment-list"
                className="w-full min-w-[680px] text-left text-sm"
              >
                <thead className="bg-slate-50 text-xs text-slate-600">
                  <tr>
                    {columns.map((label) => (
                      <th
                        key={label}
                        scope="col"
                        className={'p-3 font-medium ' + (label === 'Số tiền' ? 'text-right' : '')}
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {data.items.map((payment) => (
                    <tr
                      key={payment.id}
                      className={selectedId === payment.id ? 'bg-emerald-50' : ''}
                    >
                      <td className="px-3">
                        <button
                          type="button"
                          aria-label={'Xem giao dịch #' + payment.id}
                          aria-pressed={selectedId === payment.id}
                          aria-controls="staff-payment-detail"
                          onClick={() => selectPayment(payment.id)}
                          className={
                            'min-h-10 rounded font-semibold text-emerald-800 tabular-nums ' +
                            focusRing
                          }
                        >
                          #{payment.id}
                        </button>
                      </td>
                      <td className="p-3">
                        {payment.memberName ?? (payment.memberId ? '#' + payment.memberId : '—')}
                      </td>
                      <td className="p-3 text-right whitespace-nowrap tabular-nums">
                        {formatCurrencyVND(payment.amount)}
                      </td>
                      <td className="p-3">{getRealPaymentMethodLabel(payment)}</td>
                      <td className="p-3">
                        <PaymentStatusBadge payment={payment} />
                      </td>
                      <td className="p-3 whitespace-nowrap tabular-nums">
                        {formatDateTimeVN(payment.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data && (page > 0 || !data.last) && (
            <nav
              aria-label="Phân trang giao dịch"
              className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 p-3"
            >
              <button
                type="button"
                className={buttonClass}
                disabled={page === 0}
                onClick={() => changePage(page - 1)}
              >
                Trang trước
              </button>
              <span className="px-1 text-sm text-slate-600 tabular-nums">
                Trang {page + 1} / {Math.max(1, data.totalPages)}
              </span>
              <button
                type="button"
                className={buttonClass}
                disabled={data.last}
                onClick={() => changePage(page + 1)}
              >
                Trang sau
              </button>
            </nav>
          )}
        </section>
        <aside
          id="staff-payment-detail"
          aria-labelledby="staff-payment-detail-heading"
          className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4"
        >
          <h2
            id="staff-payment-detail-heading"
            ref={headingRef}
            tabIndex={-1}
            className={'rounded font-semibold text-slate-900 tabular-nums ' + focusRing}
          >
            Chi tiết giao dịch{selectedId !== null ? ' #' + selectedId : ''}
          </h2>
          {selectedId === null ? (
            <p className="text-sm text-slate-600">Chọn một mã giao dịch trong bảng.</p>
          ) : (
            <StaffPaymentDetails
              key={selectedId}
              viewerId={viewerId}
              viewerRole={viewerRole}
              paymentId={selectedId}
            />
          )}
        </aside>
      </div>
    </section>
  );
}
