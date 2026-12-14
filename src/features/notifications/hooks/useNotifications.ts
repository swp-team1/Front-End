import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationsApi } from '@/features/notifications/api/notificationsApi';
import type { NotificationItem } from '@/features/notifications/types';

const notificationKey = (userId?: number) => ['notifications', userId] as const;
/** BE chưa có kênh đẩy (WebSocket/SSE) nên số chưa đọc được hỏi lại mỗi phút. */
const POLL_MS = 60 * 1000;

export function useNotifications(userId: number | undefined, unreadOnly: boolean) {
  return useQuery({
    queryKey: [...notificationKey(userId), 'list', unreadOnly],
    queryFn:
      userId === undefined
        ? skipToken
        : ({ signal }) => notificationsApi.list(userId, unreadOnly, signal),
    staleTime: 0,
  });
}

export function useUnreadCount(userId: number | undefined) {
  return useQuery({
    queryKey: [...notificationKey(userId), 'unread-count'],
    queryFn:
      userId === undefined
        ? skipToken
        : ({ signal }) => notificationsApi.unreadCount(userId, signal),
    staleTime: 0,
    refetchInterval: POLL_MS,
    refetchOnWindowFocus: true,
  });
}

export function useMarkRead(userId: number) {
  const queryClient = useQueryClient();
  const queryKey = notificationKey(userId);
  return useMutation({
    mutationFn: (id: number) => notificationsApi.markRead(userId, id),
    onSuccess: async (updated) => {
      await queryClient.cancelQueries({ queryKey: [...queryKey, 'list'] });
      queryClient.setQueriesData<NotificationItem[]>(
        { queryKey: [...queryKey, 'list', false] },
        (items) => items?.map((item) => (item.id === updated.id ? updated : item)),
      );
      queryClient.setQueriesData<NotificationItem[]>(
        { queryKey: [...queryKey, 'list', true] },
        (items) => items?.filter((item) => item.id !== updated.id),
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
}

export function useMarkAllRead(userId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => notificationsApi.markAllRead(userId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationKey(userId) }),
  });
}
