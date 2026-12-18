import { pendingForMember, PENDING_CONFLICT } from '@/shared/utils/pendingSubscription';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, ExternalLink, RefreshCw } from 'lucide-react';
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
  useCreatePayosCheckout,
  useMyRealPayments,
  useMySubscriptions,
  useRealPaymentDetail,
} from '@/features/payments/hooks/usePayments';
import {
  getReconciliationGuidance,
  SUBSCRIPTION_STATUS_META,
} from '@/features/payments/paymentStatus';
import {
  buildPayosIdempotencyKey,
  clearPayosRecoveryMarker,
  detectOnlineGateway,
  findBlockingFailedOnlinePayment,
  findReconciliationPayment,
  formatCountdownSeconds,
  getRealPaymentMethodLabel,
  isOwnedPayos502RecoveryPayment,
  isSafeCheckoutUrl,
  parseExpiresAtMs,
  readPayosRecoveryMarker,
  writePayosRecoveryMarker,
  type PayosRecoveryMarker,
} from '@/features/payments/payosCheckout';
import { PaymentFlowStepper } from '@/features/payments/components/PaymentFlowStepper';
import { PaymentStatusBadge } from '@/features/payments/components/PaymentStatusBadge';
import { PayosCancelDialog } from '@/features/payments/components/PayosCancelDialog';
import { PaymentErrorState } from '@/features/payments/components/PaymentNotices';
import type { MemberPaymentRecord, SubscriptionResponseDto } from '@/features/payments/types';

function useRealExpiresAtSeconds(expiresAt: string | null | undefined): number | null {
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

type RealPayosCheckoutProps =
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

function formatCheckoutError(error: unknown): { message: string; canRetrySameKey: boolean } {
  if (error instanceof ApiClientError) {
    if (error.code === 502) {
      return {
        message:
          'Cổng PayOS chưa xác nhận được liên kết thanh toán. Nhấn “Thử lại” để khôi phục bằng cùng mã chống trùng lặp.',
        canRetrySameKey: true,
      };
    }
    if (error.code === 503) {
      return {
        message:
          'Cổng thanh toán PayOS chưa được cấu hình trên máy chủ. Vui lòng liên hệ nhân viên trung tâm hoặc thanh toán tại quầy.',
        canRetrySameKey: false,
      };
    }
    if (error.code === 409) {
      return {
        message:
          error.message ||
          'Gói đăng ký này đã có giao dịch đang xử lý hoặc không còn chờ thanh toán.',
        canRetrySameKey: false,
      };
    }
    return { message: error.message, canRetrySameKey: false };
  }
  if (error instanceof Error) {
    return { message: error.message, canRetrySameKey: true };
  }
  return {
    message: 'Không thể khởi tạo phiên thanh toán PayOS. Vui lòng thử lại.',
    canRetrySameKey: true,
  };
}

interface CreatedPayosBridge {
  payment: MemberPaymentRecord;
  paymentsUpdatedAt: number;
  detailUpdatedAt: number;
}

export function RealPayosCheckout(props: RealPayosCheckoutProps) {
  const navigate = useNavigate();
  const submittingRef = useRef(false);
  const mountedRef = useRef(false);
  const [verifyingCheckout, setVerifyingCheckout] = useState(false);
  const [createdBridge, setCreatedBridge] = useState<CreatedPayosBridge | null>(null);
  const [verifiedPayosIds, setVerifiedPayosIds] = useState<ReadonlySet<number>>(() => new Set());
  const [recoveryMarker, setRecoveryMarker] = useState<PayosRecoveryMarker | null>(() =>
    props.entry === 'subscription'
      ? readPayosRecoveryMarker(props.memberId, props.subscriptionId)
      : null,
  );
  const [checkoutError, setCheckoutError] = useState<{
    message: string;
    canRetrySameKey: boolean;
  } | null>(null);

  const subscriptionsQuery = useMySubscriptions(props.memberId);
  const paymentsQuery = useMyRealPayments(props.memberId);
  const paymentDetailQuery = useRealPaymentDetail(
    props.memberId,
    props.entry === 'payment' ? props.paymentId : 0,
    { enabled: props.entry === 'payment', pollWhilePending: true },
  );
  const createCheckout = useCreatePayosCheckout();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const subscriptions = useMemo(() => subscriptionsQuery.data ?? [], [subscriptionsQuery.data]);
  const payments = useMemo(() => paymentsQuery.data ?? [], [paymentsQuery.data]);

  const targetSubscriptionId =
    props.entry === 'subscription' ? props.subscriptionId : paymentDetailQuery.data?.subscriptionId;

  const effectiveRecoveryMarker = useMemo(() => {
    if (recoveryMarker && recoveryMarker.subscriptionId === targetSubscriptionId) {
      return recoveryMarker;
    }
    if (targetSubscriptionId !== undefined) {
      return readPayosRecoveryMarker(props.memberId, targetSubscriptionId);
    }
    return null;
  }, [props.memberId, recoveryMarker, targetSubscriptionId]);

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

  const paymentsForSubscription = useMemo(
    () =>
      targetSubscriptionId !== undefined
        ? payments.filter((p) => p.subscriptionId === targetSubscriptionId)
        : [],
    [payments, targetSubscriptionId],
  );

  const existingPendingOnline = useMemo(
    () =>
      paymentsForSubscription.find(
        (p) => p.status === PaymentStatus.PENDING && p.method === PaymentMethod.ONLINE,
      ),
    [paymentsForSubscription],
  );

  const existingPaidPayment = useMemo(
    () => paymentsForSubscription.find((p) => p.status === PaymentStatus.PAID),
    [paymentsForSubscription],
  );

  const reconciliationPayment = useMemo(
    () => findReconciliationPayment(paymentsForSubscription),
    [paymentsForSubscription],
  );

  const blockingFailedOnline = useMemo(
    () => findBlockingFailedOnlinePayment(paymentsForSubscription),
    [paymentsForSubscription],
  );

  const retryableFailedOnline = useMemo(
    () =>
      paymentsForSubscription.find(
        (p) =>
          p.method === PaymentMethod.ONLINE &&
          p.status === PaymentStatus.FAILED &&
          p.canRetryOnline === true,
      ) ?? null,
    [paymentsForSubscription],
  );

  const entryPaymentId = props.entry === 'payment' ? props.paymentId : undefined;

  // Luôn ưu tiên dữ liệu BE mới nhất từ query thay vì giữ snapshot cũ của createdBridge.
  const activePayment: MemberPaymentRecord | undefined = useMemo(() => {
    if (props.entry === 'payment') {
      const serverDetail = paymentDetailQuery.data;
      if (createdBridge && createdBridge.payment.id === entryPaymentId) {
        if (
          serverDetail &&
          (serverDetail.status !== PaymentStatus.PENDING ||
            paymentDetailQuery.dataUpdatedAt > createdBridge.detailUpdatedAt ||
            Boolean(serverDetail.checkoutUrl))
        ) {
          return serverDetail;
        }
        return createdBridge.payment;
      }
      return serverDetail;
    }

    if (createdBridge) {
      const serverMatch = paymentsForSubscription.find((p) => p.id === createdBridge.payment.id);
      if (serverMatch) {
        if (serverMatch.status !== PaymentStatus.PENDING) {
          // BE đã chuyển sang FAILED/PAID/REFUNDED/RECONCILIATION_REQUIRED: bỏ snapshot PENDING cũ ngay lập tức.
          return serverMatch.status === PaymentStatus.FAILED ? undefined : serverMatch;
        }
        if (paymentsQuery.dataUpdatedAt > createdBridge.paymentsUpdatedAt) {
          return serverMatch;
        }
      }
      if (
        paymentsQuery.dataUpdatedAt > createdBridge.paymentsUpdatedAt &&
        (existingPaidPayment || reconciliationPayment || blockingFailedOnline)
      ) {
        return existingPaidPayment ?? reconciliationPayment ?? undefined;
      }
      return createdBridge.payment;
    }

    return existingPendingOnline ?? reconciliationPayment ?? undefined;
  }, [
    blockingFailedOnline,
    createdBridge,
    entryPaymentId,
    existingPaidPayment,
    existingPendingOnline,
    paymentDetailQuery.data,
    paymentDetailQuery.dataUpdatedAt,
    paymentsForSubscription,
    paymentsQuery.dataUpdatedAt,
    props.entry,
    reconciliationPayment,
  ]);

  // Chỉ chạy đếm ngược khi BE trả expiresAt hợp lệ cho giao dịch đang PENDING (không tạo timer giả).
  const countdownSeconds = useRealExpiresAtSeconds(
    activePayment?.status === PaymentStatus.PENDING ? activePayment.expiresAt : null,
  );
  const isPastExpectedExpiry = countdownSeconds !== null && countdownSeconds === 0;
  const expiredSyncTriggeredRef = useRef<number | null>(null);

  // Khi chạm mốc expiresAt từ BE, chủ động đồng bộ lại trạng thái từ BE 1 lần (không tự gán EXPIRED).
  useEffect(() => {
    if (!activePayment || activePayment.status !== PaymentStatus.PENDING || !isPastExpectedExpiry) {
      return;
    }
    if (expiredSyncTriggeredRef.current === activePayment.id) return;
    expiredSyncTriggeredRef.current = activePayment.id;
    void paymentsQuery.refetch();
    void subscriptionsQuery.refetch();
    if (props.entry === 'payment') {
      void paymentDetailQuery.refetch();
    }
  }, [
    activePayment,
    isPastExpectedExpiry,
    paymentDetailQuery,
    paymentsQuery,
    props.entry,
    subscriptionsQuery,
  ]);

  // Tự động đồng bộ trạng thái mỗi 3 giây khi đang hiển thị mã QR SePay để tự chuyển sang trang kết quả khi tiền về.
  useEffect(() => {
    if (
      !activePayment ||
      activePayment.status !== PaymentStatus.PENDING ||
      detectOnlineGateway(activePayment) !== 'SEPAY' ||
      isPastExpectedExpiry
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      void paymentsQuery.refetch();
      void subscriptionsQuery.refetch();
      if (props.entry === 'payment') {
        void paymentDetailQuery.refetch();
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [
    activePayment,
    isPastExpectedExpiry,
    paymentDetailQuery,
    paymentsQuery,
    props.entry,
    subscriptionsQuery,
  ]);

  // Khi vào theo paymentId mà giao dịch đã có kết quả cuối cùng → chuyển thẳng sang trang kết quả xác minh.
  useEffect(() => {
    if (
      props.entry === 'payment' &&
      paymentDetailQuery.data &&
      paymentDetailQuery.data.status !== PaymentStatus.PENDING
    ) {
      navigate(paymentResultPath(ROUTES.PAYMENT_RETURN, paymentDetailQuery.data.id), {
        replace: true,
      });
    }
  }, [navigate, paymentDetailQuery.data, props.entry]);

  // Khi vào theo subscriptionId mà BE xác nhận đã có giao dịch PAID (kể cả khi subscription refetch trễ)
  // → chuyển ngay sang trang kết quả xác minh PAID, không giữ giao diện checkout.
  useEffect(() => {
    if (props.entry === 'subscription' && existingPaidPayment) {
      if (targetSubscriptionId !== undefined) {
        clearPayosRecoveryMarker(props.memberId, targetSubscriptionId);
      }
      navigate(paymentResultPath(ROUTES.PAYMENT_RETURN, existingPaidPayment.id), { replace: true });
    }
  }, [existingPaidPayment, navigate, props.entry, props.memberId, targetSubscriptionId]);

  // Xóa dấu vết recovery 502 trong sessionStorage khi giao dịch đã rời PENDING hoặc đã có link PayOS hợp lệ.
  const recoveryMarkerStillNeeded =
    effectiveRecoveryMarker !== null &&
    blockingFailedOnline === null &&
    existingPaidPayment === undefined &&
    !(
      activePayment !== undefined &&
      activePayment.status === PaymentStatus.PENDING &&
      isSafeCheckoutUrl(activePayment.checkoutUrl) &&
      (detectOnlineGateway(activePayment) === 'PAYOS' ||
        detectOnlineGateway(activePayment) === 'SEPAY' ||
        (activePayment.provider == null && verifiedPayosIds.has(activePayment.id)))
    );

  useEffect(() => {
    if (
      targetSubscriptionId !== undefined &&
      effectiveRecoveryMarker &&
      !recoveryMarkerStillNeeded
    ) {
      clearPayosRecoveryMarker(props.memberId, targetSubscriptionId);
    }
  }, [effectiveRecoveryMarker, props.memberId, recoveryMarkerStillNeeded, targetSubscriptionId]);

  // Xử lý lỗi tải ban đầu
  if (props.entry === 'payment') {
    if (paymentDetailQuery.isPending) {
      return (
        <p role="status" aria-live="polite" className="text-sm text-muted">
          Đang tải thông tin giao dịch…
        </p>
      );
    }
    if (paymentDetailQuery.error) {
      return (
        <section className="space-y-3" aria-labelledby="real-checkout-error-heading">
          <h1 id="real-checkout-error-heading" className="text-xl font-bold text-content">
            Không thể tải phiên thanh toán
          </h1>
          <PaymentErrorState
            error={
              paymentDetailQuery.error instanceof ApiClientError &&
              paymentDetailQuery.error.code === 404
                ? new Error('Không tìm thấy giao dịch thanh toán này.')
                : paymentDetailQuery.error
            }
          />
          <button
            type="button"
            onClick={() => void paymentDetailQuery.refetch()}
            className="btn btn-secondary"
          >
            Thử lại
          </button>
        </section>
      );
    }
    if (paymentDetailQuery.data && paymentDetailQuery.data.method !== PaymentMethod.ONLINE) {
      return (
        <section className="space-y-3" aria-labelledby="real-checkout-method-heading">
          <h1 id="real-checkout-method-heading" className="text-xl font-bold text-content">
            Giao dịch không hỗ trợ thanh toán trực tuyến
          </h1>
          <PaymentErrorState
            error={
              new Error(
                `Giao dịch #${paymentDetailQuery.data.id} dùng phương thức ${getRealPaymentMethodLabel(paymentDetailQuery.data)}, không thuộc luồng thanh toán PayOS.`,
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
          <PaymentErrorState error={subscriptionsQuery.error} />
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

  const gateway = activePayment ? detectOnlineGateway(activePayment) : null;
  const isVnpayPayment = gateway === 'VNPAY';
  const isSepayPayment = gateway === 'SEPAY';
  const isConfirmedPayosPayment =
    activePayment !== undefined &&
    (gateway === 'PAYOS' ||
      gateway === 'SEPAY' ||
      (gateway === 'UNKNOWN' && verifiedPayosIds.has(activePayment.id)));
  const isOwned502Recovery =
    activePayment !== undefined &&
    recoveryMarkerStillNeeded &&
    isOwnedPayos502RecoveryPayment(activePayment, effectiveRecoveryMarker);
  const rawCheckoutUrl = activePayment?.checkoutUrl ?? null;
  const hasSafeCheckoutUrl = isSafeCheckoutUrl(rawCheckoutUrl);
  const hasUnsafeCheckoutUrl = Boolean(rawCheckoutUrl) && !hasSafeCheckoutUrl;
  const effectiveReconciliation =
    activePayment?.status === PaymentStatus.RECONCILIATION_REQUIRED
      ? activePayment
      : reconciliationPayment;
  const isAcceptedUnresolvedPending =
    activePayment?.status === PaymentStatus.PENDING &&
    activePayment.checkoutUrl === null &&
    (activePayment.provider === 'PAYOS' || verifiedPayosIds.has(activePayment.id));
  const isUnknownUnverifiedProvider =
    activePayment !== undefined &&
    activePayment.status === PaymentStatus.PENDING &&
    !hasUnsafeCheckoutUrl &&
    !isVnpayPayment &&
    !isConfirmedPayosPayment &&
    !isOwned502Recovery;
  const isSubscriptionPending =
    matchedSubscription === undefined ||
    matchedSubscription.status === SubscriptionStatus.PENDING_PAYMENT;
  const pendingConflict = pendingForMember(subscriptions).conflict;
  const checkoutReadConfirmed =
    subscriptionsQuery.isSuccess &&
    !subscriptionsQuery.isFetching &&
    paymentsQuery.isSuccess &&
    !paymentsQuery.isFetching &&
    (props.entry !== 'payment' || (paymentDetailQuery.isSuccess && !paymentDetailQuery.isFetching));
  const checkoutStateReady =
    !pendingConflict &&
    checkoutReadConfirmed &&
    matchedSubscription?.status === SubscriptionStatus.PENDING_PAYMENT;

  const idempotencyKey =
    targetSubscriptionId !== undefined
      ? (effectiveRecoveryMarker?.idempotencyKey ??
        buildPayosIdempotencyKey(targetSubscriptionId, paymentsForSubscription))
      : null;

  async function handleStartOrRecoverPayosCheckout() {
    if (
      submittingRef.current ||
      createCheckout.isPending ||
      !checkoutStateReady ||
      targetSubscriptionId === undefined ||
      !idempotencyKey ||
      isVnpayPayment ||
      hasUnsafeCheckoutUrl ||
      isUnknownUnverifiedProvider ||
      isPastExpectedExpiry ||
      effectiveReconciliation !== null ||
      (!activePayment && blockingFailedOnline !== null)
    ) {
      return;
    }

    // Nếu đã có sẵn giao dịch PayOS PENDING kèm checkoutUrl hợp lệ thì tái sử dụng, không gọi POST trùng.
    if (
      activePayment?.status === PaymentStatus.PENDING &&
      isConfirmedPayosPayment &&
      hasSafeCheckoutUrl
    ) {
      return;
    }

    submittingRef.current = true;
    setCheckoutError(null);
    setVerifyingCheckout(true);
    try {
      const [latestPayments, latestSubscriptions] = await Promise.all([
        paymentsQuery.refetch({ throwOnError: true }),
        subscriptionsQuery.refetch({ throwOnError: true }),
      ]);
      if (!mountedRef.current) {
        submittingRef.current = false;
        return;
      }
      const currentSubscription = latestSubscriptions.data?.find(
        (item) => item.id === targetSubscriptionId,
      );
      const currentPayments = latestPayments.data?.filter(
        (item) => item.subscriptionId === targetSubscriptionId,
      );
      const pendingPayments = currentPayments?.filter(
        (item) => item.status === PaymentStatus.PENDING,
      );
      const changedPending = pendingPayments?.some(
        (item) =>
          item.id !== activePayment?.id ||
          item.checkoutUrl !== null ||
          detectOnlineGateway(item) === 'VNPAY' ||
          item.canRetryOnline === false ||
          (item.expiresAt !== null && Date.parse(item.expiresAt) <= Date.now()) ||
          (detectOnlineGateway(item) !== 'PAYOS' &&
            detectOnlineGateway(item) !== 'SEPAY' &&
            !verifiedPayosIds.has(item.id) &&
            !isOwnedPayos502RecoveryPayment(item, effectiveRecoveryMarker)),
      );
      if (
        pendingForMember(latestSubscriptions.data).conflict ||
        !currentPayments ||
        currentSubscription?.status !== SubscriptionStatus.PENDING_PAYMENT ||
        currentPayments.some((item) => item.status === PaymentStatus.PAID) ||
        findReconciliationPayment(currentPayments) ||
        findBlockingFailedOnlinePayment(currentPayments) ||
        changedPending ||
        (activePayment?.status === PaymentStatus.PENDING && !pendingPayments?.length) ||
        idempotencyKey !==
          (effectiveRecoveryMarker?.idempotencyKey ??
            buildPayosIdempotencyKey(targetSubscriptionId, currentPayments))
      ) {
        throw new Error(
          'Trạng thái thanh toán đã thay đổi. Kiểm tra giao dịch trước khi tạo liên kết.',
        );
      }
    } catch (error) {
      if (mountedRef.current) {
        setCheckoutError({
          message:
            error instanceof ApiClientError
              ? 'Chưa xác minh được giao dịch. Kiểm tra trạng thái trước khi tạo liên kết.'
              : error instanceof Error
                ? error.message
                : 'Chưa xác minh được giao dịch.',
          canRetrySameKey: false,
        });
      }
      submittingRef.current = false;
      return;
    } finally {
      if (mountedRef.current) setVerifyingCheckout(false);
    }
    const optimisticMarker: PayosRecoveryMarker = {
      memberId: props.memberId,
      subscriptionId: targetSubscriptionId,
      idempotencyKey,
      paymentId: activePayment?.id,
    };
    writePayosRecoveryMarker(optimisticMarker);
    setRecoveryMarker(optimisticMarker);

    try {
      const payment = await createCheckout.mutateAsync({
        subscriptionId: targetSubscriptionId,
        idempotencyKey,
      });
      setVerifiedPayosIds((prev) => {
        const next = new Set(prev);
        next.add(payment.id);
        return next;
      });
      clearPayosRecoveryMarker(props.memberId, targetSubscriptionId);
      setRecoveryMarker(null);
      setCreatedBridge({
        payment,
        paymentsUpdatedAt: paymentsQuery.dataUpdatedAt,
        detailUpdatedAt: paymentDetailQuery.dataUpdatedAt,
      });
    } catch (error) {
      // 503 (PayOS chưa cấu hình) không tạo phiên PayOS nên phải xóa recovery marker;
      // chỉ giữ marker cho lỗi mạng hoặc 500/502/504 có thể đã ghi Payment PENDING chưa có checkoutUrl.
      const isPotential502OrNetwork =
        !(error instanceof ApiClientError) || (error.code >= 500 && error.code !== 503);
      const refreshed = await paymentsQuery.refetch();
      const refreshedPending = (refreshed.isSuccess ? refreshed.data : undefined)?.find(
        (p) =>
          p.subscriptionId === targetSubscriptionId &&
          p.status === PaymentStatus.PENDING &&
          p.method === PaymentMethod.ONLINE,
      );

      if (
        refreshedPending &&
        (detectOnlineGateway(refreshedPending) === 'PAYOS' ||
          detectOnlineGateway(refreshedPending) === 'SEPAY') &&
        isSafeCheckoutUrl(refreshedPending.checkoutUrl)
      ) {
        // Tab/phiên khác đã hoàn tất tạo link PayOS hợp lệ → dùng trực tiếp từ query BE mới nhất.
        clearPayosRecoveryMarker(props.memberId, targetSubscriptionId);
        setRecoveryMarker(null);
        setCreatedBridge(null);
        setCheckoutError(null);
      } else if (
        isPotential502OrNetwork &&
        refreshedPending &&
        refreshedPending.provider !== 'VNPAY' &&
        refreshedPending.checkoutUrl === null &&
        refreshedPending.transactionReference === null
      ) {
        // BE vừa giữ Payment PENDING chưa có checkoutUrl sau 502/timeout → gắn đúng paymentId để cho phép khôi phục cùng key.
        const boundMarker: PayosRecoveryMarker = {
          ...optimisticMarker,
          paymentId: refreshedPending.id,
        };
        writePayosRecoveryMarker(boundMarker);
        setRecoveryMarker(boundMarker);
        setCreatedBridge(null);
        setCheckoutError(formatCheckoutError(error));
      } else {
        // Các lỗi 4xx (đặc biệt 409 khi đã có giao dịch VNPAY/UNKNOWN khác) hoặc 503:
        // xóa marker để không bao giờ nhận nhầm giao dịch không rõ provider là PayOS recovery.
        if (!isPotential502OrNetwork) {
          clearPayosRecoveryMarker(props.memberId, targetSubscriptionId);
          setRecoveryMarker(null);
        }
        setCreatedBridge(null);
        setCheckoutError(formatCheckoutError(error));
      }
      void subscriptionsQuery.refetch();
    } finally {
      submittingRef.current = false;
    }
  }

  async function handleRefreshStatus() {
    setCheckoutError(null);
    const [paymentsResult, , detailResult] = await Promise.all([
      paymentsQuery.refetch(),
      subscriptionsQuery.refetch(),
      props.entry === 'payment' ? paymentDetailQuery.refetch() : Promise.resolve(null),
    ]);
    // Khi refetch BE thành công, bỏ snapshot bridge cũ để UI luôn hiển thị trạng thái BE mới nhất.
    if (
      (props.entry === 'subscription' && !paymentsResult.isError) ||
      (props.entry === 'payment' && detailResult && !detailResult.isError)
    ) {
      setCreatedBridge(null);
    }
  }

  const memberReconciliationGuide = getReconciliationGuidance(UserRole.MEMBER);

  if (pendingConflict) return <p role="alert">{PENDING_CONFLICT}</p>;
  return (
    <div className="space-y-5">
      <PaymentFlowStepper
        payment={activePayment ?? effectiveReconciliation ?? blockingFailedOnline}
        subscriptionStatus={matchedSubscription?.status ?? null}
        hasSafeCheckoutUrl={hasSafeCheckoutUrl}
        hasReconciliationBlock={effectiveReconciliation !== null}
        hasBlockingFailure={!activePayment && blockingFailedOnline !== null}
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

        {/* Cột phải: số tiền và thao tác PayOS, đếm ngược theo expiresAt thật từ BE */}
        <section className="space-y-4">
          <p className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span>Cần thanh toán</span>
            <b className="font-display text-[44px] leading-none font-extrabold tabular-nums">
              {formatCurrencyVND(activePayment?.amount ?? matchedSubscription?.price ?? 0)}
            </b>
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
            <div>
              <h2 className="text-base font-semibold text-content">
                {isSepayPayment ? 'Quét mã QR chuyển khoản SePay' : 'Quét mã thanh toán VietQR'}
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {isSepayPayment
                  ? 'Mở app ngân hàng quét mã QR bên dưới. Hệ thống tự động xác nhận ngay khi nhận được tiền.'
                  : 'Mã QR chuyển khoản VietQR, dùng app ngân hàng nào cũng được.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {countdownSeconds !== null && (
                <span
                  role="status"
                  aria-live="polite"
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
                  Sẵn sàng tạo mã QR thanh toán
                </span>
              )}
            </div>
          </div>

          {paymentsQuery.error && (
            <PaymentErrorState
              error={
                new Error(`Không thể đồng bộ danh sách giao dịch: ${paymentsQuery.error.message}`)
              }
            />
          )}

          {checkoutError && <PaymentErrorState error={new Error(checkoutError.message)} />}

          {hasUnsafeCheckoutUrl && (
            <PaymentErrorState
              error={
                new Error(
                  'Liên kết thanh toán từ máy chủ không hợp lệ hoặc không an toàn. Đã chặn chuyển hướng.',
                )
              }
            />
          )}

          {isVnpayPayment ? (
            <div
              role="alert"
              className="rounded-md border border-warn/40 bg-warn-soft px-4 py-3 text-sm text-warn"
            >
              Giao dịch #{activePayment?.id} đang chờ thanh toán qua <strong>VNPAY</strong>. Giai
              đoạn hiện tại chỉ hỗ trợ khởi tạo và tiếp tục thanh toán qua <strong>PayOS</strong>{' '}
              (chưa tích hợp VNPAY).
            </div>
          ) : isUnknownUnverifiedProvider ? (
            <div className="space-y-3">
              <div
                role="alert"
                className="space-y-2 rounded-md border border-warn/40 bg-warn-soft px-4 py-3 text-sm text-warn"
              >
                <p className="font-semibold">
                  Chưa xác định được cổng thanh toán cho giao dịch #{activePayment?.id}
                </p>
                <p className="text-xs leading-relaxed text-warn">
                  Liên kết thanh toán đang khóa để tránh chuyển tiền nhầm cổng hoặc thu tiền trùng.
                  Kiểm tra lại trạng thái hoặc liên hệ quầy lễ tân.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link to={ROUTES.PAYMENTS} className="btn btn-secondary btn-sm">
                  Về trang thanh toán
                </Link>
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
            </div>
          ) : !isSubscriptionPending && matchedSubscription ? (
            <div className="space-y-3 rounded-lg border border-line bg-raised p-4 text-sm text-content">
              <p>
                Gói đăng ký #{matchedSubscription.id} hiện ở trạng thái{' '}
                <strong>{SUBSCRIPTION_STATUS_META[matchedSubscription.status].label}</strong>, không
                còn chờ thanh toán.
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
              {effectiveReconciliation ? (
                <div
                  role="alert"
                  className="space-y-2 rounded-md border border-warn/40 bg-warn-soft px-4 py-3 text-sm text-warn"
                >
                  <p className="font-semibold">
                    {memberReconciliationGuide.title} (#{effectiveReconciliation.id})
                  </p>
                  <p className="text-xs leading-relaxed text-warn">
                    {memberReconciliationGuide.body}
                  </p>
                  {effectiveReconciliation.failureReason && (
                    <p className="text-xs text-warn">
                      Chi tiết hệ thống: {effectiveReconciliation.failureReason}
                    </p>
                  )}
                </div>
              ) : !activePayment && blockingFailedOnline ? (
                <div
                  role="alert"
                  className="space-y-2 rounded-md border border-warn/40 bg-warn-soft px-4 py-3 text-sm text-warn"
                >
                  <p className="font-semibold">
                    Tạm khóa tạo liên kết PayOS mới để tránh thanh toán trùng
                  </p>
                  <p className="text-xs leading-relaxed text-warn">
                    Gói đăng ký này đã có giao dịch trực tuyến{' '}
                    <strong>#{blockingFailedOnline.id}</strong> ở trạng thái{' '}
                    <strong>Thất bại</strong>
                    {blockingFailedOnline.failureReason
                      ? ` (${blockingFailedOnline.failureReason})`
                      : ''}
                    . Vì liên kết PayOS cũ chưa được hủy trên cổng thanh toán và vẫn có thể nhận
                    webhook trễ, hệ thống không cho phép tạo thêm link PayOS thứ hai cho cùng gói.
                  </p>
                  {blockingFailedOnline.cancelledAt && (
                    <p className="text-xs text-warn tabular-nums">
                      Ghi nhận hủy lúc: {formatDateTimeVN(blockingFailedOnline.cancelledAt)}
                    </p>
                  )}
                  <p className="text-xs text-warn">
                    Nếu bạn đã chuyển khoản trước đó, hãy nhấn <strong>Kiểm tra trạng thái</strong>;
                    hoặc liên hệ quầy lễ tân để đối soát và hỗ trợ thanh toán.
                  </p>
                  <button type="button" disabled className="btn btn-secondary">
                    Tạo lượt thanh toán mới
                  </button>
                </div>
              ) : activePayment?.status === PaymentStatus.PENDING && isPastExpectedExpiry ? (
                <div
                  role="alert"
                  className="space-y-2 rounded-md border border-warn/40 bg-warn-soft px-4 py-3 text-sm text-warn"
                >
                  <p className="font-semibold">
                    Phiên thanh toán #{activePayment.id} đã chạm mốc hết hạn dự kiến
                  </p>
                  <p className="text-xs leading-relaxed text-warn">
                    Tạm ẩn nút chuyển sang PayOS để tránh chuyển tiền vào liên kết sắp/đã hết hạn.
                    Trạng thái cuối sẽ do máy chủ cập nhật (cron định kỳ hoặc webhook nếu bạn đã
                    chuyển khoản). Vui lòng nhấn <strong>Kiểm tra trạng thái</strong>.
                  </p>
                </div>
              ) : activePayment?.status === PaymentStatus.PENDING && hasUnsafeCheckoutUrl ? (
                <p className="text-xs text-muted">
                  Vui lòng nhấn <strong>Kiểm tra trạng thái</strong> hoặc liên hệ quản trị viên để
                  kiểm tra liên kết thanh toán của giao dịch #{activePayment.id}.
                </p>
              ) : activePayment?.status === PaymentStatus.PENDING &&
                isSepayPayment &&
                hasSafeCheckoutUrl &&
                rawCheckoutUrl ? (
                <div className="space-y-4 rounded-lg border border-line bg-surface p-4 text-center">
                  <img
                    src={rawCheckoutUrl}
                    alt={`Mã QR chuyển khoản SePay cho giao dịch #${activePayment.id}`}
                    className="mx-auto h-60 w-60 rounded-lg border border-line bg-white object-contain p-2"
                  />
                  <div className="space-y-1.5 rounded-md bg-raised p-3 text-left text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted">Số tiền chuyển khoản</span>
                      <strong className="font-semibold text-content tabular-nums">
                        {formatCurrencyVND(activePayment.amount)}
                      </strong>
                    </div>
                    {activePayment.transactionReference && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted">Nội dung chuyển khoản</span>
                        <strong className="font-mono text-sm font-bold text-brand-ink">
                          {activePayment.transactionReference}
                        </strong>
                      </div>
                    )}
                  </div>
                  <p role="status" aria-live="polite" className="text-xs text-muted">
                    Đang chờ tiền về tài khoản (tự động kiểm tra mỗi 3 giây)… Sau khi chuyển khoản
                    đúng số tiền và nội dung, màn hình sẽ tự chuyển sang trang xác nhận thành công.
                  </p>
                </div>
              ) : activePayment?.status === PaymentStatus.PENDING &&
                isConfirmedPayosPayment &&
                hasSafeCheckoutUrl &&
                rawCheckoutUrl ? (
                <div className="space-y-3">
                  <a
                    href={checkoutReadConfirmed ? rawCheckoutUrl : undefined}
                    aria-disabled={!checkoutReadConfirmed || undefined}
                    rel="noopener noreferrer"
                    className="btn btn-primary w-full"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    Mở trang thanh toán PayOS
                  </a>
                  <p className="text-xs text-muted">
                    Liên kết thanh toán đã sẵn sàng cho giao dịch #{activePayment.id}. Nhấn nút trên
                    để chuyển sang cổng PayOS và hoàn tất chuyển khoản VietQR.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {activePayment?.status === PaymentStatus.PENDING && !rawCheckoutUrl && (
                    <div
                      role="status"
                      className="space-y-1 rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-xs text-warn"
                    >
                      <p className="font-semibold">
                        Phiên thanh toán #{activePayment.id} chưa nhận được liên kết từ cổng (202
                        Accepted)
                      </p>
                      <p className="leading-relaxed text-warn">
                        {isAcceptedUnresolvedPending
                          ? 'Trạng thái phiên thanh toán chưa được xác nhận hoàn tất. Vui lòng không thanh toán lại hoặc nộp tiền tại quầy cho đến khi đối soát xong; bạn có thể nhấn Kiểm tra trạng thái hoặc khôi phục bằng cùng mã chống trùng lặp.'
                          : 'Giao dịch đã được tạo nhưng chưa nhận được liên kết PayOS. Nhấn nút bên dưới để khôi phục bằng cùng mã chống trùng lặp.'}
                      </p>
                    </div>
                  )}
                  {!activePayment && retryableFailedOnline && (
                    <p className="rounded-md border border-ok/40 bg-ok-soft px-3 py-2 text-xs text-ok">
                      Liên kết PayOS trước (#{retryableFailedOnline.id}) đã được cổng xác nhận đóng.
                      Bạn có thể tạo liên kết thanh toán PayOS mới cho gói đăng ký này.
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={
                      createCheckout.isPending ||
                      verifyingCheckout ||
                      !checkoutStateReady ||
                      targetSubscriptionId === undefined ||
                      activePayment?.canRetryOnline === false
                    }
                    onClick={() => void handleStartOrRecoverPayosCheckout()}
                    className="btn btn-primary w-full"
                  >
                    {verifyingCheckout
                      ? 'Đang xác minh giao dịch…'
                      : createCheckout.isPending
                        ? 'Đang tạo mã QR…'
                        : checkoutError?.canRetrySameKey ||
                            (activePayment?.status === PaymentStatus.PENDING && !rawCheckoutUrl)
                          ? 'Thử lại tạo mã QR thanh toán'
                          : retryableFailedOnline
                            ? 'Tạo mã QR thanh toán mới'
                            : 'Tạo mã QR thanh toán'}
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                {activePayment?.status === PaymentStatus.PENDING && isConfirmedPayosPayment && (
                  <PayosCancelDialog
                    key={activePayment.id}
                    payment={activePayment}
                    disabled={
                      createCheckout.isPending || verifyingCheckout || !checkoutReadConfirmed
                    }
                    onCancelled={(updated) => {
                      if (updated.status === PaymentStatus.RECONCILIATION_REQUIRED) {
                        setCreatedBridge({
                          payment: updated,
                          paymentsUpdatedAt: paymentsQuery.dataUpdatedAt,
                          detailUpdatedAt: paymentDetailQuery.dataUpdatedAt,
                        });
                      } else {
                        setCreatedBridge(null);
                      }
                      void handleRefreshStatus();
                    }}
                  />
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

              {/* BR14: kết quả do webhook PayOS gửi cho BE quyết định, FE chỉ đọc lại trạng thái. */}
              <p className="text-xs text-muted">
                Gói chỉ kích hoạt khi trung tâm nhận được xác nhận từ PayOS. Đóng màn này không hủy
                phiên thanh toán, mở lại vẫn là giao dịch cũ.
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
