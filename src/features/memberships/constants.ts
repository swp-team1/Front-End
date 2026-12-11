import { SubscriptionStatus } from '@/shared/constants/enums';
import type { MemberSubscription } from '@/features/memberships/types';

export const SUBSCRIPTION_STATUS_CONFIG: Record<
  SubscriptionStatus,
  { label: string; badgeClass: string; description: string }
> = {
  [SubscriptionStatus.PENDING_PAYMENT]: {
    label: 'Chờ thanh toán',
    badgeClass: 'bg-warn-soft text-warn ring-warn/40',
    description: 'Cần hoàn tất thanh toán để kích hoạt gói tập.',
  },
  [SubscriptionStatus.SCHEDULED]: {
    label: 'Đã lên lịch',
    badgeClass: 'bg-info-soft text-info ring-info/40',
    description: 'Đã thanh toán, tự động kích hoạt ngay khi gói hiện tại kết thúc.',
  },
  [SubscriptionStatus.ACTIVE]: {
    label: 'Đang hoạt động',
    badgeClass: 'bg-ok-soft text-ok ring-ok/40',
    description: 'Gói tập đang có hiệu lực sử dụng.',
  },
  [SubscriptionStatus.EXPIRED]: {
    label: 'Đã hết hạn',
    badgeClass: 'bg-raised text-muted ring-line',
    description: 'Gói tập đã hết thời hạn, có thể gia hạn mới.',
  },
  [SubscriptionStatus.CANCELLED]: {
    label: 'Đã hủy',
    badgeClass: 'bg-danger-soft text-danger ring-danger/40',
    description: 'Gói đăng ký đã bị hủy.',
  },
};

// Khớp MemberSubscriptionService.renewLockedSubscription() trên BE
const RENEWABLE_STATUSES = new Set<SubscriptionStatus>([
  SubscriptionStatus.ACTIVE,
  SubscriptionStatus.SCHEDULED,
  SubscriptionStatus.EXPIRED,
]);

export function canRenewSubscription(subscription: Pick<MemberSubscription, 'status'>): boolean {
  return RENEWABLE_STATUSES.has(subscription.status);
}

/**
 * Tìm gói đang ở trạng thái PENDING_PAYMENT.
 * Theo contract BE & Payment: nếu đã tồn tại gói PENDING_PAYMENT thì dùng lại ID đó
 * thay vì gọi POST tạo mới (BE sẽ trả 409 Conflict).
 */
export function findPendingPaymentSubscription(
  subscriptions: readonly MemberSubscription[],
): MemberSubscription | undefined {
  return subscriptions.find((sub) => sub.status === SubscriptionStatus.PENDING_PAYMENT);
}

export function formatSessionLimit(sessionLimit: number | null): string {
  return sessionLimit === null ? 'Không giới hạn buổi' : `${sessionLimit} buổi tập`;
}
