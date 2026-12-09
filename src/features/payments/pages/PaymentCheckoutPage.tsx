import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, QrCode } from 'lucide-react';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { PaymentStatus } from '@/shared/constants/enums';
import { parsePaymentId, paymentResultPath, ROUTES } from '@/shared/constants/routes';
import { formatCurrencyVND, formatLocalDate } from '@/shared/utils/format';
import {
  useCancelPayment,
  usePaymentCheckout,
  usePaymentCheckoutBySubscription,
  useSimulatePayment,
} from '@/features/payments/hooks/usePayments';
import { getPaymentDisplayState } from '@/features/payments/paymentStatus';
import { parsePaymentCheckoutState } from '@/features/payments/payosCheckout';
import { PaymentPageShell } from '@/features/payments/components/PaymentPageShell';
import { RealPayosCheckout } from '@/features/payments/components/RealPayosCheckout';
import { MockDataNotice, PaymentErrorState } from '@/features/payments/components/PaymentNotices';
import {
  MockPaymentUiState,
  type PaymentCheckoutInfo,
  type SubscriptionResponseDto,
} from '@/features/payments/types';

function useSecondsLeft(expiresAt: string | undefined): number {
  const deadline = expiresAt ? Date.parse(expiresAt) : NaN;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!Number.isFinite(deadline)) return;

    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  return Number.isFinite(deadline) ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;
}

function formatCountdown(seconds: number): string {
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function PaymentCheckoutPage({
  memberId,
  entry = 'payment',
}: {
  memberId: number;
  entry?: 'payment' | 'subscription';
}) {
  const params = useParams();
  const location = useLocation();
  const navState = parsePaymentCheckoutState(location.state);

  const paymentId = entry === 'payment' ? parsePaymentId(params.paymentId) : null;
  const subscriptionId = entry === 'subscription' ? parsePaymentId(params.subscriptionId) : null;
  const backTarget = navState.from === 'memberships' ? ROUTES.MEMBERSHIPS : ROUTES.PAYMENTS;
  const backLabel = navState.from === 'memberships' ? 'Về gói thành viên' : 'Về trang thanh toán';

  const invalidId = entry === 'payment' ? paymentId === null : subscriptionId === null;

  return (
    <PaymentPageShell
      action={
        <Link
          to={backTarget}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </Link>
      }
    >
      {invalidId ? (
        <section className="space-y-3" aria-labelledby="checkout-error-heading">
          <h1 id="checkout-error-heading" className="text-xl font-bold text-slate-900">
            Không thể mở phiên thanh toán
          </h1>
          <PaymentErrorState
            error={
              new Error(
                entry === 'subscription'
                  ? 'Mã gói đăng ký không hợp lệ.'
                  : 'Mã thanh toán không hợp lệ.',
              )
            }
          />
        </section>
      ) : !USE_MOCK_API ? (
        entry === 'subscription' && subscriptionId !== null ? (
          <RealPayosCheckout
            key={`sub-${subscriptionId}`}
            entry="subscription"
            memberId={memberId}
            subscriptionId={subscriptionId}
            subscriptionSnapshot={navState.subscription}
          />
        ) : (
          <RealPayosCheckout
            key={`pay-${paymentId!}`}
            entry="payment"
            memberId={memberId}
            paymentId={paymentId!}
          />
        )
      ) : entry === 'subscription' && subscriptionId !== null ? (
        <MockSubscriptionCheckout
          key={`mock-sub-${subscriptionId}`}
          subscriptionId={subscriptionId}
          memberId={memberId}
          subscriptionSnapshot={navState.subscription}
        />
      ) : (
        <MockCheckout key={paymentId!} paymentId={paymentId!} memberId={memberId} />
      )}
    </PaymentPageShell>
  );
}

function MockSubscriptionCheckout({
  subscriptionId,
  memberId,
  subscriptionSnapshot,
}: {
  subscriptionId: number;
  memberId: number;
  subscriptionSnapshot?: SubscriptionResponseDto;
}) {
  const checkoutQuery = usePaymentCheckoutBySubscription(
    subscriptionId,
    memberId,
    subscriptionSnapshot,
  );

  if (checkoutQuery.error) {
    return (
      <>
        <MockDataNotice />
        <section className="space-y-3" aria-labelledby="checkout-sub-load-error-heading">
          <h1 id="checkout-sub-load-error-heading" className="text-xl font-bold text-slate-900">
            Không thể tải phiên thanh toán
          </h1>
          <PaymentErrorState error={checkoutQuery.error} />
        </section>
      </>
    );
  }

  if (!checkoutQuery.isFetchedAfterMount || !checkoutQuery.data) {
    return (
      <>
        <MockDataNotice />
        <p role="status" aria-live="polite" className="text-sm text-slate-600">
          Đang tải thanh toán…
        </p>
      </>
    );
  }

  return <MockCheckout paymentId={checkoutQuery.data.payment.id} memberId={memberId} />;
}

function MockCheckout({ paymentId, memberId }: { paymentId: number; memberId: number }) {
  const navigate = useNavigate();
  const checkoutQuery = usePaymentCheckout(paymentId, memberId);
  const cancelMutation = useCancelPayment();
  const simulateMutation = useSimulatePayment();
  const checkout = checkoutQuery.data;
  const secondsLeft = useSecondsLeft(checkout?.expiresAt);
  const displayState = checkout ? getPaymentDisplayState(checkout.payment) : undefined;

  useEffect(() => {
    if (
      !checkoutQuery.isFetchedAfterMount ||
      checkoutQuery.error ||
      !displayState ||
      displayState === PaymentStatus.PENDING
    ) {
      return;
    }
    const route =
      displayState === MockPaymentUiState.CANCELLED ? ROUTES.PAYMENT_CANCEL : ROUTES.PAYMENT_RETURN;
    navigate(paymentResultPath(route, paymentId), { replace: true });
  }, [checkoutQuery.error, checkoutQuery.isFetchedAfterMount, displayState, navigate, paymentId]);

  const actionError = cancelMutation.error ?? simulateMutation.error;
  const pendingCheckout =
    checkoutQuery.isFetchedAfterMount &&
    !checkoutQuery.error &&
    displayState === PaymentStatus.PENDING
      ? checkout
      : undefined;
  const expiryMessage =
    pendingCheckout && secondsLeft === 0 ? 'Đã hết thời gian, đang kiểm tra trạng thái' : '';
  const disableActions =
    secondsLeft === 0 || cancelMutation.isPending || simulateMutation.isPending;

  return (
    <>
      <MockDataNotice />
      {checkoutQuery.error && (
        <section className="space-y-3" aria-labelledby="checkout-load-error-heading">
          <h1 id="checkout-load-error-heading" className="text-xl font-bold text-slate-900">
            Không thể tải phiên thanh toán
          </h1>
          <PaymentErrorState error={checkoutQuery.error} />
        </section>
      )}
      {!checkoutQuery.isFetchedAfterMount && !checkoutQuery.error && (
        <p role="status" aria-live="polite" className="text-sm text-slate-600">
          Đang tải thanh toán…
        </p>
      )}
      {actionError && <PaymentErrorState error={actionError} />}
      <p className="sr-only" role="status" aria-live="polite">
        {expiryMessage}
      </p>

      {pendingCheckout && (
        <>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <OrderSummaryCard checkout={pendingCheckout} />

            <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <span
                  role="status"
                  className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-sm font-medium text-amber-800"
                >
                  <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                  Đang chờ thanh toán…
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1 text-sm text-slate-700 tabular-nums">
                  <Clock className="h-4 w-4" />
                  {secondsLeft > 0 ? (
                    `Hết hạn sau ${formatCountdown(secondsLeft)}`
                  ) : (
                    <span aria-hidden="true">{expiryMessage}</span>
                  )}
                </span>
              </div>

              <div className="flex flex-col items-center gap-3 text-center">
                <div className="flex h-44 w-44 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-slate-600">
                  <QrCode className="h-16 w-16" aria-hidden="true" />
                  <span className="text-xs">Minh họa vị trí mã VietQR</span>
                </div>
                <p className="text-sm text-slate-600">
                  Đây là demo giao diện. Không quét mã hoặc chuyển tiền theo thông tin minh họa.
                </p>
              </div>

              <BankTransferDetails checkout={pendingCheckout} />

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <p className="text-sm text-slate-600">
                  Trang tự kiểm tra kết quả trong chế độ mô phỏng.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Hủy phiên thanh toán mô phỏng này?')) {
                      cancelMutation.mutate({ paymentId, memberId });
                    }
                  }}
                  disabled={disableActions}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60"
                >
                  Hủy thanh toán
                </button>
              </div>
            </section>
          </div>

          <section className="rounded-xl border border-dashed border-amber-300 bg-amber-50/50 p-4">
            <h2 className="text-sm font-semibold text-amber-900">Công cụ mock</h2>
            <p className="mt-1 text-xs text-amber-800">
              Giả lập kết quả để xem các trạng thái giao diện.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={disableActions}
                onClick={() => simulateMutation.mutate({ paymentId, memberId, outcome: 'PAID' })}
                className="rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60"
              >
                Giả lập: PayOS báo đã nhận tiền
              </button>
              <button
                type="button"
                disabled={disableActions}
                onClick={() => simulateMutation.mutate({ paymentId, memberId, outcome: 'EXPIRED' })}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60"
              >
                Giả lập: link hết hạn
              </button>
            </div>
          </section>
        </>
      )}
    </>
  );
}

function OrderSummaryCard({ checkout }: { checkout: PaymentCheckoutInfo }) {
  const { payment } = checkout;
  return (
    <section className="h-fit space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
            Đơn thanh toán
          </p>
          <h1 className="mt-1 text-lg font-semibold text-slate-900">{payment.packageName}</h1>
        </div>
        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
          {checkout.durationDays} ngày
        </span>
      </div>

      <dl className="space-y-2 border-t border-slate-100 pt-4 text-sm">
        <SummaryRow label="Thành viên" value={payment.memberName} />
        <SummaryRow label="Email" value={payment.memberEmail} />
        <SummaryRow label="Ngày bắt đầu" value={formatLocalDate(checkout.startDate)} />
        <SummaryRow label="Ngày hết hạn mới" value={formatLocalDate(checkout.endDate)} highlight />
      </dl>

      <div className="flex items-center justify-between border-t border-slate-100 pt-4">
        <span className="font-semibold text-slate-900">Tổng tiền</span>
        <span className="text-2xl font-bold text-emerald-700 tabular-nums">
          {formatCurrencyVND(payment.amount)}
        </span>
      </div>

      <dl className="border-t border-slate-100 pt-4 text-sm">
        <SummaryRow label="Mã đơn mô phỏng" value={payment.orderCode ?? '—'} />
      </dl>
    </section>
  );
}

function SummaryRow({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-slate-600">{label}</dt>
      <dd className={highlight ? 'font-medium text-emerald-700' : 'text-slate-900'}>{value}</dd>
    </div>
  );
}

function BankTransferDetails({ checkout }: { checkout: PaymentCheckoutInfo }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
      <p className="mb-2 text-xs font-semibold tracking-wide text-slate-600 uppercase">
        Thông tin chuyển khoản minh họa
      </p>
      <dl className="space-y-2 text-sm">
        <SummaryRow label="Ngân hàng" value={checkout.bankName} />
        <SummaryRow label="Số tài khoản" value={checkout.accountNumber} />
        <SummaryRow label="Chủ tài khoản" value={checkout.accountName} />
        <SummaryRow label="Nội dung chuyển khoản" value={checkout.transferContent} />
      </dl>
    </div>
  );
}
