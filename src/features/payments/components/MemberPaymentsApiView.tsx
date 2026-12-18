import { pendingForMember, PENDING_CONFLICT } from '@/shared/utils/pendingSubscription';
import { type RefObject, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  PaymentMethod,
  PaymentStatus,
  SubscriptionStatus,
  UserRole,
} from '@/shared/constants/enums';
import { paymentCheckoutPath, paymentSubscriptionCheckoutPath } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { cn } from '@/shared/utils/cn';
import { formatCurrencyVND, formatDateTimeVN, formatLocalDate } from '@/shared/utils/format';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { PageHeader } from '@/shared/components/PageHeader';
import {
  useMyInvoices,
  useMyRealPayments,
  useMySubscriptions,
  usePaymentInvoice,
  useRealPaymentDetail,
} from '@/features/payments/hooks/usePayments';
import {
  getReconciliationGuidance,
  SUBSCRIPTION_STATUS_META,
} from '@/features/payments/paymentStatus';
import { localizeFailureReason } from '@/features/payments/paymentErrors';
import { resolveCheckoutView } from '@/features/payments/checkoutState';
import {
  detectOnlineGateway,
  findBlockingFailedOnlinePayment,
  findReconciliationPayment,
  getRealPaymentMethodLabel,
  isLegacyGateway,
} from '@/features/payments/sepayCheckout';
import { PaymentStatusBadge } from '@/features/payments/components/PaymentStatusBadge';
import { DownloadInvoicePdfButton } from '@/features/payments/components/DownloadInvoicePdfButton';
import { PaymentErrorState } from '@/features/payments/components/PaymentNotices';
import type { MemberPaymentRecord, SubscriptionResponseDto } from '@/features/payments/types';

/**
 * Màn "Thanh toán của tôi" cho Member ở chế độ API thật (Phase 1 — chỉ đọc).
 * Nối 5 endpoint BE: /payments/me, /payments/{id}, /subscriptions/me,
 * /invoices/me, /invoices/payments/{paymentId}.
 */
export function MemberPaymentsApiView({ memberId }: { memberId: number }) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const detailHeadingRef = useRef<HTMLHeadingElement>(null);

  const paymentsQuery = useMyRealPayments(memberId);
  const subscriptionsQuery = useMySubscriptions(memberId);
  const invoicesQuery = useMyInvoices(memberId);

  const payments = useMemo(() => paymentsQuery.data ?? [], [paymentsQuery.data]);
  const subscriptions = useMemo(() => subscriptionsQuery.data ?? [], [subscriptionsQuery.data]);
  const invoices = useMemo(() => invoicesQuery.data ?? [], [invoicesQuery.data]);

  const subscriptionsById = useMemo(
    () => new Map<number, SubscriptionResponseDto>(subscriptions.map((sub) => [sub.id, sub])),
    [subscriptions],
  );

  const { subscription: pending, conflict } = pendingForMember(subscriptions);

  const defaultPaymentId = paymentsQuery.error ? null : (payments[0]?.id ?? null);
  const selectedPaymentId = selectedId ?? defaultPaymentId;

  // Chỉ chuyển focus tới tiêu đề chi tiết khi người dùng chủ động chọn giao dịch.
  useLayoutEffect(() => {
    if (selectedId !== null) detailHeadingRef.current?.focus();
  }, [selectedId]);

  function selectPayment(paymentId: number) {
    if (paymentId === selectedId) {
      detailHeadingRef.current?.focus();
      return;
    }
    setSelectedId(paymentId);
  }

  function resolvePackageLabel(subscriptionId: number): string {
    const matched = subscriptionsById.get(subscriptionId);
    if (matched) return matched.membershipPackageName;
    if (subscriptionsQuery.isPending) return 'Đang tải…';
    return `Đăng ký #${subscriptionId}`;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Thanh toán của tôi"
        description="Lịch sử thanh toán, thông tin gói đăng ký và hóa đơn của bạn."
      />

      {subscriptionsQuery.error && (
        <ErrorWithRetry
          error={
            new Error(`Không thể tải thông tin gói đăng ký: ${subscriptionsQuery.error.message}`)
          }
          onRetry={() => void subscriptionsQuery.refetch()}
        />
      )}

      {conflict && <p role="alert">{PENDING_CONFLICT}</p>}
      {pending && (
        <PendingSubscriptionBar
          key={pending.id}
          subscription={pending}
          payments={payments}
          paymentsPending={paymentsQuery.isPending}
          paymentsFailed={Boolean(paymentsQuery.error)}
          onSelectPayment={selectPayment}
        />
      )}

      <div
        className={cn(
          'grid gap-4',
          selectedPaymentId !== null && 'min-[1440px]:grid-cols-[minmax(0,1fr)_22rem]',
        )}
      >
        {paymentsQuery.error ? (
          <ErrorWithRetry
            error={paymentsQuery.error}
            onRetry={() => void paymentsQuery.refetch()}
          />
        ) : (
          <section className="h-fit overflow-hidden rounded-lg border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 className="font-semibold text-content">Lịch sử thanh toán</h2>
              {!paymentsQuery.isPending && (
                <span className="text-sm text-muted tabular-nums">{payments.length} giao dịch</span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="table-cards w-full text-left text-sm sm:min-w-[620px]">
                <thead className="bg-raised text-xs text-muted">
                  <tr>
                    <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">
                      Mã
                    </th>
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
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {paymentsQuery.isPending && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-muted">
                        <span role="status" aria-live="polite">
                          Đang tải lịch sử thanh toán…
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
                    <tr
                      key={payment.id}
                      className={cn(
                        'hover:bg-raised',
                        selectedPaymentId === payment.id && 'bg-brand/12',
                      )}
                    >
                      <td
                        data-label="Mã"
                        className="whitespace-nowrap px-3 py-3 font-medium tabular-nums"
                      >
                        <button
                          type="button"
                          onClick={() => selectPayment(payment.id)}
                          aria-label={`Xem giao dịch #${payment.id}`}
                          aria-pressed={selectedPaymentId === payment.id}
                          className="rounded text-brand-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                        >
                          #{payment.id}
                        </button>
                      </td>
                      <td data-label="Gói" className="min-w-[140px] px-3 py-3 text-content">
                        {resolvePackageLabel(payment.subscriptionId)}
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
                        {getRealPaymentMethodLabel(payment)}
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {selectedPaymentId !== null && (
          <MemberPaymentDetailPanel
            memberId={memberId}
            paymentId={selectedPaymentId}
            subscriptionsById={subscriptionsById}
            payments={paymentsQuery.data}
            pendingConflict={conflict}
            headingRef={detailHeadingRef}
          />
        )}
      </div>

      <section className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="font-semibold text-content">Hóa đơn của tôi</h2>
          {!invoicesQuery.isPending && !invoicesQuery.error && (
            <span className="text-sm text-muted tabular-nums">{invoices.length} hóa đơn</span>
          )}
        </div>

        {invoicesQuery.error ? (
          <div className="p-4">
            <ErrorWithRetry
              error={invoicesQuery.error}
              onRetry={() => void invoicesQuery.refetch()}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-cards w-full text-left text-sm sm:min-w-[640px]">
              <thead className="bg-raised text-xs text-muted">
                <tr>
                  <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">
                    Số hóa đơn
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">
                    Giao dịch
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">
                    Gói
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-2 text-right font-medium">
                    Tổng tiền
                  </th>
                  <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">
                    Ngày phát hành
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {invoicesQuery.isPending && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-muted">
                      <span role="status" aria-live="polite">
                        Đang tải hóa đơn…
                      </span>
                    </td>
                  </tr>
                )}
                {!invoicesQuery.isPending && invoices.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-muted">
                      Bạn chưa có hóa đơn nào.
                    </td>
                  </tr>
                )}
                {invoices.map((invoice) => (
                  <tr key={invoice.id} className="hover:bg-raised">
                    <td
                      data-label="Số hóa đơn"
                      className="whitespace-nowrap px-3 py-3 font-medium text-content tabular-nums"
                    >
                      {invoice.invoiceNumber}
                    </td>
                    <td data-label="Giao dịch" className="whitespace-nowrap px-3 py-3 tabular-nums">
                      <button
                        type="button"
                        onClick={() => selectPayment(invoice.paymentId)}
                        aria-pressed={selectedPaymentId === invoice.paymentId}
                        aria-label={`Xem giao dịch #${invoice.paymentId} từ hóa đơn ${invoice.invoiceNumber}`}
                        className="rounded text-brand-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        #{invoice.paymentId}
                      </button>
                    </td>
                    <td data-label="Gói" className="min-w-[150px] px-3 py-3 text-content">
                      {resolvePackageLabel(invoice.subscriptionId)}
                    </td>
                    <td
                      data-label="Tổng tiền"
                      className="whitespace-nowrap px-3 py-3 text-right text-content tabular-nums"
                    >
                      {formatCurrencyVND(invoice.totalAmount)}
                    </td>
                    <td
                      data-label="Ngày phát hành"
                      className="whitespace-nowrap px-3 py-3 text-muted tabular-nums"
                    >
                      {formatDateTimeVN(invoice.issuedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function MemberPaymentDetailPanel({
  memberId,
  paymentId,
  subscriptionsById,
  payments,
  pendingConflict,
  headingRef,
}: {
  memberId: number;
  paymentId: number;
  pendingConflict: boolean;
  /** Danh sách giao dịch của Member; `undefined` = chưa đọc được nên chưa xác minh được cả gói. */
  payments: MemberPaymentRecord[] | undefined;
  subscriptionsById: Map<number, SubscriptionResponseDto>;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const location = useLocation();
  const detailQuery = useRealPaymentDetail(memberId, paymentId);
  const detailError = detailQuery.error;
  const detail = detailError ? undefined : detailQuery.data;
  const shouldFetchInvoice = detail?.status === PaymentStatus.PAID;
  const invoiceQuery = usePaymentInvoice(memberId, paymentId, shouldFetchInvoice);
  const invoice = invoiceQuery.error ? undefined : invoiceQuery.data;
  const linkedSubscription = detail ? subscriptionsById.get(detail.subscriptionId) : undefined;
  // Hành động theo CẢ gói (không chỉ cờ của riêng giao dịch này), cùng một quy tắc với màn checkout.
  const checkout = detail
    ? resolveCheckoutView(
        (payments ?? []).filter((p) => p.subscriptionId === detail.subscriptionId),
        detail,
        { historyVerified: payments !== undefined },
      )
    : null;
  const isInvoiceNotFound =
    invoiceQuery.error instanceof ApiClientError && invoiceQuery.error.code === 404;

  return (
    <aside
      aria-label="Chi tiết giao dịch"
      className="h-fit space-y-4 rounded-lg border border-line bg-surface p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-muted">Chi tiết giao dịch</p>
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="mt-1 rounded text-lg font-semibold text-content tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            #{paymentId}
          </h2>
        </div>
        {detail && <PaymentStatusBadge payment={detail} />}
      </div>

      {detailQuery.isPending && (
        <p role="status" aria-live="polite" className="text-sm text-muted">
          Đang tải chi tiết giao dịch…
        </p>
      )}

      {detailError && (
        <ErrorWithRetry
          error={
            detailError instanceof ApiClientError && detailError.code === 404
              ? new Error('Không tìm thấy giao dịch này.')
              : detailError
          }
          onRetry={() => {
            headingRef.current?.focus();
            void detailQuery.refetch();
          }}
        />
      )}

      {detail && (
        <>
          <dl className="space-y-2 rounded-md bg-raised p-3 text-sm tabular-nums">
            <DetailRow label="Mã đăng ký" value={`#${detail.subscriptionId}`} />
            <DetailRow label="Số tiền" value={formatCurrencyVND(detail.amount)} />
            <DetailRow label="Phương thức" value={getRealPaymentMethodLabel(detail)} />
            <DetailRow label="Mã tham chiếu" value={detail.transactionReference ?? '—'} />
            <DetailRow label="Tạo lúc" value={formatDateTimeVN(detail.createdAt)} />
            <DetailRow
              label="Thanh toán lúc"
              value={detail.paidAt ? formatDateTimeVN(detail.paidAt) : '—'}
            />
            {detail.expiresAt && (
              <DetailRow label="Hạn thanh toán" value={formatDateTimeVN(detail.expiresAt)} />
            )}
            {detail.cancelledAt && (
              <DetailRow label="Hủy lúc" value={formatDateTimeVN(detail.cancelledAt)} />
            )}
            {detail.failureReason && (
              <DetailRow label="Lý do" value={localizeFailureReason(detail.failureReason)} />
            )}
          </dl>

          {detail.status === PaymentStatus.RECONCILIATION_REQUIRED && (
            <div
              role="alert"
              className="space-y-1 rounded-md border border-warn/40 bg-warn-soft p-3 text-xs text-warn"
            >
              <p className="font-semibold">{getReconciliationGuidance(UserRole.MEMBER).title}</p>
              <p className="leading-relaxed text-warn">
                {getReconciliationGuidance(UserRole.MEMBER).body}
              </p>
            </div>
          )}

          {detail.status !== PaymentStatus.RECONCILIATION_REQUIRED &&
            checkout?.kind === 'reconciliation' && (
              <div
                role="alert"
                className="space-y-1 rounded-md border border-warn/40 bg-warn-soft p-3 text-xs text-warn"
              >
                <p className="font-semibold">
                  Gói này có giao dịch #{checkout.payment.id} cần đối soát
                </p>
                <p className="leading-relaxed text-warn">
                  Không thanh toán thêm cho gói này.{' '}
                  {getReconciliationGuidance(UserRole.MEMBER).body}
                </p>
              </div>
            )}

          {detail.status === PaymentStatus.FAILED &&
            detail.method === PaymentMethod.ONLINE &&
            detail.canRetryOnline === true &&
            checkout?.kind === 'failed' &&
            checkout.retryable &&
            findBlockingFailedOnlinePayment(
              (payments ?? []).filter((p) => p.subscriptionId === detail.subscriptionId),
            ) === null &&
            !pendingConflict &&
            linkedSubscription?.status === SubscriptionStatus.PENDING_PAYMENT && (
              <Link
                to={paymentSubscriptionCheckoutPath(detail.subscriptionId)}
                state={{ from: 'payments', subscription: linkedSubscription, background: location }}
                className="btn btn-primary w-full whitespace-nowrap"
              >
                Tạo mã QR mới
              </Link>
            )}

          {!pendingConflict &&
            detail.status === PaymentStatus.PENDING &&
            checkout?.kind === 'unverified' && (
              <p
                role="status"
                className="rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-xs text-warn"
              >
                Đang kiểm tra các giao dịch khác của gói trước khi cho tiếp tục thanh toán.
              </p>
            )}

          {!pendingConflict &&
            detail.status === PaymentStatus.PENDING &&
            checkout?.kind !== 'reconciliation' &&
            checkout?.kind !== 'unverified' &&
            (detail.method === PaymentMethod.ONLINE ? (
              isLegacyGateway(detectOnlineGateway(detail)) ? (
                <p className="rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-xs text-warn">
                  Giao dịch thuộc cổng thanh toán cũ ({getRealPaymentMethodLabel(detail)}) nên không
                  thể tiếp tục. Đừng chuyển khoản; hãy liên hệ quầy lễ tân để đối soát.
                </p>
              ) : detectOnlineGateway(detail) === 'SEPAY' ? (
                <Link
                  to={paymentCheckoutPath(detail.id)}
                  state={{ background: location }}
                  className="btn btn-primary w-full whitespace-nowrap"
                >
                  Tiếp tục thanh toán
                </Link>
              ) : (
                <p className="rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-xs text-warn">
                  Chưa xác định được cổng thanh toán cho giao dịch #{detail.id}. Vui lòng kiểm tra
                  trạng thái hoặc liên hệ quầy lễ tân.
                </p>
              )
            ) : (
              <p className="rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-xs text-warn">
                Giao dịch đang chờ xác nhận từ hệ thống.
              </p>
            ))}

          {linkedSubscription && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-muted">Thông tin gói đăng ký</h3>
                <StatusBadge
                  label={SUBSCRIPTION_STATUS_META[linkedSubscription.status].label}
                  tone={SUBSCRIPTION_STATUS_META[linkedSubscription.status].tone}
                  className="whitespace-nowrap"
                />
              </div>
              <dl className="space-y-2 rounded-md border border-line p-3 text-sm tabular-nums">
                <DetailRow label="Gói tập" value={linkedSubscription.membershipPackageName} />
                <DetailRow label="Giá chốt" value={formatCurrencyVND(linkedSubscription.price)} />
                <DetailRow
                  label="Hiệu lực"
                  value={`${formatLocalDate(linkedSubscription.startDate)} – ${formatLocalDate(linkedSubscription.endDate)}`}
                />
                <DetailRow
                  label="Số buổi còn lại"
                  value={
                    linkedSubscription.remainingSessions !== null
                      ? String(linkedSubscription.remainingSessions)
                      : '—'
                  }
                />
              </dl>
            </div>
          )}

          {shouldFetchInvoice && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-muted">Hóa đơn</h3>
              {invoiceQuery.isPending && (
                <p role="status" aria-live="polite" className="text-sm text-muted">
                  Đang tải hóa đơn…
                </p>
              )}
              {isInvoiceNotFound && (
                <p className="text-sm text-muted">Chưa có hóa đơn cho giao dịch này.</p>
              )}
              {invoiceQuery.error && !isInvoiceNotFound && (
                <ErrorWithRetry
                  error={invoiceQuery.error}
                  onRetry={() => void invoiceQuery.refetch()}
                />
              )}
              {invoice && (
                <>
                  <dl className="space-y-2 rounded-md border border-line p-3 text-sm tabular-nums">
                    <DetailRow label="Số hóa đơn" value={invoice.invoiceNumber} />
                    <DetailRow label="Tổng tiền" value={formatCurrencyVND(invoice.totalAmount)} />
                    <DetailRow label="Ngày phát hành" value={formatDateTimeVN(invoice.issuedAt)} />
                  </dl>
                  <DownloadInvoicePdfButton
                    key={detail.id}
                    paymentId={detail.id}
                    invoiceNumber={invoice.invoiceNumber}
                  />
                </>
              )}
            </div>
          )}
        </>
      )}
    </aside>
  );
}

/** Một gói đang chờ thanh toán. Thứ tự kiểm tra giữ nguyên các chốt chặn thanh toán đã có. */
function PendingSubscriptionBar({
  subscription,
  payments,
  paymentsPending,
  paymentsFailed,
  onSelectPayment,
}: {
  subscription: SubscriptionResponseDto;
  payments: MemberPaymentRecord[];
  paymentsPending: boolean;
  paymentsFailed: boolean;
  onSelectPayment: (paymentId: number) => void;
}) {
  const location = useLocation();
  const own = payments.filter((p) => p.subscriptionId === subscription.id);
  const onlinePayment = own.find(
    (p) => p.status === PaymentStatus.PENDING && p.method === PaymentMethod.ONLINE,
  );
  const reconciliation = findReconciliationPayment(own);
  const blockingFailedOnline = findBlockingFailedOnlinePayment(own);

  return (
    <section
      aria-label="Gói đăng ký chờ thanh toán"
      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-warn/40 bg-warn-soft px-4 py-3"
    >
      <div className="space-y-0.5 text-sm">
        <p className="font-semibold text-warn">
          Gói đang chờ thanh toán: {subscription.membershipPackageName}
        </p>
        <p className="text-xs text-warn tabular-nums">
          Mã đăng ký #{subscription.id} · {formatCurrencyVND(subscription.price)} ·{' '}
          {formatLocalDate(subscription.startDate)} – {formatLocalDate(subscription.endDate)}
        </p>
      </div>
      {paymentsPending ? (
        <span className="rounded-md border border-warn/40 bg-surface px-3 py-1.5 text-xs text-warn">
          Đang kiểm tra giao dịch…
        </span>
      ) : paymentsFailed ? (
        <span className="rounded-md border border-warn/40 bg-surface px-3 py-1.5 text-xs font-medium text-warn">
          Cần tải lại lịch sử giao dịch trước khi tạo mã QR
        </span>
      ) : reconciliation ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-warn/40 bg-surface px-3 py-1.5 text-xs font-medium text-warn">
            Cần đối soát giao dịch #{reconciliation.id} — không thanh toán lại
          </span>
          <button
            type="button"
            onClick={() => onSelectPayment(reconciliation.id)}
            className="btn btn-secondary btn-sm"
          >
            Xem giao dịch #{reconciliation.id}
          </button>
        </div>
      ) : onlinePayment && isLegacyGateway(detectOnlineGateway(onlinePayment)) ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-warn/40 bg-surface px-3 py-1.5 text-xs font-medium text-warn">
            Giao dịch #{onlinePayment.id} thuộc cổng cũ — không thanh toán lại
          </span>
          <button
            type="button"
            onClick={() => onSelectPayment(onlinePayment.id)}
            className="btn btn-secondary btn-sm"
          >
            Xem giao dịch #{onlinePayment.id}
          </button>
        </div>
      ) : onlinePayment && detectOnlineGateway(onlinePayment) === 'SEPAY' ? (
        <Link
          to={paymentCheckoutPath(onlinePayment.id)}
          state={{ background: location }}
          className="btn btn-primary btn-sm shrink-0 whitespace-nowrap"
        >
          Tiếp tục thanh toán
        </Link>
      ) : onlinePayment ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-warn/40 bg-surface px-3 py-1.5 text-xs font-medium text-warn">
            Giao dịch #{onlinePayment.id} chưa xác định cổng thanh toán
          </span>
          <button
            type="button"
            onClick={() => onSelectPayment(onlinePayment.id)}
            className="btn btn-secondary btn-sm"
          >
            Xem giao dịch #{onlinePayment.id}
          </button>
        </div>
      ) : blockingFailedOnline ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-warn/40 bg-surface px-3 py-1.5 text-xs font-medium text-warn">
            Tạm khóa tạo mã QR mới — cần đối soát giao dịch #{blockingFailedOnline.id}
          </span>
          <button
            type="button"
            onClick={() => onSelectPayment(blockingFailedOnline.id)}
            className="btn btn-secondary btn-sm"
          >
            Xem giao dịch #{blockingFailedOnline.id}
          </button>
        </div>
      ) : (
        <Link
          to={paymentSubscriptionCheckoutPath(subscription.id)}
          state={{ from: 'payments', subscription, background: location }}
          className="btn btn-primary btn-sm shrink-0 whitespace-nowrap"
        >
          Thanh toán bằng VietQR
        </Link>
      )}
    </section>
  );
}

function ErrorWithRetry({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="space-y-2">
      <PaymentErrorState error={error} />
      <button type="button" onClick={onRetry} className="btn btn-secondary btn-sm">
        Thử lại
      </button>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="text-right text-content">{value}</dd>
    </div>
  );
}
