import type { ReactNode } from 'react';
import { cn } from '@/shared/utils/cn';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  count?: ReactNode;
}

interface TabsProps<T extends string> {
  ariaLabel: string;
  items: readonly TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  /** Có thì mỗi tab trỏ tới panel có id `${idPrefix}-panel-${tab}`. */
  idPrefix?: string;
}

/** Hàng tab gạch chân dùng chung cho các trang có nhiều danh sách. */
export function Tabs<T extends string>({
  ariaLabel,
  items,
  value,
  onChange,
  idPrefix,
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex gap-6 overflow-x-auto border-b border-line"
    >
      {items.map((item, index) => {
        const selected =
          item.id === value || (index === 0 && !items.some(({ id }) => id === value));
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={idPrefix && `${idPrefix}-tab-${item.id}`}
            aria-controls={idPrefix && selected ? `${idPrefix}-panel-${item.id}` : undefined}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(event) => {
              const key = event.key;
              if (key !== 'ArrowLeft' && key !== 'ArrowRight' && key !== 'Home' && key !== 'End') {
                return;
              }
              event.preventDefault();
              const target =
                key === 'Home'
                  ? 0
                  : key === 'End'
                    ? items.length - 1
                    : (index + (key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
              const tabs =
                event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                  '[role="tab"]',
                );
              tabs?.[target]?.focus();
              onChange(items[target].id);
            }}
            className={cn(
              'flex min-h-11 shrink-0 items-center gap-2 border-b-[3px] font-semibold transition-colors -outline-offset-2',
              selected
                ? 'border-brand text-content'
                : 'border-transparent text-muted hover:text-content',
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span className="text-sm font-normal text-muted tabular-nums">{item.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
