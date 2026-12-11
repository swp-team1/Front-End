import { NotificationType } from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import { toDateKeyVN } from '@/shared/utils/format';
import { addDaysToDateKey } from '@/shared/utils/week';
import { DEMO_USERS } from '@/mocks/authMock';
import type { NotificationItem } from '@/features/notifications/types';

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
const inDays = (days: number) => addDaysToDateKey(toDateKeyVN(), days);

type Seed = [NotificationType, string, string, number, boolean];

// Giữ nguyên câu tiếng Anh như BE trả để bảng dịch ở FE cũng được chạy trong chế độ Mock.
const SEEDS: Record<number, Seed[]> = {
  [DEMO_USERS.MEMBER.id]: [
    [
      NotificationType.CLASS_RESCHEDULED,
      'Class session rescheduled',
      `Yoga cân bằng has been updated to ${inDays(2)} 18:00-19:00 in Studio 1.`,
      2,
      false,
    ],
    [
      NotificationType.SUPPORT_REQUEST_UPDATED,
      'Support request updated',
      'Your support request "Đổi lịch tập" is now IN_PROGRESS.',
      20,
      false,
    ],
    [
      NotificationType.PAYMENT_CONFIRMED,
      'Payment confirmed',
      'Payment 1040 has been confirmed and your subscription is active.',
      72,
      true,
    ],
  ],
  [DEMO_USERS.MANAGER.id]: [
    [
      NotificationType.PAYMENT_RECONCILIATION_REQUIRED,
      'Late payment requires reconciliation',
      'Payment 1038 for subscription 503 arrived after closure/settlement. Reconcile and refund if needed.',
      3,
      false,
    ],
  ],
};

let nextId = 1;
const store = new Map<number, NotificationItem[]>(
  Object.entries(SEEDS).map(([userId, seeds]) => [
    Number(userId),
    seeds.map(([type, title, message, age, read]) => ({
      id: nextId++,
      type,
      title,
      message,
      read,
      createdAt: hoursAgo(age),
      readAt: read ? hoursAgo(age - 1) : null,
    })),
  ]),
);

const success = <T>(data: T): ApiResponse<T> => ({ code: 200, message: 'Success', data });
const wait = () => new Promise((resolve) => setTimeout(resolve, 100));
const forUser = (userId: number) => store.get(userId) ?? [];

export async function mockListNotifications(userId: number, unreadOnly: boolean) {
  await wait();
  return success(forUser(userId).filter((item) => !unreadOnly || !item.read));
}

export async function mockUnreadCount(userId: number) {
  await wait();
  return success({ unreadCount: forUser(userId).filter((item) => !item.read).length });
}

const asRead = (item: NotificationItem): NotificationItem =>
  item.read ? item : { ...item, read: true, readAt: new Date().toISOString() };

export async function mockMarkRead(userId: number, id: number) {
  await wait();
  const items = forUser(userId).map((item) => (item.id === id ? asRead(item) : item));
  const updated = items.find((item) => item.id === id);
  if (!updated) throw new ApiClientError(404, 'Notification not found');
  store.set(userId, items);
  return success(updated);
}

export async function mockMarkAllRead(userId: number) {
  await wait();
  const updated = forUser(userId).filter((item) => !item.read).length;
  store.set(userId, forUser(userId).map(asRead));
  return success({ updated });
}
