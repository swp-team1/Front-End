import { ChevronLeft, ChevronRight, Clock, MapPin } from 'lucide-react';
import { ClassSessionStatus } from '@/shared/constants/enums';
import { formatLocalDate, formatLocalTime } from '@/shared/utils/format';
import { shiftDay } from '@/features/booking/bookingRules';
import { bookingFocus } from '@/features/booking/components/bookingStyles';
import type { BookingSession } from '@/features/booking/types';

const days = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
const shortDays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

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
      className="min-w-0 space-y-4 rounded-lg border border-line bg-surface p-4 sm:p-5"
    >
      <h2 id="booking-week-heading" className="text-lg font-bold">
        Chọn buổi học
      </h2>
      <div className="flex items-center gap-2">
        <p className="order-2 min-w-48 text-center font-semibold tabular-nums">
          {formatLocalDate(week)} – {formatLocalDate(shiftDay(week, 6))}
        </p>
        <div className="contents">
          <button
            type="button"
            disabled={busy}
            className="icon-btn order-1"
            aria-label="Tuần trước"
            onClick={() => onWeek(shiftDay(week, -7))}
          >
            <ChevronLeft size={17} aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={busy}
            className="icon-btn order-3"
            aria-label="Tuần sau"
            onClick={() => onWeek(shiftDay(week, 7))}
          >
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div role="group" aria-label="Chọn ngày học" className="grid grid-cols-7 gap-1 sm:gap-2">
        {days.map((label, index) => {
          const date = shiftDay(week, index);
          return (
            <button
              type="button"
              key={date}
              disabled={busy}
              aria-pressed={date === day}
              aria-label={`${label}, ${formatLocalDate(date)}`}
              onClick={() => onDay(date)}
              className={
                'min-w-0 rounded-md border py-2 text-xs ' +
                bookingFocus +
                ' ' +
                (date === day
                  ? 'border-content bg-content text-canvas'
                  : 'border-line text-content hover:bg-raised')
              }
            >
              <span className="block">{shortDays[index]}</span>
              <span className="block text-base font-bold tabular-nums">{date.slice(-2)}</span>
            </button>
          );
        })}
      </div>
      {visible?.length === 0 && <p className="text-sm text-muted">Ngày này chưa có buổi học.</p>}
      {visible && visible.length > 0 && (
        <ul className="divide-y divide-line">
          {visible.map((session) => (
            <li key={session.id}>
              <button
                type="button"
                disabled={busy}
                aria-pressed={session.id === selected}
                onClick={() => onSession(session)}
                className={
                  'flex w-full flex-wrap items-center justify-between gap-2 rounded-md p-3 text-left hover:bg-raised ' +
                  bookingFocus +
                  (session.id === selected ? ' outline-2 outline-content' : '')
                }
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-content">
                    {session.sportClassName}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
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
                <span className="text-xs font-medium text-content tabular-nums">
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
