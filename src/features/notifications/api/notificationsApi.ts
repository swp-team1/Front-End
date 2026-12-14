import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import type { ApiResponse } from '@/shared/types/api';
import type { NotificationItem } from '@/features/notifications/types';

/** BE lấy người nhận từ token. userId chỉ dùng để chọn dữ liệu ở chế độ Mock. */
export const notificationsApi = {
  /** GET /api/v1/notifications/me?unreadOnly= (mới nhất trước) */
  async list(
    userId: number,
    unreadOnly: boolean,
    signal?: AbortSignal,
  ): Promise<NotificationItem[]> {
    if (USE_MOCK_API) {
      const { mockListNotifications } = await import('@/mocks/notificationsMock');
      return unwrapApiResponse(await mockListNotifications(userId, unreadOnly));
    }
    const { data } = await httpClient.get<ApiResponse<NotificationItem[]>>(
      '/api/v1/notifications/me',
      { params: { unreadOnly }, signal },
    );
    return unwrapApiResponse(data);
  },

  /** GET /api/v1/notifications/me/unread-count */
  async unreadCount(userId: number, signal?: AbortSignal): Promise<number> {
    if (USE_MOCK_API) {
      const { mockUnreadCount } = await import('@/mocks/notificationsMock');
      return unwrapApiResponse(await mockUnreadCount(userId)).unreadCount;
    }
    const { data } = await httpClient.get<ApiResponse<{ unreadCount: number }>>(
      '/api/v1/notifications/me/unread-count',
      { signal },
    );
    return unwrapApiResponse(data).unreadCount;
  },

  /** PATCH /api/v1/notifications/{id}/read */
  async markRead(userId: number, id: number): Promise<NotificationItem> {
    if (USE_MOCK_API) {
      const { mockMarkRead } = await import('@/mocks/notificationsMock');
      return unwrapApiResponse(await mockMarkRead(userId, id));
    }
    const { data } = await httpClient.patch<ApiResponse<NotificationItem>>(
      `/api/v1/notifications/${id}/read`,
    );
    return unwrapApiResponse(data);
  },

  /** PATCH /api/v1/notifications/me/read-all → số thông báo vừa đổi */
  async markAllRead(userId: number): Promise<number> {
    if (USE_MOCK_API) {
      const { mockMarkAllRead } = await import('@/mocks/notificationsMock');
      return unwrapApiResponse(await mockMarkAllRead(userId)).updated;
    }
    const { data } = await httpClient.patch<ApiResponse<{ updated: number }>>(
      '/api/v1/notifications/me/read-all',
    );
    return unwrapApiResponse(data).updated;
  },
};
