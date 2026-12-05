import { useMemo, useState } from 'react';
import { FileSpreadsheet, Printer } from 'lucide-react';
import { PaymentStatus, type PaymentMethod } from '@/shared/constants/enums';
import { formatCurrencyVND, formatDateTimeVN, toDateKeyVN } from '@/shared/utils/format';
import { cn } from '@/shared/utils/cn';
import { usePaymentsList } from '@/features/payments/hooks/usePayments';
import {
  FILTERABLE_PAYMENT_STATES,
  getPaymentDisplayState,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATE_META,
  type PaymentDisplayState,
  summarizePayments,
  SUPPORTED_PAYMENT_METHODS,
} from '@/features/payments/paymentStatus';
import { PaymentStatusBadge } from '@/features/payments/components/PaymentStatusBadge';
import {
  MockDataNotice,
  NotSupportedTag,
  PaymentErrorState,
} from '@/features/payments/components/PaymentNotices';
import type { PaymentItem } from '@/features/payments/types';

const selectClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700';

/** Màn "Thanh toán & Giao dịch" cho Manager và Lễ tân (theo bố cục Figma). */
export function TransactionsView() {
  const [date, setDate] = useState(() => toDateKeyVN()); // mặc định: hôm nay
  const [method, setMethod] = useState<PaymentMethod | ''>('');
  const [status, setStatus] = useState<PaymentDisplayState | ''>('');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  // Ô lọc để trống = không gửi tham số đó
  const paymentsQuery = usePaymentsList({
    date: date || undefined,
    method: method || undefined,
    status: status || undefined,
  });
  const payments = useMemo(() => paymentsQuery.data ?? [], [paymentsQuery.data]);
  const summary = useMemo(() => summarizePayments(payments), [payments]);
  const selected = payments.find((p) => p.id === selectedId) ?? payments[0] ?? null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Thanh toán & Giao dịch PayOS</h1>
        <p className="mt-1 text-sm text-slate-600">
          Theo dõi thanh toán tiền mặt tại quầy và thanh toán online qua PayOS.
        </p>
      </div>

      <MockDataNotice />

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <label className="space-y-1 text-xs font-medium text-slate-600">
          <span className="block">Ngày tạo</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={selectClass}
          />
        </label>
        <label className="space-y-1 text-xs font-medium text-slate-600">
          <span className="block">Trạng thái</span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as PaymentDisplayState | '')}
            className={selectClass}
          >
            <option value="">Tất cả</option>
            {FILTERABLE_PAYMENT_STATES.map((state) => (
              <option key={state} value={state}>
                {PAYMENT_STATE_META[state].label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs font-medium text-slate-600">
          <span className="block">Phương thức</span>
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod | '')}
            className={selectClass}
          >
            <option value="">Tất cả</option>
            {SUPPORTED_PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_METHOD_LABELS[m]}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled
          title="BE chưa có API xuất Excel"
          className="ml-auto inline-flex cursor-not-allowed items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-400"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Xuất Excel
          <NotSupportedTag />
        </button>
      </div>

      {paymentsQuery.error ? (
        <PaymentErrorState error={paymentsQuery.error} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <SummaryCard label="Đã thu" value={formatCurrencyVND(summary.totalCollected)} />
            <SummaryCard label="PayOS đã xác nhận" value={String(summary.onlinePaidCount)} />
            <SummaryCard label="Đang chờ thanh toán" value={String(summary.pendingCount)} />
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <h2 className="font-semibold text-slate-900">Danh sách giao dịch</h2>
                <span className="text-sm text-slate-500">{payments.length} giao dịch</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-2 font-medium">Mã</th>
                      <th className="px-4 py-2 font-medium">Thành viên</th>
                      <th className="px-4 py-2 font-medium">Gói</th>
                      <th className="px-4 py-2 text-right font-medium">Số tiền</th>
                      <th className="px-4 py-2 font-medium">Phương thức</th>
                      <th className="px-4 py-2 font-medium">Trạng thái</th>
                      <th className="px-4 py-2 font-medium">Thời gian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paymentsQuery.isPending && (
                      <tr>
                        <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                          Đang tải…
                        </td>
                      </tr>
                    )}
                    {!paymentsQuery.isPending && payments.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                          Không có giao dịch phù hợp bộ lọc.
                        </td>
                      </tr>
                    )}
                    {payments.map((payment) => (
                      <tr
                        key={payment.id}
                        className={cn(
                          'hover:bg-slate-50',
                          selected?.id === payment.id && 'bg-emerald-50/60',
                        )}
                      >
                        <td className="px-4 py-3 font-medium">
                          <button
                            type="button"
                            onClick={() => setSelectedId(payment.id)}
                            aria-label={`Xem giao dịch #${payment.id}`}
                            aria-pressed={selected?.id === payment.id}
                            className="rounded text-emerald-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                          >
                            #{payment.id}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-slate-900">{payment.memberName}</td>
                        <td className="px-4 py-3 text-slate-600">{payment.packageName}</td>
                        <td className="px-4 py-3 text-right text-slate-900 tabular-nums">
                          {formatCurrencyVND(payment.amount)}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {PAYMENT_METHOD_LABELS[payment.method]}
                        </td>
                        <td className="px-4 py-3">
                          <PaymentStatusBadge payment={payment} />
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {formatDateTimeVN(payment.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {selected && <TransactionDetail payment={selected} />}
          </div>
        </>
      )}
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{value}</p>
    </div>
  );
}

function TransactionDetail({ payment }: { payment: PaymentItem }) {
  return (
    <aside className="h-fit space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Chi tiết giao dịch
          </p>
          <p className="mt-1 text-lg font-semibold text-slate-900">#{payment.id}</p>
        </div>
        <PaymentStatusBadge payment={payment} />
      </div>

      <dl className="space-y-2 rounded-lg bg-slate-50 p-3 text-sm tabular-nums">
        <DetailRow label="Thành viên" value={`${payment.memberName} (#${payment.memberId})`} />
        <DetailRow label="Gói" value={payment.packageName} />
        <DetailRow label="Số tiền" value={formatCurrencyVND(payment.amount)} />
        <DetailRow label="Phương thức" value={PAYMENT_METHOD_LABELS[payment.method]} />
        <DetailRow label="Tạo lúc" value={formatDateTimeVN(payment.createdAt)} />
        <DetailRow
          label="Thanh toán lúc"
          value={payment.paidAt ? formatDateTimeVN(payment.paidAt) : '—'}
        />
        {payment.receivedByName && (
          <DetailRow label="Người nhận tiền" value={payment.receivedByName} />
        )}
      </dl>

      {payment.orderCode && (
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Thông tin PayOS
          </p>
          <dl className="space-y-2 rounded-lg border border-slate-200 p-3 text-sm">
            <DetailRow label="Mã đơn PayOS" value={payment.orderCode} />
            <DetailRow label="Mã giao dịch" value={payment.transactionReference ?? '—'} />
          </dl>
        </div>
      )}

      {getPaymentDisplayState(payment) === PaymentStatus.PAID && (
        <button
          type="button"
          disabled
          className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-slate-200 py-2.5 text-sm text-slate-400"
        >
          <Printer className="h-4 w-4" />
          In / tải hóa đơn
          <NotSupportedTag />
        </button>
      )}
    </aside>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right text-slate-900">{value}</dd>
    </div>
  );
}
