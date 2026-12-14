import { cn } from '@/shared/utils/cn';

export function Logo({ className }: { className?: string } = {}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2.5 font-display text-2xl leading-none font-bold text-shell-content',
        className,
      )}
    >
      <svg viewBox="0 0 40 24" className="h-5 w-[34px] shrink-0 text-brand" aria-hidden="true">
        <path
          d="M2 8h4v8H2zM8 3h6v18H8zM26 3h6v18h-6zM34 8h4v8h-4zM14 10h12v4H14z"
          fill="currentColor"
        />
      </svg>
      <span className="logo-wordmark">SportCore</span>
    </span>
  );
}
