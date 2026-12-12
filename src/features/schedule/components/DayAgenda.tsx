import { useState } from 'react';
import { cn } from '@/shared/utils/cn';
import { formatLocalDate, toDateKeyVN } from '@/shared/utils/format';
import {
  DAY_OF_WEEK_LABELS,
  DAY_OF_WEEK_ORDER,
  DAY_OF_WEEK_SHORT_LABELS,
  getWeekDateKeys,
} from '@/features/schedule/constants';
import { SessionButton } from '@/features/schedule/components/SessionButton';
import type { ClassSession } from '@/features/schedule/types';

interface DayAgendaProps {
  weekStart: string;
  sessions: ClassSession[];
  selectedSessionId: number | null;
  bookedSessionIds: ReadonlySet<number>;
  teachingSessionIds?: ReadonlySet<number>;
  onSelectSession: (session: ClassSession) => void;
}

/** Lịch trên điện thoại: chọn ngày bằng hàng nút, xem danh sách buổi của ngày đó. */
export function DayAgenda({
  weekStart,
  sessions,
  selectedSessionId,
  bookedSessionIds,
  teachingSessionIds,
  onSelectSession,
}: DayAgendaProps) {
  const dateKeys = getWeekDateKeys(weekStart);
  const [pickedDay, setPickedDay] = useState(toDateKeyVN());
  // Đổi sang tuần khác thì ngày đã chọn không còn trong tuần: lấy ngày đầu tiên có buổi.
  const activeDay = dateKeys.includes(pickedDay)
    ? pickedDay
    : (dateKeys.find((key) => sessions.some((s) => s.sessionDate === key)) ?? dateKeys[0]);
  const daySessions = sessions
    .filter((session) => session.sessionDate === activeDay)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  return (
    <div>
      <div role="group" aria-label="Chọn ngày" className="grid grid-cols-7 gap-1">
        {dateKeys.map((dateKey, index) => {
          const dayOfWeek = DAY_OF_WEEK_ORDER[index];
          const count = sessions.filter((session) => session.sessionDate === dateKey).length;
          const isActive = dateKey === activeDay;
          return (
            <button
              key={dateKey}
              type="button"
              aria-pressed={isActive}
              aria-label={`${DAY_OF_WEEK_LABELS[dayOfWeek]} ${formatLocalDate(dateKey).slice(0, 5)}, ${count} buổi`}
              onClick={() => setPickedDay(dateKey)}
              className={cn(
                'grid min-h-16 justify-items-center rounded-md border py-1.5 leading-tight transition-colors',
                isActive
                  ? 'border-content bg-content text-canvas'
                  : 'border-line bg-surface text-content',
              )}
            >
              <span className="text-xs">{DAY_OF_WEEK_SHORT_LABELS[dayOfWeek]}</span>
              <b className="text-lg tabular-nums">{dateKey.slice(8)}</b>
              <small className={cn('text-[11px]', !isActive && 'text-muted')}>
                {count > 0 ? `${count} buổi` : 'trống'}
              </small>
            </button>
          );
        })}
      </div>

      <h2 className="mt-5 mb-3 text-lg font-bold">
        {DAY_OF_WEEK_LABELS[DAY_OF_WEEK_ORDER[dateKeys.indexOf(activeDay)]]},{' '}
        {formatLocalDate(activeDay).slice(0, 5)}
      </h2>
      <div className="grid gap-2">
        {daySessions.length === 0 && (
          <p className="text-muted">Không có buổi nào trong ngày này.</p>
        )}
        {daySessions.map((session) => (
          <SessionButton
            key={session.id}
            session={session}
            layout="list"
            isBooked={bookedSessionIds.has(session.id)}
            isTeaching={teachingSessionIds?.has(session.id) ?? false}
            isSelected={selectedSessionId === session.id}
            onSelect={onSelectSession}
          />
        ))}
      </div>
    </div>
  );
}
