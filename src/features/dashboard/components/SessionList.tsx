import { CalendarDays } from 'lucide-react';
import { EmptyState } from '@/shared/components/StateBlock';
import { ClassSessionStatus } from '@/shared/constants/enums';
import { cn } from '@/shared/utils/cn';
import { formatLocalDate, formatLocalTime } from '@/shared/utils/format';
import { vietnamTime, weekdayLabel } from '@/shared/utils/week';
import type { DashboardSession } from '@/features/dashboard/types';

interface SessionListProps {
  sessions: DashboardSession[];
  emptyText: string;
  /** Danh sách nhiều ngày: hiện thứ và ngày thay cho giờ kết thúc. */
  showDate?: boolean;
  /** Huấn luyện viên xem lịch của mình thì không cần lặp lại tên. */
  hideCoach?: boolean;
}

const isOver = (session: DashboardSession) =>
  vietnamTime(session.sessionDate, session.endTime) <= Date.now();

function occupancyText(session: DashboardSession): string {
  if (session.status === ClassSessionStatus.CANCELLED) return 'Đã hủy';
  if (session.status === ClassSessionStatus.COMPLETED) return 'Hoàn thành';
  if (isOver(session)) return 'Đã qua';
  return `${session.currentBookings}/${session.capacity} chỗ`;
}

export function SessionList({ sessions, emptyText, showDate, hideCoach }: SessionListProps) {
  if (sessions.length === 0) return <EmptyState icon={CalendarDays} title={emptyText} />;

  const sorted = [...sessions].sort((a, b) =>
    (a.sessionDate + a.startTime).localeCompare(b.sessionDate + b.startTime),
  );

  return (
    <ol>
      {sorted.map((session) => (
        <li
          key={session.id}
          className={cn(
            'grid gap-3 border-t border-line py-3 first:border-0 first:pt-1',
            showDate
              ? 'grid-cols-[124px_minmax(0,1fr)_auto]'
              : 'grid-cols-[72px_minmax(0,1fr)_auto]',
            isOver(session) && 'text-muted',
          )}
        >
          <div className="leading-tight tabular-nums">
            <b className="block text-lg leading-tight">{formatLocalTime(session.startTime)}</b>
            <span className="text-xs text-muted">
              {showDate
                ? `${weekdayLabel(session.sessionDate)}, ${formatLocalDate(session.sessionDate).slice(0, 5)}`
                : formatLocalTime(session.endTime)}
            </span>
          </div>
          <div className="min-w-0">
            <b>{session.sportClassName}</b>
            <p className="text-sm text-muted">
              {hideCoach
                ? session.roomName
                : `${session.substituteCoachName ?? session.coachName}, ${session.roomName}`}
            </p>
          </div>
          <span
            className={cn(
              'text-sm font-semibold whitespace-nowrap tabular-nums',
              session.status === ClassSessionStatus.CANCELLED && 'text-danger',
            )}
          >
            {occupancyText(session)}
          </span>
        </li>
      ))}
    </ol>
  );
}
