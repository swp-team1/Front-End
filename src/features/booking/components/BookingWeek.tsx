import { ChevronLeft, ChevronRight, Clock, MapPin } from 'lucide-react';
import { ClassSessionStatus } from '@/shared/constants/enums';
import { formatLocalDate, formatLocalTime } from '@/shared/utils/format';
import { shiftDay } from '@/features/booking/bookingRules';
import { bookingButton, bookingFocus } from '@/features/booking/components/bookingStyles';
import type { BookingSession } from '@/features/booking/types';

const days = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];

export function BookingWeek({
  week,
  day,
  sessions,
  selected,
  busy,
  onWeek,
  onDay,
  onSession,
}: {
  week: string;
  day: string;
  sessions: BookingSession[] | undefined;
  selected: number | undefined;
  busy: boolean;
  onWeek: (week: string) => void;
  onDay: (day: string) => void;
  onSession: (session: BookingSession) => void;
}) {
  const visible = sessions
    ?.filter((session) => session.sessionDate === day)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  return (
    <section
      aria-labelledby="booking-week-heading"
      className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="booking-week-heading" className="font-semibold text-slate-900">
            Lịch buổi học
          </h2>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            {formatLocalDate(week)} – {formatLocalDate(shiftDay(week, 6))}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy}
            className={bookingButton}
            aria-label="Tuần trước"
            onClick={() => onWeek(shiftDay(week, -7))}
          >
            <ChevronLeft size={17} aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={busy}
            className={bookingButton}
            aria-label="Tuần sau"
            onClick={() => onWeek(shiftDay(week, 7))}
          >
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div
        role="group"
        aria-label="Chọn ngày học"
        className="grid grid-cols-4 gap-2 sm:grid-cols-7"
      >
        {days.map((label, index) => {
          const date = shiftDay(week, index);
          return (
            <button
              type="button"
              key={date}
              disabled={busy}
              aria-pressed={date === day}
              onClick={() => onDay(date)}
              className={
                'rounded-lg border px-1 py-2 text-xs font-medium ' +
                bookingFocus +
                ' ' +
                (date === day
                  ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50')
              }
            >
              <span className="block">{label}</span>
              <span className="block text-sm tabular-nums">
                {date.slice(-2)}/{date.slice(5, 7)}
              </span>
            </button>
          );
        })}
      </div>
      {visible?.length === 0 && (
        <p className="text-sm text-slate-600">Ngày này chưa có buổi học.</p>
      )}
      {visible && visible.length > 0 && (
        <ul className="divide-y divide-slate-100">
          {visible.map((session) => (
            <li key={session.id}>
              <button
                type="button"
                disabled={busy}
                aria-pressed={session.id === selected}
                onClick={() => onSession(session)}
                className={
                  'flex w-full flex-wrap items-center justify-between gap-2 rounded-lg p-3 text-left hover:bg-slate-50 ' +
                  bookingFocus +
                  (session.id === selected ? ' bg-emerald-50' : '')
                }
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900">
                    {session.sportClassName}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock size={13} aria-hidden="true" />
                      {formatLocalTime(session.startTime)}–{formatLocalTime(session.endTime)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={13} aria-hidden="true" />
                      {session.roomName}
                    </span>
                  </span>
                </span>
                <span className="text-xs font-medium text-slate-700 tabular-nums">
                  {session.status === ClassSessionStatus.CANCELLED
                    ? 'Đã hủy'
                    : session.status === ClassSessionStatus.COMPLETED
                      ? 'Đã kết thúc'
                      : session.availableSpots > 0
                        ? 'Còn ' + session.availableSpots + ' chỗ'
                        : 'Hết chỗ'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
