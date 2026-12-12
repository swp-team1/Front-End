import type { ReactNode } from 'react';
import { RefreshCw, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Button } from '@/shared/components/Button';
import { cn } from '@/shared/utils/cn';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, children, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'grid justify-items-center gap-1.5 px-4 py-8 text-center text-muted',
        className,
      )}
    >
      <Icon className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
      <p className="font-bold text-content">{title}</p>
      {children && <div className="max-w-[40ch] text-sm">{children}</div>}
    </div>
  );
}

/** Lỗi tải dữ liệu, kèm nút tải lại. */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="grid justify-items-start gap-3 py-2">
      <p className="flex items-start gap-2 text-danger">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        {message}
      </p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Thử lại
        </Button>
      )}
    </div>
  );
}

export function LoadingRows({ rows = 3, label = 'Đang tải…' }: { rows?: number; label?: string }) {
  return (
    <div role="status" className="grid gap-2">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="block h-12 animate-pulse rounded-md bg-line/50" />
      ))}
    </div>
  );
}
