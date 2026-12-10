import { useRef, type KeyboardEvent } from 'react';
import { AlertCircle, Check } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

export type ProgressStepStatus = 'completed' | 'current' | 'upcoming' | 'error';

export interface ProgressStepItem {
  /** Định danh duy nhất của bước trong luồng nghiệp vụ. */
  id: string;
  /** Nhãn ngắn mô tả bước (sentence case, không dấu chấm cuối). */
  label: string;
  /** Mô tả ngắn trạng thái hoặc ngữ cảnh của bước. */
  description?: string;
  /**
   * Trạng thái nghiệp vụ thật của bước — bắt buộc suy ra từ dữ liệu/BE thực tế,
   * component không tự động đánh dấu hoàn thành theo chỉ số.
   */
  status: ProgressStepStatus;
  /** Thông báo lỗi cụ thể khi `status === 'error'`. */
  errorText?: string;
  /** Khóa tương tác cho bước này ngay cả khi stepper có `onStepSelect`. */
  disabled?: boolean;
  /** Ghi đè khả năng bấm chọn cho từng bước khi `onStepSelect` được truyền. */
  interactive?: boolean;
}

export interface ProgressStepperProps {
  steps: readonly ProgressStepItem[];
  /** Nhãn điều hướng cho trình đọc màn hình. */
  ariaLabel?: string;
  /**
   * - `responsive` (mặc định): xếp dọc trên màn nhỏ (< 768px) và ngang trên desktop/tablet.
   * - `horizontal`: luôn xếp ngang.
   * - `vertical`: luôn xếp dọc (phù hợp panel phụ hoặc drawer).
   */
  orientation?: 'responsive' | 'horizontal' | 'vertical';
  size?: 'sm' | 'md';
  /** Chủ đề bề mặt (`light` mặc định để tương thích toàn bộ module hiện có). */
  tone?: 'light' | 'dark';
  /** Khi truyền handler, các bước không bị khóa trở thành nút có hỗ trợ phím mũi tên, Home/End, Enter/Space. */
  onStepSelect?: (stepId: string, index: number) => void;
  className?: string;
}

const STATUS_SR_LABELS: Record<ProgressStepStatus, string> = {
  completed: 'Đã hoàn thành',
  current: 'Đang thực hiện',
  upcoming: 'Sắp tới',
  error: 'Gặp lỗi',
};

const INDICATOR_STYLES_LIGHT: Record<ProgressStepStatus, string> = {
  completed: 'bg-emerald-700 text-white ring-1 ring-emerald-700',
  current: 'bg-emerald-50 text-emerald-900 ring-2 ring-emerald-700',
  upcoming: 'bg-white text-slate-500 ring-1 ring-slate-300',
  error: 'bg-rose-50 text-rose-700 ring-2 ring-rose-600',
};

const INDICATOR_STYLES_DARK: Record<ProgressStepStatus, string> = {
  completed: 'bg-emerald-600 text-white ring-1 ring-emerald-500',
  current: 'bg-emerald-950 text-emerald-200 ring-2 ring-emerald-400',
  upcoming: 'bg-slate-900 text-slate-400 ring-1 ring-slate-700',
  error: 'bg-rose-950 text-rose-200 ring-2 ring-rose-500',
};

const LABEL_STYLES_LIGHT: Record<ProgressStepStatus, string> = {
  completed: 'font-medium text-slate-900',
  current: 'font-semibold text-slate-950',
  upcoming: 'font-normal text-slate-600',
  error: 'font-semibold text-rose-800',
};

const LABEL_STYLES_DARK: Record<ProgressStepStatus, string> = {
  completed: 'font-medium text-slate-100',
  current: 'font-semibold text-white',
  upcoming: 'font-normal text-slate-400',
  error: 'font-semibold text-rose-300',
};

function getConnectorTone(status: ProgressStepStatus, isDark: boolean): string {
  if (status === 'completed') return isDark ? 'bg-emerald-500' : 'bg-emerald-600';
  if (status === 'error') return isDark ? 'bg-rose-500/60' : 'bg-rose-300';
  return isDark ? 'bg-slate-700/80' : 'bg-slate-200';
}

export function ProgressStepper({
  steps,
  ariaLabel = 'Tiến trình thực hiện',
  orientation = 'responsive',
  size = 'md',
  tone = 'light',
  onStepSelect,
  className,
}: ProgressStepperProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const isDark = tone === 'dark';
  const indicatorStyles = isDark ? INDICATOR_STYLES_DARK : INDICATOR_STYLES_LIGHT;
  const labelStyles = isDark ? LABEL_STYLES_DARK : LABEL_STYLES_LIGHT;

  if (steps.length === 0) return null;

  const isHorizontalOnly = orientation === 'horizontal';
  const isVerticalOnly = orientation === 'vertical';
  const isResponsive = orientation === 'responsive';

  const circleSize = size === 'sm' ? 'h-7 w-7 text-xs' : 'h-8 w-8 text-sm';
  const iconSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  const verticalRailLeft = size === 'sm' ? 'left-[13px]' : 'left-[15px]';
  const verticalRailTop = size === 'sm' ? 'top-8' : 'top-9';

  const focusEnabledButton = (targetIndex: number) => {
    const btn = buttonRefs.current[targetIndex];
    if (btn && !btn.disabled) {
      btn.focus();
    }
  };

  const getEnabledIndices = () =>
    steps
      .map((step, idx) => ({
        idx,
        enabled: Boolean(onStepSelect) && step.interactive !== false && !step.disabled,
      }))
      .filter((entry) => entry.enabled)
      .map((entry) => entry.idx);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    const enabledIndices = getEnabledIndices();
    if (enabledIndices.length <= 1) return;

    const currentPos = enabledIndices.indexOf(currentIndex);
    if (currentPos === -1) return;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      const nextPos = (currentPos + 1) % enabledIndices.length;
      focusEnabledButton(enabledIndices[nextPos]);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      const prevPos = (currentPos - 1 + enabledIndices.length) % enabledIndices.length;
      focusEnabledButton(enabledIndices[prevPos]);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusEnabledButton(enabledIndices[0]);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusEnabledButton(enabledIndices[enabledIndices.length - 1]);
    }
  };

  return (
    <nav aria-label={ariaLabel} className={cn('w-full', className)}>
      <ol
        className={cn(
          'flex',
          isVerticalOnly && 'flex-col',
          isHorizontalOnly && 'flex-row items-start',
          isResponsive && 'flex-col md:flex-row md:items-start',
        )}
      >
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          const isButton = Boolean(onStepSelect) && step.interactive !== false;
          const isCurrent = step.status === 'current';
          const errorId =
            step.status === 'error' && step.errorText ? `stepper-err-${step.id}` : undefined;
          const connectorTone = getConnectorTone(step.status, isDark);

          const indicator = (
            <span
              aria-hidden="true"
              className={cn(
                'relative z-10 inline-flex shrink-0 items-center justify-center rounded-full font-medium tabular-nums transition-colors',
                circleSize,
                indicatorStyles[step.status],
              )}
            >
              {step.status === 'completed' ? (
                <Check className={iconSize} strokeWidth={2} />
              ) : step.status === 'error' ? (
                <AlertCircle className={iconSize} strokeWidth={1.75} />
              ) : (
                <span>{index + 1}</span>
              )}
            </span>
          );

          const textBlock = (
            <span className="min-w-0 flex-1 text-left">
              <span
                className={cn(
                  'block leading-snug',
                  size === 'sm' ? 'text-xs' : 'text-sm',
                  labelStyles[step.status],
                )}
              >
                {step.label}
                <span className="sr-only"> — {STATUS_SR_LABELS[step.status]}</span>
              </span>
              {step.description && (
                <span
                  className={cn(
                    'mt-0.5 block text-xs leading-relaxed',
                    isDark ? 'text-slate-300' : 'text-slate-600',
                  )}
                >
                  {step.description}
                </span>
              )}
              {step.status === 'error' && step.errorText && (
                <span
                  id={errorId}
                  className={cn(
                    'mt-1 block text-xs font-medium leading-snug',
                    isDark ? 'text-rose-300' : 'text-rose-700',
                  )}
                >
                  {step.errorText}
                </span>
              )}
            </span>
          );

          return (
            <li
              key={step.id}
              data-step-status={step.status}
              aria-current={!isButton && isCurrent ? 'step' : undefined}
              className={cn(
                'relative flex',
                isVerticalOnly && !isLast && 'pb-6',
                isHorizontalOnly && 'min-w-0 flex-1 flex-col',
                isResponsive && cn(!isLast && 'pb-5 md:pb-0', 'md:min-w-0 md:flex-1 md:flex-col'),
              )}
            >
              {/* Vertical connector rail (mobile in responsive mode, or always in vertical mode) */}
              {!isLast && (isVerticalOnly || isResponsive) && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'pointer-events-none absolute bottom-1 w-0.5 transition-colors',
                    verticalRailLeft,
                    verticalRailTop,
                    connectorTone,
                    isResponsive && 'md:hidden',
                  )}
                />
              )}

              {/* Horizontal connector rail (desktop in responsive mode, or always in horizontal mode) */}
              {!isLast && (isHorizontalOnly || isResponsive) && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'pointer-events-none absolute right-2 h-0.5 transition-colors',
                    size === 'sm' ? 'top-3.5 left-9' : 'top-4 left-10',
                    connectorTone,
                    isResponsive && 'hidden md:block',
                  )}
                />
              )}

              {isButton ? (
                <button
                  ref={(el) => {
                    buttonRefs.current[index] = el;
                  }}
                  type="button"
                  disabled={step.disabled}
                  aria-current={isCurrent ? 'step' : undefined}
                  aria-describedby={errorId}
                  onClick={() => onStepSelect?.(step.id, index)}
                  onKeyDown={(e) => handleKeyDown(e, index)}
                  className={cn(
                    'group flex w-full items-start gap-3 rounded-lg p-1 -m-1 text-left transition-colors',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700',
                    !step.disabled &&
                      (isDark
                        ? 'cursor-pointer hover:bg-white/6'
                        : 'cursor-pointer hover:bg-slate-100/80'),
                    step.disabled && 'cursor-not-allowed opacity-60',
                    isHorizontalOnly && 'flex-col gap-2.5 pr-4',
                    isResponsive && 'md:flex-col md:gap-2.5 md:pr-4',
                  )}
                >
                  {indicator}
                  {textBlock}
                </button>
              ) : (
                <div
                  className={cn(
                    'flex w-full items-start gap-3',
                    isHorizontalOnly && 'flex-col gap-2.5 pr-4',
                    isResponsive && 'md:flex-col md:gap-2.5 md:pr-4',
                  )}
                >
                  {indicator}
                  {textBlock}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
