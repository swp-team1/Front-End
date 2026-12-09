import type { SubscriptionStatus } from '@/shared/constants/enums';
import { cn } from '@/shared/utils/cn';
import { SUBSCRIPTION_STATUS_CONFIG } from '@/features/memberships/constants';

interface SubscriptionStatusBadgeProps {
  status: SubscriptionStatus;
  className?: string;
}

export function SubscriptionStatusBadge({ status, className }: SubscriptionStatusBadgeProps) {
  const config = SUBSCRIPTION_STATUS_CONFIG[status];
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset',
        config.badgeClass,
        className,
      )}
    >
      {config.label}
    </span>
  );
}
