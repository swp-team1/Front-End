import type { NotificationType } from '@/shared/constants/enums';

/** GET /api/v1/notifications/me → NotificationResponse. BE không trả id của đối tượng liên quan. */
export interface NotificationItem {
  id: number;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  readAt: string | null;
}
