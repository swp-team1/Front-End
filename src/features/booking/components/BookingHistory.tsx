import { useId, useRef, useState, type FormEvent } from 'react';
import { BookingCreditStatus, BookingStatus } from '@/shared/constants/enums';
import { formatLocalDate, formatLocalTime } from '@/shared/utils/format';
import { canCancelBooking, STAFF_CANCELLATION_LOCKED } from '@/features/booking/bookingRules';
import {
  bookingButton,
  bookingFocus,
  bookingInput,
} from '@/features/booking/components/bookingStyles';
import type { BookingRecord } from '@/features/booking/types';

export function BookingHistory({
  records,
  busy,
  canWrite,
  onCancel,
  now,
}: {
  records: BookingRecord[];
  busy: boolean;
  canWrite: boolean;
  onCancel: (booking: BookingRecord, reason: string) => Promise<void>;
  now: number;
}) {
  const headingId = useId();
  const dialogId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const submitting = useRef(false);
  const [target, setTarget] = useState<number | null>(null);
  const [failure, setFailure] = useState('');
  const booking = records.find((item) => item.id === target);

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!booking || busy || !canWrite || !canCancelBooking(booking) || submitting.current) return;
    submitting.current = true;
    setFailure('');
    const reason = String(new FormData(event.currentTarget).get('reason') ?? '');
    try {
      await onCancel(booking, reason);
      dialog.current?.close();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Chưa xác nhận được kết quả hủy chỗ.');
    } finally {
      submitting.current = false;
    }
  }

  return (
    <section
      id="booking-history"
      aria-labelledby={headingId}
      className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
    >
      <h2 id={headingId} className="font-semibold text-slate-900">
        Chỗ đã đặt
      </h2>
      {!canWrite && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          {STAFF_CANCELLATION_LOCKED}
        </p>
      )}
      {records.length === 0 && <p className="text-sm text-slate-600">Chưa có chỗ đã đặt.</p>}
      {records.length > 0 && (
        <ul className="divide-y divide-slate-100">
          {records.map((item) => {
            const cancelled = item.status === BookingStatus.CANCELLED;
            const isWithinWindow = canCancelBooking(item, now);
            return (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">{item.className}</p>
                  <p className="text-sm text-slate-600 tabular-nums">
                    {formatLocalDate(item.sessionDate)} · {formatLocalTime(item.startTime)}–
                    {formatLocalTime(item.endTime)}
                  </p>
                  {item.cancellationReason && (
                    <p className="text-sm break-words text-slate-600">{item.cancellationReason}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className={cancelled ? 'text-slate-700' : 'font-medium text-emerald-800'}>
                    {cancelled ? 'Đã hủy' : 'Đã đặt'}
                    {item.creditStatus === BookingCreditStatus.REFUNDED && ' · Đã hoàn 1 buổi'}
                  </span>
                  {!cancelled &&
                    (isWithinWindow ? (
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={
                          'Hủy chỗ ' +
                          item.className +
                          ' · ' +
                          formatLocalDate(item.sessionDate) +
                          ' ' +
                          formatLocalTime(item.startTime)
                        }
                        className={bookingButton}
                        onClick={() => {
                          setTarget(item.id);
                          setFailure('');
                          dialog.current?.showModal();
                          back.current?.focus();
                        }}
                      >
                        Hủy chỗ
                      </button>
                    ) : (
                      <span className="text-slate-600">Đã quá hạn hủy</span>
                    ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <dialog
        ref={dialog}
        aria-labelledby={dialogId}
        onClose={() => setTarget(null)}
        onCancel={(event) => {
          if (submitting.current) event.preventDefault();
        }}
        className="m-auto max-h-[90svh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 backdrop:bg-slate-900/45"
      >
        <form className="space-y-4" onSubmit={(event) => void confirm(event)}>
          <h3 id={dialogId} className="text-lg font-semibold text-slate-900">
            Xác nhận hủy chỗ
          </h3>
          <p className="text-sm text-slate-700">
            {booking?.className}{' '}
            {booking &&
              ' · ' +
                formatLocalDate(booking.sessionDate) +
                ' ' +
                formatLocalTime(booking.startTime)}
          </p>
          <label className="block text-sm font-medium text-slate-900">
            Lý do hủy (không bắt buộc)
            <textarea
              key={target}
              name="reason"
              rows={2}
              maxLength={500}
              disabled={busy || !canWrite}
              className={bookingInput + ' mt-1 block'}
            />
          </label>
          {!canWrite && <p className="text-sm text-amber-900">{STAFF_CANCELLATION_LOCKED}</p>}
          {failure && (
            <p role="alert" className="text-sm text-rose-800">
              {failure}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <button
              ref={back}
              type="button"
              disabled={busy}
              className={bookingButton}
              onClick={() => dialog.current?.close()}
            >
              Quay lại
            </button>
            <button
              type="submit"
              disabled={busy || !canWrite || !booking || !canCancelBooking(booking, now)}
              className={
                'min-h-10 rounded-lg bg-rose-700 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-55 ' +
                bookingFocus
              }
            >
              {busy ? 'Đang xác nhận…' : 'Xác nhận hủy'}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
