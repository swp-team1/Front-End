import { SubscriptionStatus } from '@/shared/constants/enums';
import type { MemberSubscription } from '@/features/memberships/types';

export const SUBSCRIPTION_STATUS_CONFIG: Record<
  SubscriptionStatus,
  { label: string; badgeClass: string; description: string }
> = {
  [SubscriptionStatus.PENDING_PAYMENT]: {
    label: 'Chờ thanh toán',
    badgeClass: 'bg-amber-50 text-amber-700 ring-amber-200',
    description: 'Cần hoàn tất thanh toán để kích hoạt gói tập.',
  },
  [SubscriptionStatus.SCHEDULED]: {
    label: 'Đã lên lịch',
    badgeClass: 'bg-sky-50 text-sky-700 ring-sky-200',
    description: 'Đã thanh toán, tự động kích hoạt ngay khi gói hiện tại kết thúc.',
  },
  [SubscriptionStatus.ACTIVE]: {
    label: 'Đang hoạt động',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    description: 'Gói tập đang có hiệu lực sử dụng.',
  },
  [SubscriptionStatus.EXPIRED]: {
    label: 'Đã hết hạn',
    badgeClass: 'bg-slate-100 text-slate-600 ring-slate-200',
    description: 'Gói tập đã hết thời hạn, có thể gia hạn mới.',
  },
  [SubscriptionStatus.CANCELLED]: {
    label: 'Đã hủy',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-200',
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
