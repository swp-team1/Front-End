import { useRef, type CSSProperties, type KeyboardEvent } from 'react';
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
   * - `responsive` (mặc định): xếp dọc trên màn nhỏ (< 768px) và các cột bằng nhau trên desktop/tablet.
   * - `horizontal`: luôn xếp ngang theo các cột bằng nhau.
   * - `vertical`: luôn xếp dọc (phù hợp panel phụ hoặc drawer).
   */
  orientation?: 'responsive' | 'horizontal' | 'vertical';
  size?: 'sm' | 'md';
  /** Chủ đề bề mặt (`light` mặc định để tương thích toàn bộ module hiện có; ưu tiên semantic tokens). */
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

function getIndicatorStyle(status: ProgressStepStatus): CSSProperties {
  if (status === 'completed') {
    return {
      backgroundColor: 'var(--stepper-completed-bg)',
      color: 'var(--stepper-completed-fg)',
      borderColor: 'var(--stepper-completed-border)',
    };
  }
  if (status === 'current') {
    return {
      backgroundColor: 'var(--stepper-current-bg)',
      color: 'var(--stepper-current-fg)',
      borderColor: 'var(--stepper-current-border)',
    };
  }
  if (status === 'error') {
    return {
      backgroundColor: 'var(--stepper-error-bg)',
      color: 'var(--stepper-error-fg)',
      borderColor: 'var(--stepper-error-border)',
    };
  }
  return {
    backgroundColor: 'var(--stepper-upcoming-bg)',
    color: 'var(--stepper-upcoming-fg)',
    borderColor: 'var(--stepper-upcoming-border)',
  };
}

function getLabelStyle(status: ProgressStepStatus): CSSProperties {
  if (status === 'current') return { color: 'var(--stepper-label-current)' };
  if (status === 'upcoming') return { color: 'var(--stepper-label-upcoming)' };
  if (status === 'error') return { color: 'var(--stepper-label-error)' };
  return { color: 'var(--stepper-label)' };
}

function getConnectorColor(status: ProgressStepStatus): string {
  if (status === 'completed') return 'var(--stepper-connector-completed)';
  if (status === 'error') return 'var(--stepper-connector-error)';
  return 'var(--stepper-connector)';
}

export function ProgressStepper({
  steps,
  ariaLabel = 'Tiến trình thực hiện',
  orientation = 'responsive',
  size = 'md',
  tone,
  onStepSelect,
  className,
}: ProgressStepperProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  if (steps.length === 0) return null;

  const isHorizontalOnly = orientation === 'horizontal';
  const isVerticalOnly = orientation === 'vertical';
  const isResponsive = orientation === 'responsive';

  // Uniform outer circle diameter across every status via consistent border-2
  const circleSize = size === 'sm' ? 'h-8 w-8 text-xs' : 'h-9 w-9 text-sm';
  const iconSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  const horizontalRailTop = size === 'sm' ? 'top-4' : 'top-[18px]';
  const verticalRailLeft = size === 'sm' ? 'left-[15px]' : 'left-[17px]';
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
    <nav
      aria-label={ariaLabel}
      className={cn('w-full', tone === 'dark' && 'stepper-tone-dark', className)}
    >
      <ol
        className={cn(
          isVerticalOnly && 'flex flex-col',
          isHorizontalOnly && 'grid grid-flow-col auto-cols-fr',
          isResponsive && 'flex flex-col md:grid md:grid-flow-col md:auto-cols-fr',
        )}
      >
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          const isButton = Boolean(onStepSelect) && step.interactive !== false;
          const isCurrent = step.status === 'current';
          const errorId =
            step.status === 'error' && step.errorText ? `stepper-err-${step.id}` : undefined;
          const connectorBg = getConnectorColor(step.status);

          const indicator = (
            <span
              aria-hidden="true"
              className={cn(
                'relative z-10 inline-flex shrink-0 items-center justify-center rounded-full border-2 font-semibold tabular-nums transition-colors duration-200',
                circleSize,
              )}
              style={getIndicatorStyle(step.status)}
            >
              {step.status === 'completed' ? (
                <Check className={iconSize} strokeWidth={2.25} />
              ) : step.status === 'error' ? (
                <AlertCircle className={iconSize} strokeWidth={2} />
              ) : (
                <span>{index + 1}</span>
              )}
            </span>
          );

          const textBlock = (
            <span
              className={cn(
                'min-w-0 flex-1 text-left',
                isHorizontalOnly && 'w-full px-2 text-center',
                isResponsive && 'md:w-full md:px-2 md:text-center',
              )}
            >
              <span
                className={cn(
                  'block leading-snug',
                  size === 'sm' ? 'text-xs' : 'text-sm',
                  step.status === 'current' || step.status === 'error'
                    ? 'font-semibold'
                    : step.status === 'completed'
                      ? 'font-medium'
                      : 'font-medium',
                )}
                style={getLabelStyle(step.status)}
              >
                {step.label}
                <span className="sr-only"> — {STATUS_SR_LABELS[step.status]}</span>
              </span>
              {step.description && (
                <span
                  className={cn(
                    'mt-1 block text-xs leading-relaxed',
                    isHorizontalOnly && 'mx-auto max-w-[22ch]',
                    isResponsive && 'md:mx-auto md:max-w-[22ch]',
                  )}
                  style={{ color: 'var(--stepper-desc)' }}
                >
                  {step.description}
                </span>
              )}
              {step.status === 'error' && step.errorText && (
                <span
                  id={errorId}
                  className={cn(
                    'mt-1 block text-xs font-medium leading-snug',
                    isHorizontalOnly && 'mx-auto max-w-[24ch]',
                    isResponsive && 'md:mx-auto md:max-w-[24ch]',
                  )}
                  style={{ color: 'var(--stepper-label-error)' }}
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
                isHorizontalOnly && 'min-w-0 flex-col items-center',
                isResponsive &&
                  cn(!isLast && 'pb-5 md:pb-0', 'md:min-w-0 md:flex-col md:items-center'),
              )}
            >
              {/* Vertical connector rail (mobile in responsive mode, or always in vertical mode) */}
              {!isLast && (isVerticalOnly || isResponsive) && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'pointer-events-none absolute bottom-0 z-0 w-[2px] transition-colors duration-200',
                    verticalRailLeft,
                    verticalRailTop,
                    isResponsive && 'md:hidden',
                  )}
                  style={{ backgroundColor: connectorBg }}
                />
              )}

              {/* Exact center-to-center horizontal connector rail (desktop / horizontal mode) */}
              {!isLast && (isHorizontalOnly || isResponsive) && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'pointer-events-none absolute left-1/2 z-0 h-[2px] w-full -translate-y-1/2 transition-colors duration-200',
                    horizontalRailTop,
                    isResponsive && 'hidden md:block',
                  )}
                  style={{ backgroundColor: connectorBg }}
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
                    'group relative z-10 flex w-full items-start gap-3 rounded-xl px-1.5 py-1 text-left transition-colors',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600',
                    !step.disabled && 'cursor-pointer hover:bg-[var(--stepper-hover-bg)]',
                    step.disabled && 'cursor-not-allowed opacity-60',
                    isHorizontalOnly && 'flex-col items-center gap-3 px-2 py-0 text-center',
                    isResponsive &&
                      'md:flex-col md:items-center md:gap-3 md:px-2 md:py-0 md:text-center',
                  )}
                >
                  {indicator}
                  {textBlock}
                </button>
              ) : (
                <div
                  className={cn(
                    'relative z-10 flex w-full items-start gap-3',
                    isHorizontalOnly && 'flex-col items-center gap-3 px-2 text-center',
                    isResponsive && 'md:flex-col md:items-center md:gap-3 md:px-2 md:text-center',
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
