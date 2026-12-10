import { ArrowUpRight, Clock, MapPin, User, Users } from 'lucide-react';
import { ClassSessionStatus } from '@/shared/constants/enums';
import { cn } from '@/shared/utils/cn';
import { formatLocalDate, formatLocalTime, toDateKeyVN } from '@/shared/utils/format';
import {
  DAY_OF_WEEK_ORDER,
  DAY_OF_WEEK_SHORT_LABELS,
  getSessionEditability,
  getWeekDateKeys,
  SESSION_STATUS_CONFIG,
} from '@/features/schedule/constants';
import type { ClassSession } from '@/features/schedule/types';

interface WeeklyScheduleGridProps {
  weekStart: string;
  sessions: ClassSession[];
  selectedSessionId: number | null;
  isLoading: boolean;
  isMemberView?: boolean;
  onSelectSession: (session: ClassSession) => void;
}

export function WeeklyScheduleGrid({
  weekStart,
  sessions,
  selectedSessionId,
  isLoading,
  isMemberView = false,
  onSelectSession,
}: WeeklyScheduleGridProps) {
  const weekDates = getWeekDateKeys(weekStart);
  const todayKey = toDateKeyVN();

  const sessionsByDate = new Map<string, ClassSession[]>();
  for (const dateKey of weekDates) {
    sessionsByDate.set(dateKey, []);
  }
  for (const session of sessions) {
    const bucket = sessionsByDate.get(session.sessionDate);
    if (bucket) {
      bucket.push(session);
    }
  }
  for (const bucket of sessionsByDate.values()) {
    bucket.sort((a, b) => a.startTime.localeCompare(b.startTime));
  }

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-7">
        {weekDates.map((dateKey) => (
          <div
            key={dateKey}
            className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-3"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-7">
      {weekDates.map((dateKey, idx) => {
        const daySessions = sessionsByDate.get(dateKey) ?? [];
        const dayEnum = DAY_OF_WEEK_ORDER[idx];
        const isToday = dateKey === todayKey;
        const shortDate = formatLocalDate(dateKey).slice(0, 5);

        return (
          <section
            key={dateKey}
            aria-label={`${DAY_OF_WEEK_SHORT_LABELS[dayEnum]} ${shortDate}`}
            className={cn(
              'flex min-h-[220px] flex-col rounded-2xl border bg-white shadow-xs',
              isToday ? 'border-emerald-300 ring-1 ring-emerald-500/20' : 'border-slate-200',
            )}
          >
            <div
              className={cn(
                'flex items-center justify-between border-b px-3 py-2.5',
                isToday ? 'border-emerald-100 bg-emerald-50/70' : 'border-slate-100 bg-slate-50/60',
              )}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    'text-xs font-bold',
                    isToday ? 'text-emerald-700' : 'text-slate-700',
                  )}
                >
                  {DAY_OF_WEEK_SHORT_LABELS[dayEnum]}
                </span>
                <span className="text-xs font-medium text-slate-500 tabular-nums">{shortDate}</span>
              </div>
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-500 shadow-2xs tabular-nums">
                {daySessions.length}
              </span>
            </div>

            <div className="flex flex-1 flex-col gap-2 p-2.5">
              {daySessions.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-100 px-2 py-6 text-center text-[11px] text-slate-400">
                  Không có buổi học
                </div>
              ) : (
                daySessions.map((session) => {
                  const isSelected = selectedSessionId === session.id;
                  const statusMeta = SESSION_STATUS_CONFIG[session.status];
                  const isCancelled = session.status === ClassSessionStatus.CANCELLED;
                  const isCompleted = session.status === ClassSessionStatus.COMPLETED;
                  const editability = getSessionEditability(session);
                  const isFull = session.availableSpots <= 0;

                  return (
                    <button
                      key={session.id}
                      type="button"
                      onClick={() => onSelectSession(session)}
                      aria-pressed={isSelected}
                      className={cn(
                        'w-full rounded-xl border p-2.5 text-left transition',
                        isCancelled && 'opacity-75',
                        isSelected
                          ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                          : isCancelled
                            ? 'border-rose-200/80 bg-rose-50/30 hover:border-rose-300'
                            : isCompleted
                              ? 'border-slate-200/80 bg-slate-50/60 hover:border-slate-300'
                              : 'border-slate-200/80 bg-white hover:border-emerald-300 hover:bg-slate-50/70',
                      )}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums',
                            isCancelled
                              ? 'text-rose-600'
                              : isCompleted
                                ? 'text-slate-500'
                                : 'text-emerald-700',
                          )}
                        >
                          <Clock className="h-3 w-3 shrink-0" />
                          {formatLocalTime(session.startTime)}–{formatLocalTime(session.endTime)}
                        </span>
                        <span
                          className={cn('h-2 w-2 shrink-0 rounded-full', statusMeta.dotClass)}
                          title={statusMeta.label}
                        />
                      </div>

                      <p
                        className={cn(
                          'mt-1.5 line-clamp-2 text-xs font-bold',
                          isCancelled
                            ? 'text-slate-500 line-through decoration-rose-400/70'
                            : 'text-slate-900',
                        )}
                      >
                        {session.sportClassName}
                      </p>

                      <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                        {session.disciplineName}
                      </p>

                      <div className="mt-2 space-y-1 text-[11px] text-slate-600">
                        <p className="flex items-center gap-1 truncate">
                          <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                          <span className="truncate">{session.roomName}</span>
                        </p>
                        <p className="flex items-center gap-1 truncate">
                          <User className="h-3 w-3 shrink-0 text-slate-400" />
                          <span className="truncate">
                            {session.substituteCoachName
                              ? `${session.substituteCoachName} (thay)`
                              : session.coachName}
                          </span>
                        </p>
                      </div>

                      <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-1.5 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700 tabular-nums">
                          <Users className="h-3 w-3 text-slate-400" />
                          {session.currentBookings}/{session.capacity}
                        </span>
                        {isCancelled ? (
                          <span className="font-semibold text-rose-600">Đã hủy</span>
                        ) : isCompleted ? (
                          <span className="font-semibold text-slate-500">Hoàn thành</span>
                        ) : editability.isPast ? (
                          <span className="font-semibold text-slate-500">Đã qua</span>
                        ) : (
                          <span
                            className={cn(
                              'font-semibold',
                              isFull ? 'text-rose-600' : 'text-emerald-600',
                            )}
                          >
                            {isFull ? 'Đã đầy' : `Còn ${session.availableSpots}`}
                          </span>
                        )}
                      </div>

                      {isMemberView && editability.canBook && (
                        <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <span>{isFull ? 'Xem tình trạng đặt chỗ' : 'Đặt lịch ngay'}</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
