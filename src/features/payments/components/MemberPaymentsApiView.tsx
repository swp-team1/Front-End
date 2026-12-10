import { type RefObject, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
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
import {
  detectOnlineGateway,
  findBlockingFailedOnlinePayment,
  findReconciliationPayment,
  getRealPaymentMethodLabel,
} from '@/features/payments/payosCheckout';
import { PaymentStatusBadge } from '@/features/payments/components/PaymentStatusBadge';
import { DownloadInvoicePdfButton } from '@/features/payments/components/DownloadInvoicePdfButton';
import { PaymentErrorState } from '@/features/payments/components/PaymentNotices';
import type { SubscriptionResponseDto } from '@/features/payments/types';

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

  const pendingSubscription = useMemo(
    () => subscriptions.find((sub) => sub.status === SubscriptionStatus.PENDING_PAYMENT),
    [subscriptions],
  );
  const pendingSubOnlinePayment = useMemo(
    () =>
      pendingSubscription
        ? payments.find(
            (p) =>
              p.subscriptionId === pendingSubscription.id &&
              p.status === PaymentStatus.PENDING &&
              p.method === PaymentMethod.ONLINE,
          )
        : undefined,
    [payments, pendingSubscription],
  );
  const pendingSubReconciliation = useMemo(
    () =>
      pendingSubscription
        ? findReconciliationPayment(
            payments.filter((p) => p.subscriptionId === pendingSubscription.id),
          )
        : null,
    [payments, pendingSubscription],
  );
  const pendingSubBlockingFailedOnline = useMemo(
    () =>
      pendingSubscription
        ? findBlockingFailedOnlinePayment(
            payments.filter((p) => p.subscriptionId === pendingSubscription.id),
          )
        : null,
    [payments, pendingSubscription],
  );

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
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Thanh toán của tôi</h1>
        <p className="mt-1 text-sm text-slate-600">
          Lịch sử thanh toán, thông tin gói đăng ký và hóa đơn của bạn.
        </p>
      </div>

      {subscriptionsQuery.error && (
        <ErrorWithRetry
          error={
            new Error(`Không thể tải thông tin gói đăng ký: ${subscriptionsQuery.error.message}`)
          }
          onRetry={() => void subscriptionsQuery.refetch()}
        />
      )}

      {pendingSubscription && (
        <section
          aria-label="Gói đăng ký chờ thanh toán"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3"
        >
          <div className="space-y-0.5 text-sm">
            <p className="font-semibold text-amber-950">
              Gói đang chờ thanh toán: {pendingSubscription.membershipPackageName}
            </p>
            <p className="text-xs text-amber-900 tabular-nums">
              Mã đăng ký #{pendingSubscription.id} · {formatCurrencyVND(pendingSubscription.price)}{' '}
              · {formatLocalDate(pendingSubscription.startDate)} –{' '}
              {formatLocalDate(pendingSubscription.endDate)}
            </p>
          </div>
          {paymentsQuery.isPending ? (
            <span className="rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs text-amber-900">
              Đang kiểm tra giao dịch…
            </span>
          ) : paymentsQuery.error ? (
            <span className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900">
              Cần tải lại lịch sử giao dịch trước khi tạo PayOS
            </span>
          ) : pendingSubOnlinePayment &&
            detectOnlineGateway(pendingSubOnlinePayment) === 'VNPAY' ? (
            <span className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900">
              Đang chờ qua VNPAY (chưa hỗ trợ Phase 2)
            </span>
          ) : pendingSubOnlinePayment &&
            detectOnlineGateway(pendingSubOnlinePayment) === 'PAYOS' ? (
            <Link
              to={paymentCheckoutPath(pendingSubOnlinePayment.id)}
              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Tiếp tục thanh toán
            </Link>
          ) : pendingSubOnlinePayment ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900">
                Giao dịch #{pendingSubOnlinePayment.id} chưa xác định cổng thanh toán
              </span>
              <button
                type="button"
                onClick={() => selectPayment(pendingSubOnlinePayment.id)}
                className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                Xem giao dịch #{pendingSubOnlinePayment.id}
              </button>
            </div>
          ) : pendingSubReconciliation ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900">
                Cần đối soát giao dịch #{pendingSubReconciliation.id} — không thanh toán lại
              </span>
              <button
                type="button"
                onClick={() => selectPayment(pendingSubReconciliation.id)}
                className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                Xem giao dịch #{pendingSubReconciliation.id}
              </button>
            </div>
          ) : pendingSubBlockingFailedOnline ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900">
                Tạm khóa tạo PayOS mới — cần đối soát giao dịch #{pendingSubBlockingFailedOnline.id}
              </span>
              <button
                type="button"
                onClick={() => selectPayment(pendingSubBlockingFailedOnline.id)}
                className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                Xem giao dịch #{pendingSubBlockingFailedOnline.id}
              </button>
            </div>
          ) : (
            <Link
              to={paymentSubscriptionCheckoutPath(pendingSubscription.id)}
              state={{ from: 'payments', subscription: pendingSubscription }}
              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Thanh toán qua PayOS
            </Link>
          )}
        </section>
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
          <section className="h-fit overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <h2 className="font-semibold text-slate-900">Lịch sử thanh toán</h2>
              {!paymentsQuery.isPending && (
                <span className="text-sm text-slate-600 tabular-nums">
                  {payments.length} giao dịch
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-600">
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
                <tbody className="divide-y divide-slate-100">
                  {paymentsQuery.isPending && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-slate-600">
                        <span role="status" aria-live="polite">
                          Đang tải lịch sử thanh toán…
                        </span>
                      </td>
                    </tr>
                  )}
                  {!paymentsQuery.isPending && payments.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-slate-600">
                        Bạn chưa có thanh toán nào.
                      </td>
                    </tr>
                  )}
                  {payments.map((payment) => (
                    <tr
                      key={payment.id}
                      className={cn(
                        'hover:bg-slate-50',
                        selectedPaymentId === payment.id && 'bg-emerald-50/60',
                      )}
                    >
                      <td className="whitespace-nowrap px-3 py-3 font-medium tabular-nums">
                        <button
                          type="button"
                          onClick={() => selectPayment(payment.id)}
                          aria-label={`Xem giao dịch #${payment.id}`}
                          aria-pressed={selectedPaymentId === payment.id}
                          className="rounded text-emerald-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                        >
                          #{payment.id}
                        </button>
                      </td>
                      <td className="min-w-[140px] px-3 py-3 text-slate-900">
                        {resolvePackageLabel(payment.subscriptionId)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right text-slate-900 tabular-nums">
                        {formatCurrencyVND(payment.amount)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-700">
                        {getRealPaymentMethodLabel(payment)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <PaymentStatusBadge payment={payment} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-600 tabular-nums">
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
            headingRef={detailHeadingRef}
          />
        )}
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="font-semibold text-slate-900">Hóa đơn của tôi</h2>
          {!invoicesQuery.isPending && !invoicesQuery.error && (
            <span className="text-sm text-slate-600 tabular-nums">{invoices.length} hóa đơn</span>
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
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600">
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
              <tbody className="divide-y divide-slate-100">
                {invoicesQuery.isPending && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-slate-600">
                      <span role="status" aria-live="polite">
                        Đang tải hóa đơn…
                      </span>
                    </td>
                  </tr>
                )}
                {!invoicesQuery.isPending && invoices.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-slate-600">
                      Bạn chưa có hóa đơn nào.
                    </td>
                  </tr>
                )}
                {invoices.map((invoice) => (
                  <tr key={invoice.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-3 py-3 font-medium text-slate-900 tabular-nums">
                      {invoice.invoiceNumber}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                      <button
                        type="button"
                        onClick={() => selectPayment(invoice.paymentId)}
                        aria-pressed={selectedPaymentId === invoice.paymentId}
                        aria-label={`Xem giao dịch #${invoice.paymentId} từ hóa đơn ${invoice.invoiceNumber}`}
                        className="rounded text-emerald-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                      >
                        #{invoice.paymentId}
                      </button>
                    </td>
                    <td className="min-w-[150px] px-3 py-3 text-slate-700">
                      {resolvePackageLabel(invoice.subscriptionId)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right text-slate-900 tabular-nums">
                      {formatCurrencyVND(invoice.totalAmount)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-600 tabular-nums">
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
  headingRef,
}: {
  memberId: number;
  paymentId: number;
  subscriptionsById: Map<number, SubscriptionResponseDto>;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const detailQuery = useRealPaymentDetail(memberId, paymentId);
  const detailError = detailQuery.error;
  const detail = detailError ? undefined : detailQuery.data;
  const shouldFetchInvoice = detail?.status === PaymentStatus.PAID;
  const invoiceQuery = usePaymentInvoice(memberId, paymentId, shouldFetchInvoice);
  const invoice = invoiceQuery.error ? undefined : invoiceQuery.data;
  const linkedSubscription = detail ? subscriptionsById.get(detail.subscriptionId) : undefined;
  const isInvoiceNotFound =
    invoiceQuery.error instanceof ApiClientError && invoiceQuery.error.code === 404;

  return (
    <aside
      aria-label="Chi tiết giao dịch"
      className="h-fit space-y-4 rounded-xl border border-slate-200 bg-white p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
            Chi tiết giao dịch
          </p>
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="mt-1 rounded text-lg font-semibold text-slate-900 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            #{paymentId}
          </h2>
        </div>
        {detail && <PaymentStatusBadge payment={detail} />}
      </div>

      {detailQuery.isPending && (
        <p role="status" aria-live="polite" className="text-sm text-slate-600">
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
          <dl className="space-y-2 rounded-lg bg-slate-50 p-3 text-sm tabular-nums">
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
            {detail.failureReason && <DetailRow label="Lý do" value={detail.failureReason} />}
          </dl>

          {detail.status === PaymentStatus.RECONCILIATION_REQUIRED && (
            <div
              role="alert"
              className="space-y-1 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"
            >
              <p className="font-semibold">{getReconciliationGuidance(UserRole.MEMBER).title}</p>
              <p className="leading-relaxed text-amber-900">
                {getReconciliationGuidance(UserRole.MEMBER).body}
              </p>
            </div>
          )}

          {detail.status === PaymentStatus.FAILED &&
            detail.method === PaymentMethod.ONLINE &&
            detail.canRetryOnline === true &&
            linkedSubscription?.status === SubscriptionStatus.PENDING_PAYMENT && (
              <Link
                to={paymentSubscriptionCheckoutPath(detail.subscriptionId)}
                state={{ from: 'payments', subscription: linkedSubscription }}
                className="inline-flex w-full items-center justify-center rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold whitespace-nowrap text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                Tạo link thanh toán PayOS mới
              </Link>
            )}

          {detail.status === PaymentStatus.PENDING &&
            (detail.method === PaymentMethod.ONLINE ? (
              detectOnlineGateway(detail) === 'VNPAY' ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Giao dịch đang chờ qua VNPAY. Hiện tại chỉ hỗ trợ tiếp tục thanh toán qua PayOS.
                </p>
              ) : detectOnlineGateway(detail) === 'PAYOS' ? (
                <Link
                  to={paymentCheckoutPath(detail.id)}
                  className="inline-flex w-full items-center justify-center rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold whitespace-nowrap text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                >
                  Tiếp tục thanh toán
                </Link>
              ) : (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Chưa xác định được cổng thanh toán cho giao dịch #{detail.id}. Vui lòng kiểm tra
                  trạng thái hoặc liên hệ quầy lễ tân.
                </p>
              )
            ) : (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Giao dịch đang chờ xác nhận từ hệ thống.
              </p>
            ))}

          {linkedSubscription && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                  Thông tin gói đăng ký
                </h3>
                <StatusBadge
                  label={SUBSCRIPTION_STATUS_META[linkedSubscription.status].label}
                  tone={SUBSCRIPTION_STATUS_META[linkedSubscription.status].tone}
                  className="whitespace-nowrap"
                />
              </div>
              <dl className="space-y-2 rounded-lg border border-slate-200 p-3 text-sm tabular-nums">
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
              <h3 className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                Hóa đơn
              </h3>
              {invoiceQuery.isPending && (
                <p role="status" aria-live="polite" className="text-sm text-slate-600">
                  Đang tải hóa đơn…
                </p>
              )}
              {isInvoiceNotFound && (
                <p className="text-sm text-slate-600">Chưa có hóa đơn cho giao dịch này.</p>
              )}
              {invoiceQuery.error && !isInvoiceNotFound && (
                <ErrorWithRetry
                  error={invoiceQuery.error}
                  onRetry={() => void invoiceQuery.refetch()}
                />
              )}
              {invoice && (
                <>
                  <dl className="space-y-2 rounded-lg border border-slate-200 p-3 text-sm tabular-nums">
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

function ErrorWithRetry({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="space-y-2">
      <PaymentErrorState error={error} />
      <button
        type="button"
        onClick={onRetry}
        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
      >
        Thử lại
      </button>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-slate-600">{label}</dt>
      <dd className="text-right text-slate-900">{value}</dd>
    </div>
  );
}
