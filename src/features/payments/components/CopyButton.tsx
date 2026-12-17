import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import { copyTextToClipboard } from '@/features/payments/copyToClipboard';

type CopyState = 'idle' | 'copied' | 'failed';

/**
 * Nút sao chép một giá trị chuyển khoản. Trạng thái "Đã sao chép" / "Không sao chép được"
 * được đọc qua vùng aria-live; người dùng vẫn bôi đen và chép tay được khi trình duyệt chặn clipboard.
 */
export function CopyButton({
  value,
  label,
  disabled,
  className,
}: {
  value: string;
  /** Tên đối tượng được chép, dùng cho aria-label: "Sao chép <label>". */
  label: string;
  disabled?: boolean;
  className?: string;
}) {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function handleCopy() {
    const ok = await copyTextToClipboard(value);
    setState(ok ? 'copied' : 'failed');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 2500);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleCopy()}
        disabled={disabled}
        aria-label={`Sao chép ${label}`}
        className={cn('btn btn-secondary btn-sm shrink-0 gap-1.5', className)}
      >
        {state === 'copied' ? (
          <Check className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Copy className="h-4 w-4" aria-hidden="true" />
        )}
        <span aria-hidden="true">
          {state === 'copied' ? 'Đã chép' : state === 'failed' ? 'Chép tay' : 'Sao chép'}
        </span>
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {state === 'copied'
          ? `Đã sao chép ${label}`
          : state === 'failed'
            ? `Không sao chép được ${label}, hãy chép thủ công`
            : ''}
      </span>
    </>
  );
}
