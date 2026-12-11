import { Link, useLocation } from 'react-router-dom';
import { paymentCheckoutPath } from '@/shared/constants/routes';
import { PaymentStatus } from '@/shared/constants/enums';
import { formatCurrencyVND, formatDateTimeVN } from '@/shared/utils/format';
import { PageHeader } from '@/shared/components/PageHeader';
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
  const location = useLocation();
  const paymentsQuery = useMyPayments(memberId);
  const payments = paymentsQuery.data ?? [];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Thanh toán của tôi"
        description="Lịch sử thanh toán gói tập. Thanh toán PayOS đang chờ có thể tiếp tục trong 15 phút."
      />

      <MockDataNotice />

      {paymentsQuery.error ? (
        <PaymentErrorState error={paymentsQuery.error} />
      ) : (
        <section className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="table-cards w-full text-left text-sm sm:min-w-[680px]">
              <thead className="bg-raised text-xs text-muted">
                <tr>
                  <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">
                    Gói
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-2 text-right font-medium">
                    Số tiền
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">
                    Phương thức
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">
                    Trạng thái
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">
                    Thời gian
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {paymentsQuery.isPending && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-muted">
                      <span role="status" aria-live="polite">
                        Đang tải…
                      </span>
                    </td>
                  </tr>
                )}
                {!paymentsQuery.isPending && payments.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-muted">
                      Bạn chưa có thanh toán nào.
                    </td>
                  </tr>
                )}
                {payments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-raised">
                    <td data-label="Gói" className="min-w-[160px] px-3 py-3 text-content">
                      {payment.packageName}
                    </td>
                    <td
                      data-label="Số tiền"
                      className="whitespace-nowrap px-3 py-3 text-right text-content tabular-nums"
                    >
                      {formatCurrencyVND(payment.amount)}
                    </td>
                    <td
                      data-label="Phương thức"
                      className="whitespace-nowrap px-3 py-3 text-content"
                    >
                      {PAYMENT_METHOD_LABELS[payment.method]}
                    </td>
                    <td data-label="Trạng thái" className="whitespace-nowrap px-3 py-3">
                      <PaymentStatusBadge payment={payment} />
                    </td>
                    <td
                      data-label="Thời gian"
                      className="whitespace-nowrap px-3 py-3 text-muted tabular-nums"
                    >
                      {formatDateTimeVN(payment.createdAt)}
                    </td>
                    <td data-label="Thao tác" className="whitespace-nowrap px-3 py-3">
                      {canContinueCheckout(payment) ? (
                        <Link
                          to={paymentCheckoutPath(payment.id)}
                          state={{ background: location }}
                          className="btn btn-primary btn-sm whitespace-nowrap"
                        >
                          Tiếp tục thanh toán
                        </Link>
                      ) : getPaymentDisplayState(payment) === PaymentStatus.PAID ? (
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-muted">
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
