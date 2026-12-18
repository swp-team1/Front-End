import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock } from 'lucide-react';
import { Modal } from '@/shared/components/Modal';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { PaymentStatus } from '@/shared/constants/enums';
import { parsePaymentId, paymentResultPath, ROUTES } from '@/shared/constants/routes';
import { formatCurrencyVND, formatLocalDate } from '@/shared/utils/format';
import { readBackgroundLocation } from '@/shared/utils/modalRoute';
import {
  useCancelPayment,
  usePaymentCheckout,
  usePaymentCheckoutBySubscription,
  useSimulatePayment,
} from '@/features/payments/hooks/usePayments';
import { getPaymentDisplayState } from '@/features/payments/paymentStatus';
import { parsePaymentCheckoutState } from '@/features/payments/sepayCheckout';
import { PaymentPageShell } from '@/features/payments/components/PaymentPageShell';
import { RealSePayCheckout } from '@/features/payments/components/RealSePayCheckout';
import { SePayQrPanel } from '@/features/payments/components/SePayQrPanel';
import { MockDataNotice, PaymentErrorState } from '@/features/payments/components/PaymentNotices';
import {
  PaymentOutcomeState,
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
  const navigate = useNavigate();
  const isModal = readBackgroundLocation(location.state) !== null;
  const navState = parsePaymentCheckoutState(location.state);

  const paymentId = entry === 'payment' ? parsePaymentId(params.paymentId) : null;
  const subscriptionId = entry === 'subscription' ? parsePaymentId(params.subscriptionId) : null;
  const backTarget = navState.from === 'memberships' ? ROUTES.MEMBERSHIPS : ROUTES.PAYMENTS;
  const backLabel = navState.from === 'memberships' ? 'Về gói thành viên' : 'Về trang thanh toán';

  const invalidId = entry === 'payment' ? paymentId === null : subscriptionId === null;

  const content = (
    <div className="space-y-5">
      {invalidId ? (
        <section className="space-y-3" aria-labelledby="checkout-error-heading">
          <h1 id="checkout-error-heading" className="text-xl font-bold text-content">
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
          <RealSePayCheckout
            key={`sub-${subscriptionId}`}
            entry="subscription"
            memberId={memberId}
            subscriptionId={subscriptionId}
            subscriptionSnapshot={navState.subscription}
          />
        ) : (
          <RealSePayCheckout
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
    </div>
  );

  if (isModal) {
    return (
      <Modal
        title="Thanh toán gói tập"
        closeLabel="Đóng, giữ nguyên phiên thanh toán"
        // Đóng chỉ là quay lại trang cũ, không gọi API hủy. Mở lại vẫn là phiên đang chờ.
        onClose={() => navigate(-1)}
        className="max-w-[960px] max-sm:h-dvh max-sm:max-h-none max-sm:w-screen max-sm:max-w-none max-sm:rounded-none"
      >
        {content}
      </Modal>
    );
  }

  return (
    <PaymentPageShell
      action={
        <Link to={backTarget} className="btn btn-secondary btn-sm">
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </Link>
      }
    >
      <div className="rounded-lg border border-line bg-surface p-5 sm:p-6">{content}</div>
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
          <h1 id="checkout-sub-load-error-heading" className="text-xl font-bold text-content">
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
        <p role="status" aria-live="polite" className="text-sm text-muted">
          Đang tải thanh toán…
        </p>
      </>
    );
  }

  return <MockCheckout paymentId={checkoutQuery.data.payment.id} memberId={memberId} />;
}

function MockCheckout({ paymentId, memberId }: { paymentId: number; memberId: number }) {
  const navigate = useNavigate();
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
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
      displayState === PaymentOutcomeState.CANCELLED
        ? ROUTES.PAYMENT_CANCEL
        : ROUTES.PAYMENT_RETURN;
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
          <h1 id="checkout-load-error-heading" className="text-xl font-bold text-content">
            Không thể tải phiên thanh toán
          </h1>
          <PaymentErrorState error={checkoutQuery.error} />
        </section>
      )}
      {!checkoutQuery.isFetchedAfterMount && !checkoutQuery.error && (
        <p role="status" aria-live="polite" className="text-sm text-muted">
          Đang tải thanh toán…
        </p>
      )}
      {actionError && <PaymentErrorState error={actionError} />}
      <p className="sr-only" role="status" aria-live="polite">
        {expiryMessage}
      </p>

      {pendingCheckout && (
        <>
          <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <OrderSummaryCard checkout={pendingCheckout} />

            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
                <span
                  role="status"
                  className="inline-flex items-center gap-2 rounded-md bg-warn-soft px-3 py-1 text-sm font-medium text-warn"
                >
                  <span className="h-2 w-2 rounded-full bg-warn" aria-hidden="true" />
                  Đang chờ thanh toán…
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-line px-3 py-1 text-sm text-content tabular-nums">
                  <Clock className="h-4 w-4" />
                  {secondsLeft > 0 ? (
                    `Hết hạn sau ${formatCountdown(secondsLeft)}`
                  ) : (
                    <span aria-hidden="true">{expiryMessage}</span>
                  )}
                </span>
              </div>

              <SePayQrPanel transfer={pendingCheckout.transfer} demo expired={secondsLeft === 0} />

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <p className="text-sm text-muted">
                  Trang tự kiểm tra kết quả trong chế độ mô phỏng.
                </p>
                <button
                  type="button"
                  onClick={() => setCancelModalOpen(true)}
                  disabled={disableActions}
                  className="btn btn-secondary"
                >
                  Hủy thanh toán
                </button>
              </div>
            </section>
          </div>

          <section className="rounded-lg border border-dashed border-warn/40 bg-warn-soft p-4">
            <h2 className="text-sm font-semibold text-warn">Công cụ mock</h2>
            <p className="mt-1 text-xs text-warn">
              Giả lập kết quả để xem các trạng thái giao diện.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={disableActions}
                onClick={() => simulateMutation.mutate({ paymentId, memberId, outcome: 'PAID' })}
                className="btn btn-primary btn-sm"
              >
                Giả lập: SePay báo đã nhận tiền
              </button>
              <button
                type="button"
                disabled={disableActions}
                onClick={() => simulateMutation.mutate({ paymentId, memberId, outcome: 'EXPIRED' })}
                className="btn btn-secondary btn-sm"
              >
                Giả lập: phiên QR hết hạn
              </button>
            </div>
          </section>

          {cancelModalOpen && (
            <Modal
              title="Hủy phiên thanh toán mô phỏng"
              description={`Giao dịch #${paymentId}`}
              onClose={() => {
                if (!cancelMutation.isPending) setCancelModalOpen(false);
              }}
              busy={cancelMutation.isPending}
              className="max-w-md"
            >
              <div className="space-y-4">
                <p className="text-sm text-content">
                  Hủy phiên thanh toán mô phỏng này? Trạng thái giao dịch sẽ chuyển sang Đã hủy.
                </p>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={cancelMutation.isPending}
                    onClick={() => setCancelModalOpen(false)}
                    className="btn btn-secondary"
                  >
                    Quay lại
                  </button>
                  <button
                    type="button"
                    disabled={cancelMutation.isPending}
                    onClick={() => {
                      setCancelModalOpen(false);
                      cancelMutation.mutate({ paymentId, memberId });
                    }}
                    className="btn btn-danger-solid"
                  >
                    {cancelMutation.isPending ? 'Đang hủy…' : 'Xác nhận hủy'}
                  </button>
                </div>
              </div>
            </Modal>
          )}
        </>
      )}
    </>
  );
}

function OrderSummaryCard({ checkout }: { checkout: PaymentCheckoutInfo }) {
  const { payment } = checkout;
  return (
    <section className="h-fit space-y-4 rounded-lg bg-canvas p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-muted">Đơn thanh toán</p>
          <h1 className="mt-1 text-xl font-bold">{payment.packageName}</h1>
        </div>
        <span className="rounded-md bg-ok-soft px-2.5 py-0.5 text-xs font-medium text-ok">
          {checkout.durationDays} ngày
        </span>
      </div>

      <dl className="space-y-2 border-t border-line pt-4 text-sm">
        <SummaryRow label="Thành viên" value={payment.memberName} />
        <SummaryRow label="Email" value={payment.memberEmail} />
        <SummaryRow label="Ngày bắt đầu" value={formatLocalDate(checkout.startDate)} />
        <SummaryRow label="Ngày hết hạn mới" value={formatLocalDate(checkout.endDate)} highlight />
      </dl>

      <div className="flex items-center justify-between border-t border-line pt-4">
        <span className="font-semibold text-content">Tổng tiền</span>
        <span className="font-display text-[40px] leading-none font-extrabold tabular-nums">
          {formatCurrencyVND(payment.amount)}
        </span>
      </div>

      <dl className="border-t border-line pt-4 text-sm">
        <SummaryRow label="Nội dung chuyển khoản" value={payment.orderCode ?? '—'} />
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
      <dt className="text-muted">{label}</dt>
      <dd className={highlight ? 'font-semibold text-content' : 'text-content'}>{value}</dd>
    </div>
  );
}
