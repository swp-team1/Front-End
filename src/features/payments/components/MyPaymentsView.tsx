import { Link } from 'react-router-dom';
import { paymentCheckoutPath } from '@/shared/constants/routes';
import { PaymentStatus } from '@/shared/constants/enums';
import { formatCurrencyVND, formatDateTimeVN } from '@/shared/utils/format';
import { useMyPayments } from '@/features/payments/hooks/usePayments';
import {
  canContinueCheckout,
  getPaymentDisplayState,
  PAYMENT_METHOD_LABELS,
} from '@/features/payments/paymentStatus';
import { PaymentStatusBadge } from '@/features/payments/components/PaymentStatusBadge';
import {
  MockDataNotice,
  NotSupportedTag,
  PaymentErrorState,
} from '@/features/payments/components/PaymentNotices';

/** Màn "Thanh toán của tôi" cho Member. */
export function MyPaymentsView({ memberId }: { memberId: number }) {
  const paymentsQuery = useMyPayments(memberId);
  const payments = paymentsQuery.data ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Thanh toán của tôi</h1>
        <p className="mt-1 text-sm text-slate-600">
          Lịch sử thanh toán gói tập. Thanh toán PayOS đang chờ có thể tiếp tục trong 15 phút.
        </p>
      </div>

      <MockDataNotice />

      {paymentsQuery.error ? (
        <PaymentErrorState error={paymentsQuery.error} />
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-2 font-medium">Gói</th>
                  <th className="px-4 py-2 text-right font-medium">Số tiền</th>
                  <th className="px-4 py-2 font-medium">Phương thức</th>
                  <th className="px-4 py-2 font-medium">Trạng thái</th>
                  <th className="px-4 py-2 font-medium">Thời gian</th>
                  <th className="px-4 py-2 font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paymentsQuery.isPending && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      Đang tải…
                    </td>
                  </tr>
                )}
                {!paymentsQuery.isPending && payments.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      Bạn chưa có thanh toán nào.
                    </td>
                  </tr>
                )}
                {payments.map((payment) => (
                  <tr key={payment.id}>
                    <td className="px-4 py-3 text-slate-900">{payment.packageName}</td>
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
                    <td className="px-4 py-3">
                      {canContinueCheckout(payment) ? (
                        <Link
                          to={paymentCheckoutPath(payment.id)}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                        >
                          Tiếp tục thanh toán
                        </Link>
                      ) : getPaymentDisplayState(payment) === PaymentStatus.PAID ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                          Hóa đơn <NotSupportedTag />
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
