import { pendingForMember, PENDING_CONFLICT } from '@/shared/utils/pendingSubscription';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { PaymentMethod, SubscriptionStatus, UserRole } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { formatCurrencyVND } from '@/shared/utils/format';
import { DownloadInvoicePdfButton } from '@/features/payments/components/DownloadInvoicePdfButton';
import type { CounterHandoff } from '@/features/payments/counterHandoff';
import { PaymentErrorState } from '@/features/payments/components/PaymentNotices';
import { useCounterMembers, useCounterPayment } from '@/features/payments/hooks/usePaymentWrites';
import { getReconciliationGuidance } from '@/features/payments/paymentStatus';
import { evaluateOfflinePaymentEligibility } from '@/features/payments/sepayCheckout';
import { COUNTER_PAYMENT_LOCKED, realPaymentWrites } from '@/features/payments/paymentWritePolicy';
import type { OfflinePaymentMethod } from '@/features/payments/types';

const ring = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const field =
  'mt-1 min-h-10 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm ' + ring;
const button =
  'min-h-10 rounded-md border border-line bg-surface px-3 py-2 text-sm font-medium hover:bg-raised disabled:opacity-60 ' +
  ring;

export function CounterPaymentPanel({
  viewerId,
  handoff,
}: {
  viewerId: number;
  handoff: CounterHandoff | null;
}) {
  const [keyword, setKeyword] = useState<string | null>(null);
  const [memberId, setMemberId] = useState(handoff?.memberId ?? null);
  const [subscriptionId, setSubscriptionId] = useState(handoff?.subscriptionId ?? null);
  const [method, setMethod] = useState<OfflinePaymentMethod>(PaymentMethod.CASH);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const mounted = useRef(false);
  const { lookup, member, subscriptions, memberPayments } = useCounterMembers(
    viewerId,
    keyword,
    memberId,
  );
  const payment = useCounterPayment();
  const locked = !USE_MOCK_API && !realPaymentWrites.offline;
  const { subscription: pending, conflict } = pendingForMember(subscriptions.data);
  const selected = pending?.id === subscriptionId ? pending : undefined;
  const selectedSubPayments =
    selected && !USE_MOCK_API
      ? (memberPayments.data ?? []).filter((item) => item.subscriptionId === selected.id)
      : [];
  const offlineEligibility = evaluateOfflinePaymentEligibility(selectedSubPayments);
  // Chưa đọc được giao dịch của hội viên thì chưa biết có phiên VietQR đang mở hay không: khóa thu tiền.
  const isBlockedByOnlinePayment =
    !USE_MOCK_API &&
    (!memberPayments.isSuccess || memberPayments.isFetching || !offlineEligibility.allowed);
  const result = payment.data;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function selectMember(id: number) {
    setMemberId(id);
    setSubscriptionId(null);
    setAmount('');
    setMethod(PaymentMethod.CASH);
    setError(null);
    payment.reset();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked || isBlockedByOnlinePayment || submitting.current || !member.data || !selected) {
      return;
    }
    const confirmedAmount = Number(amount);
    if (
      !Number.isSafeInteger(confirmedAmount) ||
      confirmedAmount <= 0 ||
      confirmedAmount !== selected.price
    ) {
      setError(new Error('Số tiền xác nhận phải đúng với số tiền của gói.'));
      return;
    }

    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      const [latestMember, latest, latestPayments] = await Promise.all([
        member.refetch(),
        subscriptions.refetch(),
        USE_MOCK_API ? Promise.resolve(null) : memberPayments.refetch(),
      ]);
      if (!mounted.current) return;
      const current = pendingForMember(latest.data).subscription;
      if (!latestMember.isSuccess) throw latestMember.error;
      if (latest.error) throw latest.error;
      if (
        !current ||
        current.id !== selected.id ||
        current.status !== SubscriptionStatus.PENDING_PAYMENT ||
        current.price !== confirmedAmount
      ) {
        throw new ApiClientError(
          409,
          'Gói đã thay đổi. Kiểm tra danh sách giao dịch trước khi thu tiền.',
        );
      }
      if (!USE_MOCK_API) {
        if (!latestPayments?.isSuccess || !latestPayments.data) {
          setError(
            new Error('Chưa xác minh được danh sách giao dịch. Tải lại trước khi thu tiền.'),
          );
          return;
        }
        const freshCheck = evaluateOfflinePaymentEligibility(
          latestPayments.data.filter((item) => item.subscriptionId === current.id),
        );
        if (!freshCheck.allowed) return;
      }
      await payment.mutateAsync({
        viewerId,
        member: latestMember.data,
        subscription: current,
        paymentMethod: method,
        confirmedAmount,
      });
    } catch (failure) {
      if (failure instanceof ApiClientError && (failure.code === 409 || failure.code >= 500)) {
        setError(
          new Error(
            'Chưa xác nhận được lần ghi nhận này. Đối soát danh sách giao dịch trước khi thử lại.',
          ),
        );
      } else {
        setError(failure instanceof Error ? failure : new Error('Không thể ghi nhận thanh toán.'));
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="counter-payment-heading"
      className="space-y-4 rounded-lg border border-line bg-surface p-4 text-content sm:p-5"
    >
      <h2 id="counter-payment-heading" className="text-lg font-semibold">
        Thu tại quầy
      </h2>
      {locked && (
        <p className="rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-sm text-warn">
          {COUNTER_PAYMENT_LOCKED}
        </p>
      )}
      {USE_MOCK_API && <p className="text-sm text-muted">Chế độ mô phỏng. Không nhận tiền thật.</p>}

      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setKeyword(String(new FormData(event.currentTarget).get('keyword') ?? '').trim());
        }}
      >
        <label className="min-w-0 flex-1 text-sm font-medium">
          Tên hoặc email hội viên
          <input name="keyword" className={field} type="search" maxLength={120} />
        </label>
        <button type="submit" className={button} disabled={busy}>
          Tìm hội viên
        </button>
      </form>
      {keyword !== null && lookup.isPending && (
        <p role="status" className="text-sm">
          Đang tìm hội viên…
        </p>
      )}
      {lookup.error && <PaymentErrorState error={lookup.error} />}
      {lookup.data?.length === 0 && (
        <p role="status" className="text-sm text-muted">
          Không tìm thấy hội viên phù hợp.
        </p>
      )}
      {Boolean(lookup.data?.length) && (
        <ul
          aria-label="Hội viên tìm thấy"
          className="max-h-48 divide-y divide-line overflow-y-auto rounded-md border border-line"
        >
          {lookup.data?.map((option) => (
            <li key={option.id}>
              <button
                type="button"
                disabled={busy}
                aria-pressed={memberId === option.id}
                onClick={() => selectMember(option.id)}
                className={
                  'block w-full min-w-0 px-3 py-2 text-left text-sm hover:bg-raised ' + ring
                }
              >
                <span className="font-medium">{option.fullName}</span>
                <span className="block break-all text-muted">{option.email}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {memberId !== null && (member.isPending || (member.isSuccess && subscriptions.isPending)) && (
        <p role="status" className="text-sm">
          Đang tải gói đăng ký…
        </p>
      )}
      {member.error && <PaymentErrorState error={member.error} />}
      {subscriptions.error && <PaymentErrorState error={subscriptions.error} />}
      {memberPayments.error && (
        <div className="space-y-2">
          <PaymentErrorState error={memberPayments.error} />
          <button
            type="button"
            disabled={busy || memberPayments.isFetching}
            onClick={() => {
              setError(null);
              void memberPayments.refetch();
            }}
            className={button}
          >
            Tải lại giao dịch hội viên
          </button>
        </div>
      )}
      {member.isSuccess && (
        <form
          aria-label="Ghi nhận tại quầy"
          onSubmit={(event) => void submit(event)}
          className="space-y-3 border-t border-line pt-4"
        >
          <p className="text-sm">
            Hội viên <strong>{member.data.fullName}</strong>
          </p>
          {subscriptions.isSuccess && subscriptionId !== null && !selected && !result && (
            <p role="status" className="text-sm text-warn">
              Gói được chọn không nằm trong danh sách chờ thanh toán của hội viên này.
            </p>
          )}
          {subscriptions.isSuccess && !pending && !conflict && !result && (
            <p className="text-sm text-muted">Hội viên không có gói chờ thanh toán.</p>
          )}
          {conflict && <p role="alert">{PENDING_CONFLICT}</p>}
          {subscriptions.isSuccess && pending && !result && (
            <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="min-w-0 text-sm font-medium">
                Gói chờ thanh toán
                <select
                  className={field}
                  value={selected?.id ?? ''}
                  onChange={(event) => {
                    setSubscriptionId(Number(event.target.value) || null);
                    setAmount('');
                    setError(null);
                  }}
                >
                  <option value="">Chọn gói</option>
                  <option value={pending.id}>
                    {pending.membershipPackageName} (#{pending.id})
                  </option>
                </select>
              </label>
              {selected && (
                <>
                  <label className="text-sm font-medium">
                    Phương thức thu
                    <select
                      className={field}
                      value={method}
                      onChange={(event) =>
                        setMethod(
                          event.target.value === PaymentMethod.BANK_TRANSFER
                            ? PaymentMethod.BANK_TRANSFER
                            : PaymentMethod.CASH,
                        )
                      }
                    >
                      <option value={PaymentMethod.CASH}>Tiền mặt</option>
                      <option value={PaymentMethod.BANK_TRANSFER}>Chuyển khoản</option>
                    </select>
                  </label>
                  <label className="text-sm font-medium">
                    Xác nhận số tiền (VND)
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]+"
                      maxLength={16}
                      required
                      value={amount}
                      className={field + ' tabular-nums'}
                      onChange={(event) => setAmount(event.target.value)}
                    />
                  </label>
                  <p className="self-center text-sm text-content">
                    Số tiền phải thu{' '}
                    <strong className="tabular-nums">{formatCurrencyVND(selected.price)}</strong>
                  </p>
                  {isBlockedByOnlinePayment && !offlineEligibility.allowed && (
                    <div
                      role="alert"
                      className="space-y-1 rounded-md border border-warn/40 bg-warn-soft p-3 text-xs text-warn sm:col-span-2 lg:col-span-3"
                    >
                      {offlineEligibility.reason === 'RECONCILIATION_REQUIRED' ? (
                        <>
                          <p className="font-semibold">
                            {getReconciliationGuidance(UserRole.RECEPTIONIST).title} (#
                            {offlineEligibility.paymentId})
                          </p>
                          <p className="leading-relaxed text-warn">
                            {getReconciliationGuidance(UserRole.RECEPTIONIST).body}
                          </p>
                        </>
                      ) : offlineEligibility.reason === 'ALREADY_PAID' ? (
                        <p className="font-semibold">
                          Gói đã có giao dịch thành công (#{offlineEligibility.paymentId})
                        </p>
                      ) : offlineEligibility.reason === 'PENDING_PAYMENT' ? (
                        <>
                          <p className="font-semibold">
                            Đang có giao dịch chờ thanh toán (#{offlineEligibility.paymentId})
                          </p>
                          <p className="leading-relaxed text-warn">
                            Cần hủy hoặc đợi xác minh đóng liên kết trực tuyến trước khi thu tiền
                            tại quầy để tránh thu trùng.
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="font-semibold">
                            Chưa được phép thu tại quầy thay thế cho giao dịch #
                            {offlineEligibility.paymentId}
                          </p>
                          <p className="leading-relaxed text-warn">
                            Hệ thống chưa xác nhận liên kết trực tuyến đã đóng hoàn toàn. Báo Quản
                            lý đối soát trước khi thu tiền.
                          </p>
                        </>
                      )}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={locked || isBlockedByOnlinePayment || subscriptions.isFetching}
                    className={
                      'min-h-10 rounded-md bg-brand px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-60 ' +
                      ring
                    }
                  >
                    {busy ? 'Đang xác minh…' : 'Xác nhận đã thu tiền'}
                  </button>
                </>
              )}
            </fieldset>
          )}
        </form>
      )}
      {error && <PaymentErrorState error={error} />}
      {result && (
        <div className="space-y-2 rounded-md border border-ok/40 bg-ok-soft p-3 text-sm text-ok">
          <p role="status">
            Đã ghi nhận giao dịch #{result.id} · {formatCurrencyVND(result.amount)}
            {USE_MOCK_API ? ' (mô phỏng)' : ''}
          </p>
          {!USE_MOCK_API && <DownloadInvoicePdfButton key={result.id} paymentId={result.id} />}
        </div>
      )}
    </section>
  );
}
