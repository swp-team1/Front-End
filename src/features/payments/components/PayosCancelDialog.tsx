import { useId, useRef, useState, type FormEvent } from 'react';
import { ApiClientError } from '@/shared/types/api';
import { formatCurrencyVND } from '@/shared/utils/format';
import { useCancelPayos } from '@/features/payments/hooks/usePaymentWrites';
import { PAYOS_CANCEL_LOCKED, realPaymentWrites } from '@/features/payments/paymentWritePolicy';
import type { MemberPaymentRecord } from '@/features/payments/types';

const ring =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700';
const button =
  'min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-60 ' +
  ring;

export function PayosCancelDialog({
  payment,
  disabled,
  onCancelled,
}: {
  payment: MemberPaymentRecord;
  disabled: boolean;
  onCancelled?: (updated: MemberPaymentRecord) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const submitting = useRef(false);
  const titleId = useId();
  const detailId = useId();
  const [error, setError] = useState('');
  const cancel = useCancelPayos();
  const locked = !realPaymentWrites.cancelPayos;

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked || disabled || submitting.current) return;
    submitting.current = true;
    setError('');
    const reason =
      String(new FormData(event.currentTarget).get('reason') ?? '').trim() || undefined;
    try {
      const updated = await cancel.mutateAsync({ id: payment.id, reason });
      dialog.current?.close();
      onCancelled?.(updated);
    } catch (failure) {
      const uncertain =
        !(failure instanceof ApiClientError) || failure.code === 409 || failure.code >= 500;
      setError(
        uncertain
          ? 'Chưa xác minh được việc hủy. Kiểm tra trạng thái giao dịch trước khi thao tác tiếp.'
          : failure.message,
      );
    } finally {
      submitting.current = false;
    }
  }

  return (
    <>
      <button
        type="button"
        className={button}
        disabled={disabled}
        onClick={() => {
          setError('');
          dialog.current?.showModal();
          back.current?.focus();
        }}
      >
        {locked ? 'Xem điều kiện hủy' : 'Hủy phiên PayOS'}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        aria-describedby={detailId}
        className="m-auto max-h-[90svh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 text-slate-900 backdrop:bg-slate-900/45"
        onCancel={(event) => {
          if (submitting.current) event.preventDefault();
        }}
      >
        <form className="space-y-4" onSubmit={(event) => void confirm(event)}>
          <h2 id={titleId} className="text-lg font-semibold">
            Hủy phiên PayOS
          </h2>
          <div id={detailId} className="space-y-2 text-sm">
            <p>
              Giao dịch <strong className="tabular-nums">#{payment.id}</strong> ·{' '}
              {formatCurrencyVND(payment.amount)}
            </p>
            <p className="text-slate-600">
              Nếu bạn đã chuyển khoản, hãy quay lại kiểm tra trạng thái để đối soát.
            </p>
            {locked && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-950">
                {PAYOS_CANCEL_LOCKED}
              </p>
            )}
          </div>
          <label className="block text-sm font-medium">
            Lý do hủy (không bắt buộc)
            <textarea
              name="reason"
              maxLength={500}
              rows={2}
              disabled={locked || cancel.isPending}
              className={
                'mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-50 ' +
                ring
              }
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-rose-700">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              ref={back}
              disabled={cancel.isPending}
              className={button}
              onClick={() => dialog.current?.close()}
            >
              Quay lại
            </button>
            <button
              type="submit"
              disabled={locked || disabled || cancel.isPending}
              className={
                'min-h-10 rounded-lg bg-rose-700 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-60 ' +
                ring
              }
            >
              {cancel.isPending ? 'Đang xác minh…' : 'Xác nhận hủy'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
