import { cn } from '@/shared/utils/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'danger-solid' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

/** Class nút dùng chung cho <button>, <Link> và <a>. Style nằm ở .btn trong index.css. */
export function buttonClass(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
): string {
  return cn('btn', `btn-${variant}`, size !== 'md' && `btn-${size}`, className);
}
