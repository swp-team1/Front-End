import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, Download, RotateCcw, XCircle } from 'lucide-react';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { PaymentStatus } from '@/shared/constants/enums';
import { parsePaymentId, paymentCheckoutPath, ROUTES } from '@/shared/constants/routes';
import { formatCurrencyVND, formatDateTimeVN } from '@/shared/utils/format';
import type { PaymentItem } from '@/features/payments/types';
import { usePayment } from '@/features/payments/hooks/usePayments';
import {
  canContinueCheckout,
  getPaymentDisplayState,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATE_META,
} from '@/features/payments/paymentStatus';
import { PaymentPageShell } from '@/features/payments/components/PaymentPageShell';
import { PaymentStatusBadge } from '@/features/payments/components/PaymentStatusBadge';
import {
  MockDataNotice,
  NotSupportedTag,
  PaymentErrorState,
  PaymentsUnavailable,
} from '@/features/payments/components/PaymentNotices';

interface PaymentResultPageProps {
  // 'return' = PayOS chuyển về /payments/return, 'cancel' = chuyển về /payments/cancel
  source: 'return' | 'cancel';
  memberId: number;
}

/**
 * Trang PayOS chuyển người dùng về sau khi thanh toán.
 * BR14: không tin tham số PayOS gắn trên URL; luôn hỏi lại trạng thái thanh toán từ hệ thống
 * và chỉ hiện đúng trạng thái đó.
 */
export function PaymentResultPage({ source, memberId }: PaymentResultPageProps) {
  const [searchParams] = useSearchParams();
  const paymentIds = searchParams.getAll('paymentId');
  const paymentId = paymentIds.length === 1 ? parsePaymentId(paymentIds[0]) : null;

  return (
    <PaymentPageShell>
      {!USE_MOCK_API ? (
        <>
          <PaymentsUnavailable />
          <BackToPaymentsLink />
        </>
      ) : (
        <>
          <MockDataNotice />
          {paymentId === null ? (
            <section className="space-y-3" aria-labelledby="result-invalid-heading">
              <h1 id="result-invalid-heading" className="text-xl font-bold text-slate-900">
                Không thể xác minh thanh toán
              </h1>
              <PaymentErrorState error={new Error('Mã thanh toán không hợp lệ.')} />
              <BackToPaymentsLink />
            </section>
          ) : (
            <PaymentResult
              key={paymentId}
              paymentId={paymentId}
              source={source}
              memberId={memberId}
            />
          )}
        </>
      )}
    </PaymentPageShell>
  );
}

function PaymentResult({
  paymentId,
  source,
  memberId,
}: PaymentResultPageProps & { paymentId: number }) {
  const paymentQuery = usePayment(paymentId, memberId);

  if (paymentQuery.error) {
    return (
      <section className="space-y-3" aria-labelledby="result-error-heading">
        <h1 id="result-error-heading" className="text-xl font-bold text-slate-900">
          Không thể kiểm tra thanh toán
        </h1>
        <PaymentErrorState error={paymentQuery.error} />
        <BackToPaymentsLink />
      </section>
    );
  }
  if (!paymentQuery.isFetchedAfterMount || !paymentQuery.data) {
    return (
      <p role="status" aria-live="polite" className="text-sm text-slate-600">
        Đang kiểm tra trạng thái thanh toán…
      </p>
    );
  }

  const payment = paymentQuery.data;
  const state = getPaymentDisplayState(payment);

  if (state === PaymentStatus.PAID) {
    return (
      <ResultCard
        tone="success"
        title="Thanh toán thành công"
        description="Nguồn mô phỏng đã xác nhận giao dịch."
        payment={payment}
      >
        <Link
          to={ROUTES.DASHBOARD}
          className="block rounded-lg bg-emerald-700 py-2.5 text-center text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          Về trang tổng quan
        </Link>
        <BackToPaymentsLink />
        <button
          type="button"
          disabled
          title="BE chưa có API xuất hóa đơn"
          className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 py-2.5 text-sm text-slate-600"
        >
          <Download className="h-4 w-4" />
          Tải hóa đơn PDF
          <NotSupportedTag />
        </button>
      </ResultCard>
    );
  }

  if (state === PaymentStatus.PENDING) {
    return (
      <ResultCard
        tone="pending"
        title={source === 'cancel' ? 'Bạn đã rời trang thanh toán' : 'Đang chờ PayOS xác nhận'}
        description="Chưa có xác nhận thanh toán. Trang sẽ tự kiểm tra lại trạng thái mô phỏng."
        payment={payment}
      >
        {canContinueCheckout(payment) && (
          <Link
            to={paymentCheckoutPath(payment.id)}
            className="block rounded-lg bg-emerald-700 py-2.5 text-center text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            Tiếp tục thanh toán
          </Link>
        )}
        <BackToPaymentsLink />
      </ResultCard>
    );
  }

  if (state === PaymentStatus.REFUNDED) {
    return (
      <ResultCard
        tone="refunded"
        title="Đã hoàn tiền"
        description="Giao dịch được ghi nhận ở trạng thái hoàn tiền."
        payment={payment}
      >
        <BackToPaymentsLink />
      </ResultCard>
    );
  }

  return (
    <ResultCard
      tone="failed"
      title={`Thanh toán chưa hoàn tất — ${PAYMENT_STATE_META[state].label}`}
      description="Giao dịch này kết thúc mà chưa có xác nhận thành công."
      payment={payment}
    >
      <BackToPaymentsLink />
    </ResultCard>
  );
}

const TONE_STYLES = {
  success: { icon: CheckCircle2, iconClass: 'bg-emerald-50 text-emerald-600' },
  pending: { icon: Clock, iconClass: 'bg-amber-50 text-amber-600' },
  failed: { icon: XCircle, iconClass: 'bg-rose-50 text-rose-600' },
  refunded: { icon: RotateCcw, iconClass: 'bg-slate-100 text-slate-600' },
} as const;

function ResultCard({
  tone,
  title,
  description,
  payment,
  children,
}: {
  tone: keyof typeof TONE_STYLES;
  title: string;
  description: string;
  payment: PaymentItem;
  children: ReactNode;
}) {
  const { icon: Icon, iconClass } = TONE_STYLES[tone];
  return (
    <section className="mx-auto max-w-lg space-y-5 rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <div className={`flex h-14 w-14 items-center justify-center rounded-full ${iconClass}`}>
          <Icon className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        <p className="text-sm text-slate-600">{description}</p>
      </div>

      <dl className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
        <DetailRow label="Mã đơn mô phỏng" value={payment.orderCode ?? '—'} />
        <DetailRow label="Gói tập" value={payment.packageName} />
        <DetailRow label="Phương thức" value={PAYMENT_METHOD_LABELS[payment.method]} />
        {payment.transactionReference && (
          <DetailRow label="Mã giao dịch" value={payment.transactionReference} />
        )}
        {payment.paidAt && (
          <DetailRow label="Thanh toán lúc" value={formatDateTimeVN(payment.paidAt)} />
        )}
        <div className="flex items-center justify-between border-t border-slate-200 pt-2">
          <dt className="font-medium text-slate-900">Số tiền</dt>
          <dd className="text-lg font-bold text-emerald-700 tabular-nums">
            {formatCurrencyVND(payment.amount)}
          </dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-slate-600">Trạng thái</dt>
          <dd>
            <PaymentStatusBadge payment={payment} />
          </dd>
        </div>
      </dl>

      <div className="space-y-2">{children}</div>
    </section>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-slate-600">{label}</dt>
      <dd className="text-right text-slate-900">{value}</dd>
    </div>
  );
}

function BackToPaymentsLink() {
  return (
    <Link
      to={ROUTES.PAYMENTS}
      className="block rounded-lg border border-slate-300 py-2.5 text-center text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
    >
      Về trang thanh toán
    </Link>
  );
}
