import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/shared/constants/routes';
import { useUnreadCount } from '@/features/notifications/hooks/useNotifications';

/** Chuông trên header. Không đếm được thì chỉ ẩn số, vẫn bấm vào xem danh sách. */
export function NotificationBell({ userId }: { userId: number }) {
  const { data: unread = 0 } = useUnreadCount(userId);
  return (
    <Link
      to={ROUTES.NOTIFICATIONS}
      aria-label={unread > 0 ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'}
      className="icon-btn relative"
    >
      <Bell className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      {unread > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-1 right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[11px] leading-none font-bold text-on-brand tabular-nums"
        >
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  );
}
