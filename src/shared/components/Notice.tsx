import type { ReactNode } from 'react';
import { CircleCheck, Info, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

type NoticeTone = 'success' | 'info' | 'warning' | 'danger';

const TONES: Record<NoticeTone, { icon: LucideIcon; className: string }> = {
  success: { icon: CircleCheck, className: 'bg-ok-soft text-ok' },
  info: { icon: Info, className: 'bg-info-soft text-info' },
  warning: { icon: TriangleAlert, className: 'bg-warn-soft text-warn' },
  danger: { icon: TriangleAlert, className: 'bg-danger-soft text-danger' },
};

interface NoticeProps {
  tone: NoticeTone;
  title?: ReactNode;
  children?: ReactNode;
  onClose?: () => void;
  className?: string;
}

/** Thông báo trong trang. Lỗi dùng role="alert" để trình đọc màn hình đọc ngay. */
export function Notice({ tone, title, children, onClose, className }: NoticeProps) {
  const { icon: Icon, className: toneClass } = TONES[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex items-start gap-3 rounded-md px-4 py-3', toneClass, className)}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-bold">{title}</p>}
        {children && <div className={title ? 'text-sm' : undefined}>{children}</div>}
      </div>
      {onClose && (
        <button type="button" onClick={onClose} className="shrink-0 p-0.5" aria-label="Đóng">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
