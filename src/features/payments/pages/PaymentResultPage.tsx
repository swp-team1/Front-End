import { type ReactNode, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import {
  PaymentMethod,
  PaymentStatus,
  SubscriptionStatus,
  UserRole,
} from '@/shared/constants/enums';
import {
  paymentCheckoutPath,
  paymentSubscriptionCheckoutPath,
  ROUTES,
} from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { formatCurrencyVND, formatDateTimeVN } from '@/shared/utils/format';
import { StatusBadge } from '@/shared/components/StatusBadge';
import {
  MockPaymentUiState,
  type MemberPaymentRecord,
  type PaymentItem,
} from '@/features/payments/types';
import { useRetryMockCheckout } from '@/features/payments/hooks/usePaymentWrites';
import {
  PAYMENT_QUERY_KEYS,
  SUBSCRIPTION_QUERY_KEYS,
  useMySubscriptions,
  usePayment,
  usePaymentInvoice,
  useRealPaymentDetail,
} from '@/features/payments/hooks/usePayments';
import {
  canContinueCheckout,
  getPaymentDisplayState,
  getReconciliationGuidance,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATE_META,
  SUBSCRIPTION_STATUS_META,
} from '@/features/payments/paymentStatus';
import {
  detectOnlineGateway,
  getRealPaymentMethodLabel,
  isSafeCheckoutUrl,
  resolveCallbackPaymentId,
} from '@/features/payments/payosCheckout';
import { PaymentFlowStepper } from '@/features/payments/components/PaymentFlowStepper';
import { PaymentPageShell } from '@/features/payments/components/PaymentPageShell';
import { PaymentStatusBadge } from '@/features/payments/components/PaymentStatusBadge';
import { DownloadInvoicePdfButton } from '@/features/payments/components/DownloadInvoicePdfButton';
import {
  MockDataNotice,
  NotSupportedTag,
  PaymentErrorState,
} from '@/features/payments/components/PaymentNotices';

interface PaymentResultPageProps {
  // 'return' = PayOS chuyển về /payments/return, 'cancel' = chuyển về /payments/cancel
  source: 'return' | 'cancel';
  memberId: number;
}

/**
 * Trang cổng thanh toán chuyển người dùng về sau khi thanh toán.
 * BR14: không tin tham số status/code/cancel gắn trên URL; luôn hỏi lại trạng thái
 * thanh toán từ hệ thống (GET /api/v1/payments/{id}) và chỉ hiển thị đúng trạng thái đó.
 */
export function PaymentResultPage({ source, memberId }: PaymentResultPageProps) {
  const [searchParams] = useSearchParams();
  const paymentId = resolveCallbackPaymentId(searchParams);

  return (
    <PaymentPageShell>
      {USE_MOCK_API && <MockDataNotice />}
      {paymentId === null ? (
        <section className="space-y-3" aria-labelledby="result-invalid-heading">
          <h1 id="result-invalid-heading" className="text-xl font-bold text-content">
            Không thể xác minh thanh toán
          </h1>
          <PaymentErrorState error={new Error('Mã thanh toán không hợp lệ.')} />
          <BackToPaymentsLink />
        </section>
      ) : USE_MOCK_API ? (
        <MockPaymentResult
          key={paymentId}
          paymentId={paymentId}
          source={source}
          memberId={memberId}
        />
      ) : (
        <RealPaymentResult
          key={paymentId}
          paymentId={paymentId}
          source={source}
          memberId={memberId}
        />
      )}
    </PaymentPageShell>
  );
}

function RealPaymentResult({
  paymentId,
  source,
  memberId,
}: PaymentResultPageProps & { paymentId: number }) {
  const queryClient = useQueryClient();
  const location = useLocation();
  const lastSyncedStatusRef = useRef<PaymentStatus | null>(null);

  const paymentQuery = useRealPaymentDetail(memberId, paymentId, { pollWhilePending: true });
  const subscriptionsQuery = useMySubscriptions(memberId);
  const payment = paymentQuery.error ? undefined : paymentQuery.data;
  const isPaid = payment?.status === PaymentStatus.PAID;
  const invoiceQuery = usePaymentInvoice(memberId, paymentId, Boolean(isPaid));

  // Làm mới danh sách, hóa đơn và gói đăng ký khi BE xác nhận một trạng thái cuối.
  useEffect(() => {
    if (!payment || payment.status === PaymentStatus.PENDING) return;
    if (lastSyncedStatusRef.current === payment.status) return;
    lastSyncedStatusRef.current = payment.status;
    void queryClient.invalidateQueries({ queryKey: PAYMENT_QUERY_KEYS.realMine(memberId) });
    void queryClient.invalidateQueries({ queryKey: PAYMENT_QUERY_KEYS.realInvoices(memberId) });
    void queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_QUERY_KEYS.all });
  }, [memberId, payment, queryClient]);

  if (paymentQuery.error) {
    return (
      <section className="space-y-3" aria-labelledby="result-error-heading">
        <h1 id="result-error-heading" className="text-xl font-bold text-content">
          Không thể kiểm tra thanh toán
        </h1>
        <PaymentErrorState
          error={
            paymentQuery.error instanceof ApiClientError && paymentQuery.error.code === 404
              ? new Error('Không tìm thấy giao dịch thanh toán này.')
              : paymentQuery.error
          }
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void paymentQuery.refetch()}
            className="btn btn-secondary"
          >
            Thử lại
          </button>
          <BackToPaymentsLink />
        </div>
      </section>
    );
  }

  if (!paymentQuery.isFetchedAfterMount || !payment) {
    return (
      <p role="status" aria-live="polite" className="text-sm text-muted">
        Đang xác minh trạng thái thanh toán từ hệ thống…
      </p>
    );
  }

  const linkedSubscription = subscriptionsQuery.data?.find((s) => s.id === payment.subscriptionId);
  const packageLabel =
    linkedSubscription?.membershipPackageName ?? `Đăng ký #${payment.subscriptionId}`;
  const invoice = invoiceQuery.error ? undefined : invoiceQuery.data;
  const gateway = detectOnlineGateway(payment);
  const safeCheckoutUrl =
    (gateway === 'PAYOS' || gateway === 'SEPAY') && isSafeCheckoutUrl(payment.checkoutUrl)
      ? payment.checkoutUrl
      : null;

  if (payment.status === PaymentStatus.PAID) {
    return (
      <RealResultCard
        tone="success"
        title="Thanh toán thành công"
        description="Hệ thống đã xác nhận thanh toán và cập nhật gói tập của bạn."
        payment={payment}
        packageLabel={packageLabel}
        invoiceNumber={invoice?.invoiceNumber ?? null}
        subscriptionStatus={linkedSubscription?.status ?? null}
      >
        <Link
          to={ROUTES.MEMBERSHIPS}
          className="block rounded-md bg-brand py-2.5 text-center text-sm font-semibold text-on-brand hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Xem gói tập của tôi
        </Link>
        <BackToPaymentsLink />
        <Link
          to={ROUTES.DASHBOARD}
          className="block rounded-md border border-line py-2.5 text-center text-sm font-medium text-content hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Về trang tổng quan
        </Link>
        <DownloadInvoicePdfButton
          key={payment.id}
          paymentId={payment.id}
          invoiceNumber={invoice?.invoiceNumber}
        />
      </RealResultCard>
    );
  }

  if (payment.status === PaymentStatus.PENDING) {
    const canResumePayos =
      payment.method === PaymentMethod.ONLINE && (gateway === 'PAYOS' || gateway === 'SEPAY');
    const isUnknownOnlinePending = payment.method === PaymentMethod.ONLINE && gateway === 'UNKNOWN';
    const isVnpayPending = payment.method === PaymentMethod.ONLINE && gateway === 'VNPAY';
    const isPastExpectedExpiry =
      payment.expiresAt !== null &&
      Number.isFinite(Date.parse(payment.expiresAt)) &&
      Date.parse(payment.expiresAt) <= Date.now();
    return (
      <RealResultCard
        tone="pending"
        title={source === 'cancel' ? 'Bạn đã rời trang thanh toán' : 'Đang chờ hệ thống xác nhận'}
        description={
          source === 'cancel'
            ? 'Giao dịch trên hệ thống hiện vẫn ở trạng thái Chờ thanh toán. Tạm khóa nút hủy trực tiếp để tránh thanh toán trùng nếu liên kết PayOS cũ vẫn nhận webhook trễ; bạn có thể kiểm tra lại trạng thái hoặc quay lại mở link hiện có.'
            : 'Hệ thống chỉ xác nhận thành công sau khi nhận webhook hợp lệ từ cổng thanh toán. Trang đang tự kiểm tra lại trạng thái.'
        }
        payment={payment}
        packageLabel={packageLabel}
        invoiceNumber={null}
        subscriptionStatus={linkedSubscription?.status ?? null}
      >
        {isVnpayPending && (
          <p
            role="alert"
            className="rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-xs text-warn"
          >
            Giao dịch đang chờ qua VNPAY. Giai đoạn hiện tại chưa hỗ trợ tiếp tục thanh toán VNPAY.
          </p>
        )}
        {isUnknownOnlinePending && (
          <p
            role="alert"
            className="rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-xs text-warn"
          >
            Chưa xác định được cổng thanh toán cho giao dịch #{payment.id}. Vui lòng kiểm tra lại
            trạng thái hoặc liên hệ quầy lễ tân.
          </p>
        )}
        {canResumePayos && safeCheckoutUrl && !isPastExpectedExpiry && (
          <a
            href={safeCheckoutUrl}
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-md bg-brand py-2.5 text-center text-sm font-semibold text-on-brand hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Mở lại trang thanh toán PayOS
          </a>
        )}
        {canResumePayos && !safeCheckoutUrl && !isPastExpectedExpiry && (
          <Link
            to={paymentCheckoutPath(payment.id)}
            state={{ background: location }}
            className="block rounded-md bg-brand py-2.5 text-center text-sm font-semibold text-on-brand hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Quay lại phiên thanh toán
          </Link>
        )}
        <button
          type="button"
          onClick={() => void paymentQuery.refetch()}
          disabled={paymentQuery.isFetching}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-line bg-surface py-2.5 text-sm font-medium text-content hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-60"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Kiểm tra lại trạng thái
        </button>
        <BackToPaymentsLink />
      </RealResultCard>
    );
  }

  if (payment.status === PaymentStatus.RECONCILIATION_REQUIRED) {
    const guide = getReconciliationGuidance(UserRole.MEMBER);
    return (
      <RealResultCard
        tone="reconciliation"
        title={guide.title}
        description={guide.body}
        payment={payment}
        packageLabel={packageLabel}
        invoiceNumber={null}
        subscriptionStatus={linkedSubscription?.status ?? null}
      >
        <button
          type="button"
          onClick={() => void paymentQuery.refetch()}
          disabled={paymentQuery.isFetching}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-line bg-surface py-2.5 text-sm font-medium text-content hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-60"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Kiểm tra lại trạng thái
        </button>
        <BackToPaymentsLink />
      </RealResultCard>
    );
  }

  if (payment.status === PaymentStatus.REFUNDED) {
    return (
      <RealResultCard
        tone="refunded"
        title="Đã hoàn tiền"
        description="Hệ thống ghi nhận giao dịch ở trạng thái hoàn tiền."
        payment={payment}
        packageLabel={packageLabel}
        invoiceNumber={null}
        subscriptionStatus={linkedSubscription?.status ?? null}
      >
        <BackToPaymentsLink />
      </RealResultCard>
    );
  }

  const isOnlineFailed = payment.method === PaymentMethod.ONLINE;
  const canRetryOnline = isOnlineFailed && payment.canRetryOnline === true;
  const canCreateNewAttempt =
    (!isOnlineFailed || canRetryOnline) &&
    (!linkedSubscription || linkedSubscription.status === SubscriptionStatus.PENDING_PAYMENT);
  return (
    <RealResultCard
      tone="failed"
      title="Thanh toán chưa hoàn tất — Thất bại"
      description={
        canRetryOnline
          ? 'Liên kết PayOS cũ đã được cổng xác nhận đóng. Bạn có thể tạo liên kết thanh toán PayOS mới cho gói đăng ký này.'
          : isOnlineFailed
            ? 'Hệ thống ghi nhận giao dịch trực tuyến ở trạng thái Thất bại. Tạm khóa tạo lượt thanh toán PayOS mới vì liên kết PayOS cũ vẫn có thể nhận thanh toán hoặc webhook trễ.'
            : 'Hệ thống ghi nhận giao dịch chưa thành công. Bạn có thể tạo lượt thanh toán mới nếu gói vẫn đang chờ thanh toán.'
      }
      payment={payment}
      packageLabel={packageLabel}
      invoiceNumber={null}
      subscriptionStatus={linkedSubscription?.status ?? null}
    >
      {isOnlineFailed && !canRetryOnline && (
        <div
          role="alert"
          className="rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-xs text-warn"
        >
          Để tránh thanh toán trùng 2 lần, vui lòng kiểm tra lại trạng thái nếu bạn đã chuyển khoản,
          hoặc liên hệ quầy lễ tân để đối soát trước khi thanh toán lại.
        </div>
      )}
      {canCreateNewAttempt ? (
        <Link
          to={paymentSubscriptionCheckoutPath(payment.subscriptionId)}
          state={{ background: location }}
          className="block rounded-md bg-brand py-2.5 text-center text-sm font-semibold text-on-brand hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {isOnlineFailed ? 'Tạo mã QR thanh toán mới' : 'Thử thanh toán lại'}
        </Link>
      ) : (
        <button
          type="button"
          onClick={() => void paymentQuery.refetch()}
          disabled={paymentQuery.isFetching}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-line bg-surface py-2.5 text-sm font-medium text-content hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-60"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Kiểm tra lại trạng thái
        </button>
      )}
      <BackToPaymentsLink />
    </RealResultCard>
  );
}

function MockPaymentResult({
  paymentId,
  source,
  memberId,
}: PaymentResultPageProps & { paymentId: number }) {
  const paymentQuery = usePayment(paymentId, memberId);
  const retry = useRetryMockCheckout(memberId);
  const navigate = useNavigate();
  const location = useLocation();
  const retrying = useRef(false);
  const activeLocation = useRef<string | null>(null);
  useEffect(() => {
    activeLocation.current = location.key;
    return () => {
      activeLocation.current = null;
    };
  }, [location.key]);

  if (paymentQuery.error) {
    return (
      <section className="space-y-3" aria-labelledby="result-error-heading">
        <h1 id="result-error-heading" className="text-xl font-bold text-content">
          Không thể kiểm tra thanh toán
        </h1>
        <PaymentErrorState error={paymentQuery.error} />
        <BackToPaymentsLink />
      </section>
    );
  }
  if (!paymentQuery.isFetchedAfterMount || !paymentQuery.data) {
    return (
      <p role="status" aria-live="polite" className="text-sm text-muted">
        Đang kiểm tra trạng thái thanh toán…
      </p>
    );
  }

  const payment = paymentQuery.data;
  const state = getPaymentDisplayState(payment);
  const canRetry = state === MockPaymentUiState.CANCELLED || state === MockPaymentUiState.EXPIRED;

  async function retryCheckout() {
    if (!canRetry || retrying.current) return;
    retrying.current = true;
    try {
      const next = await retry.mutateAsync(paymentId);
      if (activeLocation.current === location.key) {
        navigate(paymentCheckoutPath(next.id), { state: { background: location } });
      }
    } catch {
      // Hiển thị lỗi mutation trong panel.
    } finally {
      retrying.current = false;
    }
  }

  if (state === PaymentStatus.PAID) {
    return (
      <MockResultCard
        tone="success"
        title="Thanh toán thành công"
        description="Nguồn mô phỏng đã xác nhận giao dịch."
        payment={payment}
      >
        <Link
          to={ROUTES.DASHBOARD}
          className="block rounded-md bg-brand py-2.5 text-center text-sm font-semibold text-on-brand hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Về trang tổng quan
        </Link>
        <BackToPaymentsLink />
        <button
          type="button"
          disabled
          title="BE chưa có API xuất hóa đơn"
          className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-md border border-line bg-raised py-2.5 text-sm text-muted"
        >
          <Download className="h-4 w-4" />
          Tải hóa đơn PDF
          <NotSupportedTag />
        </button>
      </MockResultCard>
    );
  }

  if (state === PaymentStatus.PENDING) {
    return (
      <MockResultCard
        tone="pending"
        title={source === 'cancel' ? 'Bạn đã rời trang thanh toán' : 'Đang chờ PayOS xác nhận'}
        description="Chưa có xác nhận thanh toán. Trang sẽ tự kiểm tra lại trạng thái mô phỏng."
        payment={payment}
      >
        {canContinueCheckout(payment) && (
          <Link
            to={paymentCheckoutPath(payment.id)}
            state={{ background: location }}
            className="block rounded-md bg-brand py-2.5 text-center text-sm font-semibold text-on-brand hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Tiếp tục thanh toán
          </Link>
        )}
        <BackToPaymentsLink />
      </MockResultCard>
    );
  }

  if (state === PaymentStatus.REFUNDED) {
    return (
      <MockResultCard
        tone="refunded"
        title="Đã hoàn tiền"
        description="Giao dịch được ghi nhận ở trạng thái hoàn tiền."
        payment={payment}
      >
        <BackToPaymentsLink />
      </MockResultCard>
    );
  }

  return (
    <MockResultCard
      tone="failed"
      title={`Thanh toán chưa hoàn tất — ${PAYMENT_STATE_META[state].label}`}
      description="Giao dịch này kết thúc mà chưa có xác nhận thành công."
      payment={payment}
    >
      {canRetry && (
        <button
          type="button"
          disabled={retry.isPending}
          onClick={() => void retryCheckout()}
          className="btn btn-primary w-full"
        >
          Thử lại thanh toán mô phỏng
        </button>
      )}
      {retry.error && <PaymentErrorState error={retry.error} />}
      <BackToPaymentsLink />
    </MockResultCard>
  );
}

const TONE_STYLES = {
  success: { icon: CheckCircle2, iconClass: 'bg-ok-soft text-ok' },
  pending: { icon: Clock, iconClass: 'bg-warn-soft text-warn' },
  reconciliation: { icon: AlertTriangle, iconClass: 'bg-warn-soft text-warn' },
  failed: { icon: XCircle, iconClass: 'bg-danger-soft text-danger' },
  refunded: { icon: RotateCcw, iconClass: 'bg-raised text-muted' },
} as const;

function RealResultCard({
  tone,
  title,
  description,
  payment,
  packageLabel,
  invoiceNumber,
  subscriptionStatus,
  children,
}: {
  tone: keyof typeof TONE_STYLES;
  title: string;
  description: string;
  payment: MemberPaymentRecord;
  packageLabel: string;
  invoiceNumber: string | null;
  subscriptionStatus: SubscriptionStatus | null;
  children: ReactNode;
}) {
  const { icon: Icon, iconClass } = TONE_STYLES[tone];
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PaymentFlowStepper
        payment={payment}
        subscriptionStatus={subscriptionStatus}
        hasSafeCheckoutUrl={Boolean(payment.checkoutUrl)}
      />
      <section className="mx-auto max-w-lg space-y-5 rounded-lg border border-line bg-surface p-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className={`flex h-14 w-14 items-center justify-center rounded-full ${iconClass}`}>
            <Icon className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-content">{title}</h1>
          <p className="text-sm text-muted">{description}</p>
        </div>

        <dl className="space-y-2 rounded-lg border border-line bg-raised p-4 text-sm tabular-nums">
          <DetailRow label="Mã giao dịch" value={`#${payment.id}`} />
          <DetailRow label="Gói tập" value={packageLabel} />
          <DetailRow label="Phương thức" value={getRealPaymentMethodLabel(payment)} />
          {payment.transactionReference && (
            <DetailRow label="Mã tham chiếu" value={payment.transactionReference} />
          )}
          {invoiceNumber && <DetailRow label="Số hóa đơn" value={invoiceNumber} />}
          {payment.paidAt && (
            <DetailRow label="Thanh toán lúc" value={formatDateTimeVN(payment.paidAt)} />
          )}
          {payment.status === PaymentStatus.PENDING && payment.expiresAt && (
            <DetailRow label="Hạn thanh toán" value={formatDateTimeVN(payment.expiresAt)} />
          )}
          {payment.cancelledAt && (
            <DetailRow label="Hủy lúc" value={formatDateTimeVN(payment.cancelledAt)} />
          )}
          {payment.failureReason && <DetailRow label="Lý do" value={payment.failureReason} />}
          {subscriptionStatus && (
            <div className="flex items-center justify-between">
              <dt className="text-muted">Trạng thái gói</dt>
              <dd>
                <StatusBadge
                  label={SUBSCRIPTION_STATUS_META[subscriptionStatus].label}
                  tone={SUBSCRIPTION_STATUS_META[subscriptionStatus].tone}
                  className="whitespace-nowrap"
                />
              </dd>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-line pt-2">
            <dt className="font-medium text-content">Số tiền</dt>
            <dd className="text-lg font-bold text-brand-ink tabular-nums">
              {formatCurrencyVND(payment.amount)}
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted">Trạng thái giao dịch</dt>
            <dd>
              <PaymentStatusBadge payment={payment} />
            </dd>
          </div>
        </dl>

        <div className="space-y-2">{children}</div>
      </section>
    </div>
  );
}

function MockResultCard({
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
    <section className="mx-auto max-w-lg space-y-5 rounded-lg border border-line bg-surface p-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <div className={`flex h-14 w-14 items-center justify-center rounded-full ${iconClass}`}>
          <Icon className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-bold text-content">{title}</h1>
        <p className="text-sm text-muted">{description}</p>
      </div>

      <dl className="space-y-2 rounded-lg border border-line bg-raised p-4 text-sm">
        <DetailRow label="Mã đơn mô phỏng" value={payment.orderCode ?? '—'} />
        <DetailRow label="Gói tập" value={payment.packageName} />
        <DetailRow label="Phương thức" value={PAYMENT_METHOD_LABELS[payment.method]} />
        {payment.transactionReference && (
          <DetailRow label="Mã giao dịch" value={payment.transactionReference} />
        )}
        {payment.paidAt && (
          <DetailRow label="Thanh toán lúc" value={formatDateTimeVN(payment.paidAt)} />
        )}
        <div className="flex items-center justify-between border-t border-line pt-2">
          <dt className="font-medium text-content">Số tiền</dt>
          <dd className="text-lg font-bold text-brand-ink tabular-nums">
            {formatCurrencyVND(payment.amount)}
          </dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-muted">Trạng thái</dt>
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
      <dt className="text-muted">{label}</dt>
      <dd className="text-right text-content">{value}</dd>
    </div>
  );
}

function BackToPaymentsLink() {
  return (
    <Link
      to={ROUTES.PAYMENTS}
      className="block rounded-md border border-line py-2.5 text-center text-sm font-medium text-content hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      Về trang thanh toán
    </Link>
  );
}
