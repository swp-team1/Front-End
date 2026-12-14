import { cn } from '@/shared/utils/cn';
import { formatLocalDate, toDateKeyVN } from '@/shared/utils/format';
import {
  DAY_OF_WEEK_LABELS,
  DAY_OF_WEEK_ORDER,
  formatWeekRangeLabel,
  getWeekDateKeys,
} from '@/features/schedule/constants';
import { SessionButton } from '@/features/schedule/components/SessionButton';
import { buildAxis, columnTrack, layoutLanes, toMinutes } from '@/features/schedule/timetable';
import type { ClassSession } from '@/features/schedule/types';

interface WeeklyScheduleGridProps {
  weekStart: string;
  sessions: ClassSession[];
  selectedSessionId: number | null;
  bookedSessionIds: ReadonlySet<number>;
  teachingSessionIds?: ReadonlySet<number>;
  onSelectSession: (session: ClassSession) => void;
}

const hourLabel = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

/** Lịch tuần dạng thời khóa biểu: cột là ngày, trục dọc là giờ, chiều cao ô bằng thời lượng buổi. */
export function WeeklyScheduleGrid({
  weekStart,
  sessions,
  selectedSessionId,
  bookedSessionIds,
  teachingSessionIds,
  onSelectSession,
}: WeeklyScheduleGridProps) {
  const todayKey = toDateKeyVN();
  const axis = buildAxis(sessions);
  const days = getWeekDateKeys(weekStart).map((dateKey, index) => {
    const items = layoutLanes(sessions.filter((session) => session.sessionDate === dateKey));
    return {
      dateKey,
      label: DAY_OF_WEEK_LABELS[DAY_OF_WEEK_ORDER[index]],
      isToday: dateKey === todayKey,
      items,
      laneCount: Math.max(1, ...items.map((item) => item.laneCount)),
    };
  });

  return (
    <div
      role="region"
      aria-label={`Lịch tuần ${formatWeekRangeLabel(weekStart)}`}
      tabIndex={0}
      className="overflow-auto rounded-lg border border-line bg-surface"
    >
      <div
        className="grid w-full min-w-max"
        style={{
          gridTemplateColumns: `52px ${days.map((day) => columnTrack(day.laneCount)).join(' ')}`,
        }}
      >
        <div className="sticky top-0 left-0 z-[4] border-b-2 border-line bg-raised" />
        {days.map((day) => (
          <div
            key={day.dateKey}
            className={cn(
              'sticky top-0 z-[3] border-b-2 border-l border-line px-1.5 py-2.5',
              day.isToday ? 'border-content bg-content text-canvas' : 'bg-raised',
            )}
          >
            <b className="block text-sm">{day.label}</b>
            <span className={cn('text-xs', !day.isToday && 'text-muted')}>
              {day.isToday ? 'Hôm nay' : formatLocalDate(day.dateKey).slice(0, 5)}
            </span>
          </div>
        ))}

        <div
          className="sticky left-0 z-[3] bg-raised text-[12px] text-muted"
          style={{ height: axis.height }}
        >
          {axis.rows.map((row) => (
            <span
              key={row.fromHour}
              className="absolute right-2 pt-0.5 tabular-nums"
              style={{ top: row.top }}
              title={
                row.busy
                  ? undefined
                  : `Không có buổi từ ${hourLabel(row.fromHour)} đến ${hourLabel(row.toHour)}`
              }
            >
              {hourLabel(row.fromHour)}
            </span>
          ))}
        </div>

        {days.map((day) => (
          <div
            key={day.dateKey}
            className="relative border-l border-line"
            style={{ height: axis.height }}
          >
            {axis.rows.map((row) => (
              <i
                key={row.fromHour}
                aria-hidden="true"
                className={cn(
                  'absolute inset-x-0 border-b border-line',
                  !row.busy ? 'bg-canvas' : day.isToday && 'bg-content/5',
                )}
                style={{ top: row.top, height: row.height }}
              />
            ))}
            {day.items.map(({ session, lane, laneCount }) => {
              const top = axis.position(toMinutes(session.startTime));
              const bottom = axis.position(toMinutes(session.endTime));
              return (
                <SessionButton
                  key={session.id}
                  session={session}
                  layout="grid"
                  isBooked={bookedSessionIds.has(session.id)}
                  isTeaching={teachingSessionIds?.has(session.id) ?? false}
                  isSelected={selectedSessionId === session.id}
                  onSelect={onSelectSession}
                  style={{
                    top: top + 2,
                    height: bottom - top - 4,
                    left: `calc(${(lane / laneCount) * 100}% + 2px)`,
                    width: `calc(${100 / laneCount}% - 4px)`,
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
