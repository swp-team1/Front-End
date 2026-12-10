import { PaymentMethod, PaymentStatus, UserRole } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { formatCurrencyVND, formatDateTimeVN } from '@/shared/utils/format';
import { DownloadInvoicePdfButton } from '@/features/payments/components/DownloadInvoicePdfButton';
import { PaymentErrorState } from '@/features/payments/components/PaymentNotices';
import { PaymentStatusBadge } from '@/features/payments/components/PaymentStatusBadge';
import { usePaymentInvoice, useRealPaymentDetail } from '@/features/payments/hooks/usePayments';
import { getReconciliationGuidance } from '@/features/payments/paymentStatus';
import { getRealPaymentMethodLabel } from '@/features/payments/payosCheckout';

export function StaffPaymentDetails({
  viewerId,
  viewerRole = UserRole.MANAGER,
  paymentId,
}: {
  viewerId: number;
  viewerRole?: UserRole;
  paymentId: number;
}) {
  const query = useRealPaymentDetail(viewerId, paymentId, { scope: 'staff' });
  const payment = query.isSuccess ? query.data : undefined;
  const isPaid = payment?.status === PaymentStatus.PAID;
  const invoice = usePaymentInvoice(viewerId, paymentId, isPaid, 'staff');

  if (query.error) {
    return (
      <div className="space-y-3">
        <PaymentErrorState error={query.error} />
        <button
          type="button"
          onClick={() => void query.refetch()}
          className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          Tải lại chi tiết
        </button>
      </div>
    );
  }
  if (!payment)
    return (
      <p role="status" className="text-sm text-slate-600">
        Đang tải chi tiết…
      </p>
    );

  const metadata: [string, string][] = [
    ['Thành viên', payment.memberName ?? (payment.memberId ? '#' + payment.memberId : '—')],
    ['Mã đăng ký', '#' + payment.subscriptionId],
    ['Số tiền', formatCurrencyVND(payment.amount)],
    ['Phương thức', getRealPaymentMethodLabel(payment)],
    ['Tạo lúc', formatDateTimeVN(payment.createdAt)],
    ['Thanh toán lúc', payment.paidAt ? formatDateTimeVN(payment.paidAt) : '—'],
    ['Mã tham chiếu', payment.transactionReference ?? '—'],
  ];
  if (payment.expiresAt) metadata.push(['Hạn thanh toán', formatDateTimeVN(payment.expiresAt)]);
  if (payment.cancelledAt) metadata.push(['Hủy lúc', formatDateTimeVN(payment.cancelledAt)]);
  if (payment.failureReason) metadata.push(['Lý do', payment.failureReason]);
  if (payment.method === PaymentMethod.ONLINE && typeof payment.canRetryOnline === 'boolean') {
    metadata.push(['Thử lại trực tuyến', payment.canRetryOnline ? 'Được phép' : 'Đang khóa']);
  }
  if (payment.method === PaymentMethod.ONLINE && typeof payment.canPayOffline === 'boolean') {
    metadata.push(['Thu tại quầy thay thế', payment.canPayOffline ? 'Được phép' : 'Đang khóa']);
  }
  const isReconciliation = payment.status === PaymentStatus.RECONCILIATION_REQUIRED;
  const reconciliationGuide = isReconciliation ? getReconciliationGuidance(viewerRole) : null;

  return (
    <>
      <PaymentStatusBadge payment={payment} />
      {reconciliationGuide && (
        <div
          role="alert"
          className="space-y-1 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"
        >
          <p className="font-semibold">{reconciliationGuide.title}</p>
          <p className="leading-relaxed text-amber-900">{reconciliationGuide.body}</p>
        </div>
      )}
      <dl className="space-y-2 rounded-lg bg-slate-50 p-3 text-sm">
        {metadata.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="shrink-0 text-slate-600">{label}</dt>
            <dd className="text-right break-words text-slate-900 tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {isPaid && invoice.isPending && (
        <p role="status" className="text-sm text-slate-600">
          Đang tải hóa đơn…
        </p>
      )}
      {isPaid && invoice.error && (
        <PaymentErrorState
          error={
            invoice.error instanceof ApiClientError && invoice.error.code === 404
              ? new Error('Chưa tìm thấy hóa đơn cho giao dịch này.')
              : invoice.error
          }
        />
      )}
      {isPaid && invoice.isSuccess && (
        <div className="space-y-2">
          <p className="text-sm text-slate-700">Hóa đơn {invoice.data.invoiceNumber}</p>
          <DownloadInvoicePdfButton
            paymentId={payment.id}
            invoiceNumber={invoice.data.invoiceNumber}
          />
        </div>
      )}
    </>
  );
}
