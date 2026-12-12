import { useId, type ReactNode } from 'react';
import { cn } from '@/shared/utils/cn';

interface PanelProps {
  title: string;
  /** Link hoặc nút ở góc phải tiêu đề. */
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** Khối nội dung có tiêu đề: nền surface, viền mảnh, không đổ bóng. */
export function Panel({ title, action, className, children }: PanelProps) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className={cn('min-w-0 rounded-lg border border-line bg-surface p-5', className)}
    >
      <header className="mb-3 flex min-h-8 items-center justify-between gap-3">
        <h2 id={headingId} className="text-lg leading-tight font-bold">
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}
