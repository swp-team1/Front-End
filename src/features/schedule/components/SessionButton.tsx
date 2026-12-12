import type { CSSProperties } from 'react';
import { cn } from '@/shared/utils/cn';
import { formatLocalDate, formatLocalTime } from '@/shared/utils/format';
import { getSessionView, type SessionTone } from '@/features/schedule/sessionView';
import type { ClassSession } from '@/features/schedule/types';

const TONE_CLASSES: Record<SessionTone, string> = {
  open: 'border-ok bg-ok-soft text-content [&_em]:text-ok',
  mine: 'border-brand bg-brand text-on-brand',
  full: 'border-muted bg-raised text-muted',
  done: 'border-transparent bg-canvas text-muted',
  cancelled:
    'border-dashed border-danger bg-surface text-muted [&_b]:line-through [&_em]:text-danger',
};

interface SessionButtonProps {
  session: ClassSession;
  isBooked: boolean;
  isTeaching?: boolean;
  isSelected: boolean;
  /** grid: ô trong lịch tuần. list: hàng trong danh sách theo ngày trên điện thoại. */
  layout: 'grid' | 'list';
  style?: CSSProperties;
  onSelect: (session: ClassSession) => void;
}

export function SessionButton({
  session,
  isBooked,
  isTeaching = false,
  isSelected,
  layout,
  style,
  onSelect,
}: SessionButtonProps) {
  const view = getSessionView(session, isBooked, isTeaching);
  const start = formatLocalTime(session.startTime);

  return (
    <button
      type="button"
      style={style}
      onClick={() => onSelect(session)}
      aria-pressed={isSelected}
      aria-label={`${session.sportClassName}, ${formatLocalDate(session.sessionDate)}, ${start} đến ${formatLocalTime(session.endTime)}, ${view.label}`}
      className={cn(
        'rounded-md border-[1.5px] text-left leading-tight transition-colors hover:border-content',
        layout === 'grid'
          ? 'absolute flex flex-col items-start overflow-hidden px-1.5 py-1'
          : 'grid min-h-15 w-full grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3 px-3.5 py-2.5',
        TONE_CLASSES[view.tone],
        isSelected && 'z-[2] border-surface outline-3 outline-content',
      )}
    >
      <time
        className={cn(
          'font-semibold tabular-nums',
          layout === 'grid' ? 'text-[12px]' : 'text-base',
        )}
      >
        {start}
      </time>
      <b className={layout === 'grid' ? 'line-clamp-2 max-w-full shrink-0 text-xs' : 'text-sm'}>
        {session.sportClassName}
      </b>
      <em
        className={cn(
          'font-semibold whitespace-nowrap not-italic',
          layout === 'grid' ? 'mt-auto text-[12px]' : 'text-xs',
        )}
      >
        {view.label}
      </em>
    </button>
  );
}
