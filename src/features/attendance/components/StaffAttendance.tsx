import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { ClassSessionStatus } from '@/shared/constants/enums';
import { cn } from '@/shared/utils/cn';
import { formatLocalTime, toDateKeyVN } from '@/shared/utils/format';
import { serverMessage } from '@/shared/utils/serverMessage';
import { addDaysToDateKey, parseIsoDateKey, vietnamTime, weekdayLabel } from '@/shared/utils/week';
import { Button } from '@/shared/components/Button';
import { PageHeader } from '@/shared/components/PageHeader';
import { EmptyState, ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import { SessionAttendance } from '@/features/attendance/components/SessionAttendance';
import { useAttendanceSessions } from '@/features/attendance/hooks/useAttendance';
import type { AttendanceSession } from '@/features/attendance/types';

/** Mở sẵn buổi đang diễn ra hoặc sắp tới gần nhất. Hết buổi thì mở buổi cuối ngày. */
function defaultSession(sessions: AttendanceSession[]): AttendanceSession | undefined {
  const active = sessions.filter((item) => item.status !== ClassSessionStatus.CANCELLED);
  return (
    active.find((item) => vietnamTime(item.sessionDate, item.endTime) > Date.now()) ??
    active.at(-1) ??
    sessions[0]
  );
}

export function StaffAttendance({ coachId }: { coachId?: number }) {
  const todayKey = toDateKeyVN();
  const [dateKey, setDateKey] = useState(todayKey);
  const [pickedId, setPickedId] = useState<number | null>(null);
  const query = useAttendanceSessions(dateKey, coachId);
  const isCoach = coachId !== undefined;

  const sessions = [...(query.data ?? [])].sort((a, b) => a.startTime.localeCompare(b.startTime));
  const selected = sessions.find((item) => item.id === pickedId) ?? defaultSession(sessions);

  const changeDate = (next: string) => {
    if (!parseIsoDateKey(next)) return; // người dùng xóa trắng ô ngày
    setDateKey(next);
    setPickedId(null);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Điểm danh"
        description={
          isCoach
            ? 'Các buổi bạn dạy chính hoặc dạy thay.'
            : 'Chọn buổi học rồi ghi học viên có mặt khi đến quầy.'
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          aria-label="Ngày trước"
          onClick={() => changeDate(addDaysToDateKey(dateKey, -1))}
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </Button>
        <input
          type="date"
          aria-label="Ngày điểm danh"
          value={dateKey}
          onChange={(event) => changeDate(event.target.value)}
          className="field"
        />
        <Button
          variant="secondary"
          aria-label="Ngày sau"
          onClick={() => changeDate(addDaysToDateKey(dateKey, 1))}
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </Button>
        <span className="font-semibold">
          {dateKey === todayKey ? 'Hôm nay' : weekdayLabel(dateKey)}
        </span>
        {dateKey !== todayKey && (
          <Button variant="secondary" onClick={() => changeDate(todayKey)}>
            Về hôm nay
          </Button>
        )}
      </div>

      {query.isPending ? (
        <LoadingRows rows={4} label="Đang tải buổi học…" />
      ) : query.isError && !query.data ? (
        <ErrorState
          message={serverMessage(query.error, {}, 'Không tải được buổi học.')}
          onRetry={() => void query.refetch()}
        />
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={isCoach ? 'Bạn không có buổi dạy ngày này' : 'Ngày này không có buổi học'}
        />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(260px,1fr)_minmax(0,2fr)]">
          <ul aria-label="Buổi học trong ngày" className="grid gap-2">
            {sessions.map((session) => {
              const isSelected = session.id === selected?.id;
              return (
                <li key={session.id}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setPickedId(session.id)}
                    className={cn(
                      'grid w-full grid-cols-[56px_minmax(0,1fr)_auto] items-baseline gap-3 rounded-lg border px-4 py-3 text-left transition-colors',
                      isSelected
                        ? 'border-content bg-content text-canvas'
                        : 'border-line bg-surface hover:bg-raised',
                    )}
                  >
                    <b className="text-lg tabular-nums">{formatLocalTime(session.startTime)}</b>
                    <span className="min-w-0">
                      <b className="block break-words">{session.sportClassName}</b>
                      <span className={cn('text-sm', !isSelected && 'text-muted')}>
                        {session.roomName}
                      </span>
                    </span>
                    <span className={cn('text-sm tabular-nums', !isSelected && 'text-muted')}>
                      {session.status === ClassSessionStatus.CANCELLED
                        ? 'Đã hủy'
                        : `${session.currentBookings} chỗ`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {selected && (
            <SessionAttendance
              key={selected.id}
              session={selected}
              todayKey={todayKey}
              canSeeRoster={!isCoach}
            />
          )}
        </div>
      )}
    </div>
  );
}
