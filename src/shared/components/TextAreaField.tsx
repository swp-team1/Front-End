import type { ComponentProps, ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

interface TextAreaFieldProps extends ComponentProps<'textarea'> {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
}

/** Ô nhập nhiều dòng, cùng bố cục nhãn và lỗi với TextField. */
export function TextAreaField({ id, label, hint, error, className, ...props }: TextAreaFieldProps) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="mb-1.5 text-sm text-muted">
          {hint}
        </p>
      )}
      <textarea
        id={id}
        rows={3}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={cn('field w-full py-2.5', className)}
        {...props}
      />
      {error && (
        <p id={`${id}-error`} className="mt-1.5 flex items-center gap-1.5 text-sm text-danger">
          <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}
