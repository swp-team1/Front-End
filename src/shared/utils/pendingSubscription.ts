import { SubscriptionStatus } from '@/shared/constants/enums';

// BE b4f15d5: một bản đăng ký chờ cho cả gói nhóm và PT của cùng hội viên.
export const PENDING_CONFLICT =
  'Có nhiều gói chờ thanh toán cho cùng hội viên. Vui lòng đối soát trước khi thu tiền.';

export function pendingForMember<T extends { status: string }>(items: readonly T[] = []) {
  const pending = items.filter((item) => item.status === SubscriptionStatus.PENDING_PAYMENT);
  return {
    subscription: pending.length === 1 ? pending[0] : undefined,
    conflict: pending.length > 1,
  };
}
