import { pendingForMember, PENDING_CONFLICT } from '@/shared/utils/pendingSubscription';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, RefreshCw, WifiOff } from 'lucide-react';
import {
  PaymentMethod,
  PaymentStatus,
  SubscriptionStatus,
  UserRole,
} from '@/shared/constants/enums';
import { paymentResultPath, ROUTES } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { formatCurrencyVND, formatDateTimeVN, formatLocalDate } from '@/shared/utils/format';
import { StatusBadge } from '@/shared/components/StatusBadge';
import {
  useCreateSePayCheckout,
  useMyRealPayments,
  useMySubscriptions,
  useRealPaymentDetail,
} from '@/features/payments/hooks/usePayments';
import { localizeFailureReason, localizePaymentError } from '@/features/payments/paymentErrors';
import {
  getPaymentDisplayState,
  getReconciliationGuidance,
  SUBSCRIPTION_STATUS_META,
} from '@/features/payments/paymentStatus';
import { hasStatusConflict, resolveCheckoutView } from '@/features/payments/checkoutState';
import {
  buildSePayIdempotencyKey,
  findBlockingFailedOnlinePayment,
  formatCountdownSeconds,
  getRealPaymentMethodLabel,
  isSubscriptionCancelledPayment,
  parseExpiresAtMs,
} from '@/features/payments/sepayCheckout';
import { PaymentFlowStepper } from '@/features/payments/components/PaymentFlowStepper';
import { PaymentStatusBadge } from '@/features/payments/components/PaymentStatusBadge';
import { SePayCancelDialog } from '@/features/payments/components/SePayCancelDialog';
import { SePayQrPanel } from '@/features/payments/components/SePayQrPanel';
import { PaymentErrorState } from '@/features/payments/components/PaymentNotices';
import { PaymentOutcomeState, type SubscriptionResponseDto } from '@/features/payments/types';

function useExpiresAtSeconds(expiresAt: string | null | undefined): number | null {
  const deadlineMs = parseExpiresAtMs(expiresAt);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (deadlineMs === null) return;
    const tick = () => setNowMs(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [deadlineMs]);

  if (deadlineMs === null) return null;
  return Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));
}

type RealSePayCheckoutProps =
  | {
      entry: 'subscription';
      memberId: number;
      subscriptionId: number;
      subscriptionSnapshot?: SubscriptionResponseDto;
    }
  | {
      entry: 'payment';
      memberId: number;
      paymentId: number;
    };

/**
 * Checkout VietQR (SePay) cho Member ở chế độ API thật.
 *
 * Nguyên tắc (BE 606dabc):
 * - Chỉ BE (webhook SePay có Apikey) mới xác nhận tiền. FE không bao giờ tự đổi trạng thái:
 *   chỉ đọc lại `GET /payments/{id}` theo chu kỳ và hiển thị đúng thứ BE trả về.
 * - `POST /payments/online/checkout` idempotent theo `idempotencyKey` xác định theo (gói, lượt) nên
 *   F5, nhấp đúp, nhiều tab hay retry sau mất mạng đều phát lại cùng một giao dịch.
 * - QR/số tài khoản/nội dung lấy từ `checkoutUrl` của BE và phải khớp số tiền, mã giao dịch của bản ghi.
 */
export function RealSePayCheckout(props: RealSePayCheckoutProps) {
  const navigate = useNavigate();
  const submittingRef = useRef(false);
  const mountedRef = useRef(false);
  const expiredSyncRef = useRef<number | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [createdPaymentId, setCreatedPaymentId] = useState<number | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const subscriptionsQuery = useMySubscriptions(props.memberId, { retryWhileFailed: true });
  const paymentsQuery = useMyRealPayments(props.memberId, { pollWhilePending: true });
  const createCheckout = useCreateSePayCheckout();
  const { refetch: refetchPayments } = paymentsQuery;
  const { refetch: refetchSubscriptions } = subscriptionsQuery;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const subscriptions = useMemo(() => subscriptionsQuery.data ?? [], [subscriptionsQuery.data]);
  const payments = useMemo(() => paymentsQuery.data ?? [], [paymentsQuery.data]);

  // Với entry=payment, subscription được suy ra từ chính giao dịch (đọc theo ID, có poll).
  const entryPaymentId = props.entry === 'payment' ? props.paymentId : null;
  const entryDetail = useRealPaymentDetail(props.memberId, entryPaymentId ?? 0, {
    enabled: entryPaymentId !== null,
    pollWhilePending: true,
  });

  const targetSubscriptionId =
    props.entry === 'subscription' ? props.subscriptionId : entryDetail.data?.subscriptionId;

  const paymentsForSubscription = useMemo(
    () =>
      targetSubscriptionId !== undefined
        ? payments.filter((p) => p.subscriptionId === targetSubscriptionId)
        : [],
    [payments, targetSubscriptionId],
  );

  // Giao dịch PENDING (hoặc vừa tạo) cần được poll để thấy webhook SePay của BE.
  const pendingFromList = paymentsForSubscription.find(
    (p) => p.status === PaymentStatus.PENDING && p.method === PaymentMethod.ONLINE,
  );
  const trackedPaymentId = entryPaymentId ?? createdPaymentId ?? pendingFromList?.id ?? null;
  const trackedDetail = useRealPaymentDetail(props.memberId, trackedPaymentId ?? 0, {
    enabled: trackedPaymentId !== null,
    pollWhilePending: true,
  });
  const tracked = trackedDetail.error ? null : (trackedDetail.data ?? null);

  // Chỉ coi lịch sử là đã xác minh khi CẢ danh sách giao dịch lẫn gói đăng ký đã đọc thành công ít nhất một
  // lần. Nếu chưa (đang tải hoặc lỗi) thì tuyệt đối không hiện QR: có thể gói đang có khoản cần đối soát.
  const historyVerified = paymentsQuery.data !== undefined && subscriptionsQuery.data !== undefined;

  const view = useMemo(
    () => resolveCheckoutView(paymentsForSubscription, tracked, { historyVerified }),
    [historyVerified, paymentsForSubscription, tracked],
  );

  // Hai cache (danh sách / chi tiết) báo trạng thái khác nhau cho cùng giao dịch → đọc lại cả hai.
  const conflictKey = (() => {
    if (!tracked) return null;
    const fromList = paymentsForSubscription.find((p) => p.id === tracked.id);
    return hasStatusConflict(paymentsForSubscription, tracked) && fromList
      ? `${tracked.id}:${fromList.status}:${tracked.status}`
      : null;
  })();

  const matchedSubscription = useMemo(() => {
    if (targetSubscriptionId === undefined) return undefined;
    const fromServer = subscriptions.find((s) => s.id === targetSubscriptionId);
    if (fromServer) return fromServer;
    if (
      props.entry === 'subscription' &&
      subscriptionsQuery.isPending &&
      props.subscriptionSnapshot?.id === props.subscriptionId
    ) {
      return props.subscriptionSnapshot;
    }
    return undefined;
  }, [props, subscriptions, subscriptionsQuery.isPending, targetSubscriptionId]);

  // Gói đã bị hủy / đã trả / hết hiệu lực thì không còn QR hay countdown nào hợp lệ để hiển thị.
  const subscriptionOpen =
    matchedSubscription === undefined ||
    matchedSubscription.status === SubscriptionStatus.PENDING_PAYMENT;

  const activePayment = view.kind === 'ready' ? null : view.payment;
  const isPendingView =
    view.kind === 'qr' ||
    view.kind === 'unresolved' ||
    view.kind === 'blocked' ||
    view.kind === 'unverified';
  const countdownSeconds = useExpiresAtSeconds(
    subscriptionOpen && isPendingView && activePayment?.status === PaymentStatus.PENDING
      ? activePayment.expiresAt
      : null,
  );
  const isPastExpiry = countdownSeconds !== null && countdownSeconds === 0;

  // Khi chạm mốc expiresAt, đọc lại BE đúng 1 lần (không tự gán "hết hạn": job của BE mới đóng phiên).
  useEffect(() => {
    if (!activePayment || !isPendingView || !isPastExpiry) return;
    if (expiredSyncRef.current === activePayment.id) return;
    expiredSyncRef.current = activePayment.id;
    void refetchPayments();
    void refetchSubscriptions();
  }, [activePayment, isPastExpiry, isPendingView, refetchPayments, refetchSubscriptions]);

  const conflictSyncRef = useRef<string | null>(null);
  const { refetch: refetchTracked } = trackedDetail;
  useEffect(() => {
    if (conflictKey === null || conflictSyncRef.current === conflictKey) return;
    conflictSyncRef.current = conflictKey;
    void refetchPayments();
    void refetchTracked();
  }, [conflictKey, refetchPayments, refetchTracked]);

  // Khi giao dịch rời PENDING (BE đã xác nhận / đóng), làm mới danh sách và gói đăng ký.
  const lastStatusRef = useRef<{ id: number; status: PaymentStatus } | null>(null);
  useEffect(() => {
    if (!tracked) return;
    const last = lastStatusRef.current;
    lastStatusRef.current = { id: tracked.id, status: tracked.status };
    if (last && last.id === tracked.id && last.status !== tracked.status) {
      void refetchPayments();
      void refetchSubscriptions();
    }
  }, [refetchPayments, refetchSubscriptions, tracked]);

  // BE xác nhận PAID → sang trang kết quả (có hóa đơn). Vào theo paymentId mà đã có kết quả cuối cũng vậy.
  useEffect(() => {
    if (view.kind === 'paid') {
      navigate(paymentResultPath(ROUTES.PAYMENT_RETURN, view.payment.id), { replace: true });
      return;
    }
    if (
      props.entry === 'payment' &&
      entryDetail.data &&
      entryDetail.data.status !== PaymentStatus.PENDING
    ) {
      navigate(paymentResultPath(ROUTES.PAYMENT_RETURN, entryDetail.data.id), { replace: true });
    }
  }, [entryDetail.data, navigate, props.entry, view]);

  // === Trạng thái tải ban đầu ===
  if (props.entry === 'payment') {
    if (entryDetail.isPending) {
      return (
        <p role="status" aria-live="polite" className="text-sm text-muted">
          Đang tải thông tin giao dịch…
        </p>
      );
    }
    if (entryDetail.error && !entryDetail.data) {
      return (
        <section className="space-y-3" aria-labelledby="real-checkout-error-heading">
          <h1 id="real-checkout-error-heading" className="text-xl font-bold text-content">
            Không thể tải phiên thanh toán
          </h1>
          <PaymentErrorState error={new Error(localizePaymentError(entryDetail.error))} />
          <button
            type="button"
            onClick={() => void entryDetail.refetch()}
            className="btn btn-secondary"
          >
            Thử lại
          </button>
        </section>
      );
    }
    if (entryDetail.data && entryDetail.data.method !== PaymentMethod.ONLINE) {
      return (
        <section className="space-y-3" aria-labelledby="real-checkout-method-heading">
          <h1 id="real-checkout-method-heading" className="text-xl font-bold text-content">
            Giao dịch không thanh toán qua VietQR
          </h1>
          <PaymentErrorState
            error={
              new Error(
                `Giao dịch #${entryDetail.data.id} dùng phương thức ${getRealPaymentMethodLabel(entryDetail.data)}, không thuộc luồng thanh toán VietQR.`,
              )
            }
          />
        </section>
      );
    }
  } else {
    if (subscriptionsQuery.isPending && !matchedSubscription) {
      return (
        <p role="status" aria-live="polite" className="text-sm text-muted">
          Đang tải thông tin gói đăng ký…
        </p>
      );
    }
    if (subscriptionsQuery.error && !matchedSubscription) {
      return (
        <section className="space-y-3" aria-labelledby="real-sub-error-heading">
          <h1 id="real-sub-error-heading" className="text-xl font-bold text-content">
            Không thể tải thông tin gói đăng ký
          </h1>
          <PaymentErrorState error={new Error(localizePaymentError(subscriptionsQuery.error))} />
          <button
            type="button"
            onClick={() => void subscriptionsQuery.refetch()}
            className="btn btn-secondary"
          >
            Thử lại
          </button>
        </section>
      );
    }
    if (!subscriptionsQuery.isPending && !matchedSubscription) {
      return (
        <section className="space-y-3" aria-labelledby="real-sub-notfound-heading">
          <h1 id="real-sub-notfound-heading" className="text-xl font-bold text-content">
            Không tìm thấy gói đăng ký
          </h1>
          <PaymentErrorState
            error={
              new Error(
                `Không tìm thấy gói đăng ký #${props.subscriptionId} thuộc tài khoản của bạn.`,
              )
            }
          />
        </section>
      );
    }
  }

  const isSubscriptionPending = subscriptionOpen;
  const pendingConflict = pendingForMember(subscriptions).conflict;
  const readConfirmed =
    subscriptionsQuery.isSuccess &&
    !subscriptionsQuery.isFetching &&
    paymentsQuery.isSuccess &&
    !paymentsQuery.isFetching;
  const stateReady =
    !pendingConflict &&
    historyVerified &&
    readConfirmed &&
    matchedSubscription?.status === SubscriptionStatus.PENDING_PAYMENT;
  const blockingFailedOnline = findBlockingFailedOnlinePayment(paymentsForSubscription);
  const lostConnection =
    (trackedDetail.isError && trackedDetail.data !== undefined) ||
    (paymentsQuery.isError && paymentsQuery.data !== undefined);

  const canCreateNew =
    view.kind === 'ready' ||
    view.kind === 'unresolved' ||
    (view.kind === 'failed' && view.retryable && blockingFailedOnline === null);

  async function handleCreateOrRecover() {
    if (
      submittingRef.current ||
      createCheckout.isPending ||
      !stateReady ||
      targetSubscriptionId === undefined ||
      !canCreateNew
    ) {
      return;
    }
    submittingRef.current = true;
    setCheckoutError(null);
    setVerifying(true);
    let key: string;
    try {
      // Đọc lại trạng thái mới nhất ngay trước khi POST để không tạo giao dịch trùng.
      const [latestPayments, latestSubscriptions] = await Promise.all([
        refetchPayments({ throwOnError: true }),
        refetchSubscriptions({ throwOnError: true }),
      ]);
      if (!mountedRef.current) return;
      const subscription = latestSubscriptions.data?.find((s) => s.id === targetSubscriptionId);
      const own = (latestPayments.data ?? []).filter(
        (p) => p.subscriptionId === targetSubscriptionId,
      );
      const fresh = resolveCheckoutView(own, null);
      const allowed =
        subscription?.status === SubscriptionStatus.PENDING_PAYMENT &&
        !pendingForMember(latestSubscriptions.data).conflict &&
        (fresh.kind === 'ready' ||
          fresh.kind === 'unresolved' ||
          (fresh.kind === 'failed' &&
            fresh.retryable &&
            findBlockingFailedOnlinePayment(own) === null));
      if (!allowed) {
        setCheckoutError(
          'Trạng thái thanh toán đã thay đổi. Hãy kiểm tra giao dịch trước khi tạo mã QR mới.',
        );
        return;
      }
      key = buildSePayIdempotencyKey(targetSubscriptionId, own);
    } catch (error) {
      if (mountedRef.current) setCheckoutError(localizePaymentError(error));
      return;
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setVerifying(false);
    }

    submittingRef.current = true;
    try {
      const payment = await createCheckout.mutateAsync({
        subscriptionId: targetSubscriptionId,
        idempotencyKey: key,
      });
      if (mountedRef.current) setCreatedPaymentId(payment.id);
    } catch (error) {
      // Mất mạng/5xx có thể đã ghi giao dịch: đọc lại; thử lại dùng cùng key nên BE phát lại, không tạo trùng.
      if (!mountedRef.current) return;
      if (error instanceof ApiClientError && error.code === 409) {
        // Tab/thiết bị khác vừa tạo hoặc đã xử lý giao dịch: đồng bộ rồi chỉ báo lỗi nếu màn hình vẫn như cũ.
        const [latestPayments] = await Promise.all([refetchPayments(), refetchSubscriptions()]);
        if (!mountedRef.current) return;
        const next = resolveCheckoutView(
          (latestPayments.data ?? []).filter((p) => p.subscriptionId === targetSubscriptionId),
          null,
        );
        if (next.kind === 'ready' || (next.kind === 'failed' && next.retryable)) {
          setCheckoutError(localizePaymentError(error));
        }
      } else {
        setCheckoutError(localizePaymentError(error));
        void refetchPayments();
        void refetchSubscriptions();
      }
    } finally {
      submittingRef.current = false;
    }
  }

  async function handleRefreshStatus() {
    setCheckoutError(null);
    await Promise.all([
      refetchPayments(),
      refetchSubscriptions(),
      trackedPaymentId !== null ? trackedDetail.refetch() : Promise.resolve(null),
    ]);
  }

  const reconciliationGuide = getReconciliationGuidance(UserRole.MEMBER);
  // Chỉ hướng dẫn quét/chuyển tiền khi QR còn hiệu lực và lịch sử đã được xác minh.
  const showQr = view.kind === 'qr' && !isPastExpiry && subscriptionOpen;
  const subscriptionCancelled = matchedSubscription?.status === SubscriptionStatus.CANCELLED;
  const historyFailed =
    (paymentsQuery.isError && paymentsQuery.data === undefined) ||
    (subscriptionsQuery.isError && subscriptionsQuery.data === undefined);
  const amount = activePayment?.amount ?? matchedSubscription?.price ?? 0;
  const failedState =
    view.kind === 'failed' ? getPaymentDisplayState(view.payment) : PaymentStatus.FAILED;

  if (pendingConflict) return <p role="alert">{PENDING_CONFLICT}</p>;
  return (
    <div className="space-y-5">
      <PaymentFlowStepper
        payment={activePayment}
        subscriptionStatus={matchedSubscription?.status ?? null}
        hasSafeCheckoutUrl={view.kind === 'qr'}
        hasReconciliationBlock={view.kind === 'reconciliation'}
        hasBlockingFailure={view.kind === 'failed' && !view.retryable}
      />
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* Cột trái: tóm tắt gói từ dữ liệu BE */}
        <section className="h-fit space-y-4 rounded-lg bg-canvas p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-muted">Đơn thanh toán</p>
              <h1 className="mt-1 text-xl font-bold">
                {matchedSubscription?.membershipPackageName ??
                  (targetSubscriptionId !== undefined
                    ? `Đăng ký #${targetSubscriptionId}`
                    : 'Thanh toán gói tập')}
              </h1>
            </div>
            {matchedSubscription && (
              <StatusBadge
                label={SUBSCRIPTION_STATUS_META[matchedSubscription.status].label}
                tone={SUBSCRIPTION_STATUS_META[matchedSubscription.status].tone}
                className="whitespace-nowrap"
              />
            )}
          </div>

          <dl className="space-y-2 border-t border-line pt-4 text-sm tabular-nums">
            {targetSubscriptionId !== undefined && (
              <SummaryRow label="Mã đăng ký" value={`#${targetSubscriptionId}`} />
            )}
            {matchedSubscription && (
              <>
                <SummaryRow
                  label="Ngày bắt đầu"
                  value={formatLocalDate(matchedSubscription.startDate)}
                />
                <SummaryRow
                  label="Ngày kết thúc"
                  value={formatLocalDate(matchedSubscription.endDate)}
                  highlight
                />
                <SummaryRow
                  label="Số buổi"
                  value={
                    matchedSubscription.remainingSessions !== null
                      ? `${matchedSubscription.remainingSessions} buổi`
                      : 'Không giới hạn'
                  }
                />
              </>
            )}
            {activePayment && (
              <>
                <SummaryRow label="Mã giao dịch" value={`#${activePayment.id}`} />
                <SummaryRow label="Phương thức" value={getRealPaymentMethodLabel(activePayment)} />
                {activePayment.transactionReference && (
                  <SummaryRow label="Mã tham chiếu" value={activePayment.transactionReference} />
                )}
                <SummaryRow label="Tạo lúc" value={formatDateTimeVN(activePayment.createdAt)} />
                {activePayment.expiresAt && (
                  <SummaryRow
                    label="Hạn thanh toán"
                    value={formatDateTimeVN(activePayment.expiresAt)}
                  />
                )}
              </>
            )}
          </dl>
        </section>

        {/* Cột phải: số tiền, QR và thao tác. Trạng thái do BE quyết định. */}
        <section className="space-y-4">
          <p className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span>Cần thanh toán</span>
            <b className="font-display text-[44px] leading-none font-extrabold tabular-nums">
              {formatCurrencyVND(amount)}
            </b>
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
            <div>
              <h2 className="text-base font-semibold text-content">
                {showQr ? 'Quét mã VietQR' : 'Thanh toán VietQR'}
              </h2>
              {showQr && (
                <p className="mt-0.5 text-xs text-muted">
                  Chuyển khoản bằng app ngân hàng bất kỳ. Hệ thống tự xác nhận khi nhận được tiền.
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {countdownSeconds !== null && (
                <span
                  role="status"
                  aria-live="off"
                  className="inline-flex items-center gap-1.5 rounded-md border border-line px-3 py-1 text-xs font-medium text-content tabular-nums"
                >
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {countdownSeconds > 0
                    ? `Hết hạn sau ${formatCountdownSeconds(countdownSeconds)}`
                    : 'Đã quá hạn dự kiến — đang đồng bộ hệ thống'}
                </span>
              )}
              {activePayment ? (
                <PaymentStatusBadge payment={activePayment} />
              ) : (
                <span className="inline-flex items-center rounded-md bg-warn-soft px-3 py-1 text-xs font-medium text-warn">
                  Sẵn sàng tạo mã QR
                </span>
              )}
            </div>
          </div>

          {paymentsQuery.error && !lostConnection && (
            <PaymentErrorState
              error={
                new Error(
                  `Không thể đồng bộ danh sách giao dịch: ${localizePaymentError(paymentsQuery.error)}`,
                )
              }
            />
          )}
          {lostConnection && (
            <p
              role="status"
              className="flex items-center gap-2 rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-xs text-warn"
            >
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              Đang mất kết nối tới máy chủ, hệ thống sẽ tự thử lại. Nếu bạn đã chuyển khoản, đừng
              chuyển lại.
            </p>
          )}
          {checkoutError && <PaymentErrorState error={new Error(checkoutError)} />}

          {!isSubscriptionPending && matchedSubscription && view.kind !== 'paid' ? (
            <div className="space-y-3 rounded-lg border border-line bg-raised p-4 text-sm text-content">
              {view.kind === 'reconciliation' && (
                <div
                  role="alert"
                  className="space-y-2 rounded-md border border-warn/40 bg-warn-soft px-4 py-3 text-warn"
                >
                  <p className="font-semibold">
                    {reconciliationGuide.title} (#{view.payment.id})
                  </p>
                  <p className="text-xs leading-relaxed">{reconciliationGuide.body}</p>
                </div>
              )}
              <p>
                Gói đăng ký #{matchedSubscription.id} hiện ở trạng thái{' '}
                <strong>{SUBSCRIPTION_STATUS_META[matchedSubscription.status].label}</strong>, không
                còn chờ thanh toán.
                {subscriptionCancelled &&
                  ' Mã QR của gói này đã đóng: đừng chuyển khoản. Nếu bạn lỡ chuyển khoản, tiền sẽ được đối soát và hoàn lại, gói không tự kích hoạt.'}
              </p>
              <div className="flex flex-wrap gap-2">
                <Link to={ROUTES.MEMBERSHIPS} className="btn btn-primary">
                  Xem gói tập của tôi
                </Link>
                <Link to={ROUTES.PAYMENTS} className="btn btn-secondary">
                  Về trang thanh toán
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {view.kind === 'reconciliation' && (
                <div
                  role="alert"
                  className="space-y-2 rounded-md border border-warn/40 bg-warn-soft px-4 py-3 text-sm text-warn"
                >
                  <p className="font-semibold">
                    {reconciliationGuide.title} (#{view.payment.id})
                  </p>
                  <p className="text-xs leading-relaxed">{reconciliationGuide.body}</p>
                  {view.payment.failureReason && (
                    <p className="text-xs">
                      Chi tiết hệ thống: {localizeFailureReason(view.payment.failureReason)}
                    </p>
                  )}
                </div>
              )}

              {view.kind === 'blocked' && (
                <div
                  role="alert"
                  className="space-y-2 rounded-md border border-warn/40 bg-warn-soft px-4 py-3 text-sm text-warn"
                >
                  <p className="font-semibold">
                    {view.reason === 'unsafe-checkout-url'
                      ? `Thông tin thanh toán của giao dịch #${view.payment.id} không hợp lệ`
                      : view.reason === 'unknown-gateway'
                        ? `Chưa xác định được cổng thanh toán cho giao dịch #${view.payment.id}`
                        : `Giao dịch #${view.payment.id} thuộc cổng thanh toán cũ`}
                  </p>
                  <p className="text-xs leading-relaxed">
                    {view.reason === 'unsafe-checkout-url'
                      ? 'Mã QR từ máy chủ không khớp số tiền hoặc nội dung của giao dịch nên đã bị chặn để tránh chuyển nhầm. Hãy kiểm tra trạng thái hoặc liên hệ quầy lễ tân.'
                      : view.reason === 'unknown-gateway'
                        ? 'Không đủ dữ liệu để hiển thị mã QR an toàn. Đừng chuyển khoản; hãy kiểm tra lại trạng thái hoặc liên hệ quầy lễ tân.'
                        : 'Giao dịch này được tạo trước khi hệ thống chuyển sang VietQR (SePay) nên không thể tiếp tục thanh toán. Không chuyển khoản; hãy liên hệ quầy lễ tân để đối soát.'}
                  </p>
                </div>
              )}

              {view.kind === 'failed' && (
                <div
                  role="status"
                  className="space-y-2 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger"
                >
                  <p className="font-semibold">
                    Phiên thanh toán #{view.payment.id}{' '}
                    {failedState === PaymentOutcomeState.CANCELLED
                      ? 'đã bị hủy'
                      : failedState === PaymentOutcomeState.EXPIRED
                        ? 'đã hết hạn'
                        : 'chưa hoàn tất'}
                  </p>
                  <p className="text-xs leading-relaxed">
                    {isSubscriptionCancelledPayment(view.payment)
                      ? 'Gói đăng ký đã bị hủy nên phiên này được đóng. Tuyệt đối không chuyển khoản vào mã QR cũ: tiền đến muộn sẽ phải đối soát và hoàn tiền thủ công.'
                      : view.retryable
                        ? 'Bạn có thể tạo mã QR mới. Tuyệt đối không chuyển khoản vào mã QR cũ: tiền đến muộn sẽ phải đối soát và hoàn tiền thủ công.'
                        : 'Hệ thống đang chặn tạo mã QR mới để tránh thanh toán trùng. Nếu bạn đã chuyển khoản, hãy liên hệ quầy lễ tân để đối soát.'}
                  </p>
                  {view.payment.failureReason && (
                    <p className="text-xs">
                      Chi tiết hệ thống: {localizeFailureReason(view.payment.failureReason)}
                    </p>
                  )}
                </div>
              )}

              {view.kind === 'unresolved' && (
                <div
                  role="status"
                  className="space-y-1 rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-xs text-warn"
                >
                  <p className="font-semibold">
                    Giao dịch #{view.payment.id} chưa nhận được mã QR từ máy chủ
                  </p>
                  <p className="leading-relaxed">
                    Phiên đã được tạo nhưng chưa có mã QR. Nhấn nút bên dưới để lấy lại mã bằng cùng
                    mã yêu cầu (không tạo giao dịch trùng).
                  </p>
                </div>
              )}

              {view.kind === 'unverified' && (
                <div
                  role={historyFailed ? 'alert' : 'status'}
                  className="space-y-2 rounded-md border border-warn/40 bg-warn-soft px-4 py-3 text-sm text-warn"
                >
                  <p className="font-semibold">
                    {historyFailed
                      ? 'Chưa kiểm tra được lịch sử giao dịch của gói'
                      : 'Đang kiểm tra lịch sử giao dịch của gói…'}
                  </p>
                  <p className="text-xs leading-relaxed">
                    Mã QR chỉ hiện sau khi hệ thống xác nhận gói này không có khoản tiền nào đang
                    cần đối soát, để tránh bạn chuyển khoản hai lần.{' '}
                    {historyFailed
                      ? 'Hệ thống sẽ tự thử lại; bạn cũng có thể nhấn Kiểm tra trạng thái.'
                      : ''}{' '}
                    Nếu bạn đã chuyển khoản trước đó thì đừng chuyển lại.
                  </p>
                </div>
              )}

              {view.kind === 'qr' && !isPastExpiry && <SePayQrPanel transfer={view.transfer} />}
              {view.kind === 'qr' && isPastExpiry && (
                <div
                  role="alert"
                  className="space-y-2 rounded-md border border-warn/40 bg-warn-soft px-4 py-3 text-sm text-warn"
                >
                  <p className="font-semibold">
                    Phiên #{view.payment.id} đã quá hạn — mã QR đã được ẩn
                  </p>
                  <p className="text-xs leading-relaxed">
                    Đừng quét hay chuyển khoản vào mã này nữa. Trạng thái cuối do máy chủ cập nhật
                    (hệ thống đang tự đồng bộ). Nếu bạn đã chuyển khoản trước đó, hãy nhấn{' '}
                    <strong>Kiểm tra trạng thái</strong> hoặc liên hệ quầy lễ tân.
                  </p>
                </div>
              )}

              {canCreateNew && (
                <button
                  type="button"
                  disabled={createCheckout.isPending || verifying || !stateReady}
                  onClick={() => void handleCreateOrRecover()}
                  className="btn btn-primary w-full"
                >
                  {verifying
                    ? 'Đang xác minh giao dịch…'
                    : createCheckout.isPending
                      ? 'Đang tạo mã QR…'
                      : view.kind === 'unresolved' || checkoutError
                        ? 'Thử lại lấy mã QR'
                        : view.kind === 'failed'
                          ? 'Tạo mã QR mới'
                          : 'Tạo mã QR thanh toán'}
                </button>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                {view.kind === 'qr' ? (
                  <SePayCancelDialog
                    key={view.payment.id}
                    payment={view.payment}
                    disabled={createCheckout.isPending || verifying || !readConfirmed}
                    onCancelled={() => {
                      setCreatedPaymentId(null);
                      void handleRefreshStatus();
                    }}
                  />
                ) : (
                  <Link to={ROUTES.PAYMENTS} className="btn btn-secondary btn-sm">
                    Về trang thanh toán
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void handleRefreshStatus()}
                  disabled={paymentsQuery.isFetching || subscriptionsQuery.isFetching}
                  className="btn btn-secondary btn-sm"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Kiểm tra trạng thái
                </button>
              </div>

              {/* BR14: kết quả do webhook SePay gửi cho BE quyết định, FE chỉ đọc lại trạng thái. */}
              <p className="text-xs text-muted">
                Gói chỉ kích hoạt khi trung tâm nhận được tiền (hệ thống tự cập nhật sau vài giây).
                Đóng màn này không hủy phiên thanh toán, mở lại vẫn là giao dịch cũ.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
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
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className={`text-right ${highlight ? 'font-semibold text-content' : 'text-content'}`}>
        {value}
      </dd>
    </div>
  );
}
