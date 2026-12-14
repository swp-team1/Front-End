import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import type { UserRole } from '@/shared/constants/enums';
import { cn } from '@/shared/utils/cn';
import { formatDateTimeVN } from '@/shared/utils/format';
import { serverMessage } from '@/shared/utils/serverMessage';
import { Button } from '@/shared/components/Button';
import { Notice } from '@/shared/components/Notice';
import { PageHeader } from '@/shared/components/PageHeader';
import { EmptyState, ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import { Tabs } from '@/shared/components/Tabs';
import { useAuthStore } from '@/features/auth/store/authStore';
import {
  useMarkAllRead,
  useMarkRead,
  useNotifications,
  useUnreadCount,
} from '@/features/notifications/hooks/useNotifications';
import { notificationView, translateNotification } from '@/features/notifications/notificationView';
import type { NotificationItem } from '@/features/notifications/types';

type Filter = 'all' | 'unread';

function NotificationRow({
  item,
  role,
  busy,
  onRead,
}: {
  item: NotificationItem;
  role: UserRole;
  busy: boolean;
  onRead: () => Promise<boolean>;
}) {
  const navigate = useNavigate();
  const { icon: Icon, to, linkLabel } = notificationView(item.type, role);
  const text = translateNotification(item.title, item.message);

  const followLink = async (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      item.read ||
      !to ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    if (!busy && (await onRead())) navigate(to);
  };

  return (
    <li className="grid grid-cols-[24px_minmax(0,1fr)] gap-x-3 border-t border-line py-4 first:border-0 sm:grid-cols-[24px_minmax(0,1fr)_auto]">
      <Icon
        className={cn('mt-0.5 h-5 w-5', item.read ? 'text-muted' : 'text-brand-ink')}
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <div className="min-w-0">
        <p className={cn('break-words', item.read ? 'font-semibold' : 'font-bold')}>
          {text.title}
          {!item.read && <span className="ml-2 text-sm text-brand-ink">Mới</span>}
        </p>
        <p className="break-words text-muted">{text.message}</p>
        <time dateTime={item.createdAt} className="text-sm text-muted tabular-nums">
          {formatDateTimeVN(item.createdAt)}
        </time>
      </div>
      <div className="col-start-2 mt-2 flex flex-wrap items-start gap-x-4 gap-y-1 sm:col-start-3 sm:mt-0 sm:justify-end">
        {to && (
          <Link
            to={to}
            onClick={followLink}
            aria-disabled={!item.read && busy ? true : undefined}
            className="text-link inline-flex min-h-9 items-center"
          >
            {linkLabel}
          </Link>
        )}
        {!item.read && (
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => void onRead()}>
            Đánh dấu đã đọc
          </Button>
        )}
      </div>
    </li>
  );
}

export function NotificationsPage() {
  const user = useAuthStore((s) => s.user);
  return user ? <NotificationsInbox key={user.id} userId={user.id} role={user.role} /> : null;
}

function NotificationsInbox({ userId, role }: { userId: number; role: UserRole }) {
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  const [filter, setFilter] = useState<Filter>('all');
  const query = useNotifications(userId, filter === 'unread');
  const unread = useUnreadCount(userId);
  const markRead = useMarkRead(userId);
  const markAll = useMarkAllRead(userId);

  const read = async (id: number) => {
    const { sessionId } = useAuthStore.getState();
    markAll.reset();
    try {
      await markRead.mutateAsync(id);
      return active.current && useAuthStore.getState().sessionId === sessionId;
    } catch {
      return false;
    }
  };

  const failure = markRead.error ?? markAll.error;
  const busy = markRead.isPending || markAll.isPending;
  const hasUnread = Boolean(unread.data) || (query.data?.some((item) => !item.read) ?? false);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Thông báo"
        actions={
          <Button
            variant="secondary"
            className="ml-auto"
            disabled={!hasUnread || busy}
            onClick={() => {
              markRead.reset();
              markAll.mutate();
            }}
          >
            {markAll.isPending ? 'Đang cập nhật…' : 'Đọc tất cả'}
          </Button>
        }
      />
      <Tabs
        ariaLabel="Lọc thông báo"
        idPrefix="notifications"
        items={[
          { id: 'all', label: 'Tất cả' },
          { id: 'unread', label: 'Chưa đọc', count: unread.data },
        ]}
        value={filter}
        onChange={setFilter}
      />
      {failure && <Notice tone="danger">{serverMessage(failure)}</Notice>}
      <section
        role="tabpanel"
        id={`notifications-panel-${filter}`}
        aria-labelledby={`notifications-tab-${filter}`}
        className="rounded-lg border border-line bg-surface px-5 py-1"
      >
        {query.isPending && (
          <div className="py-4">
            <LoadingRows rows={4} label="Đang tải thông báo…" />
          </div>
        )}
        {query.isError && (
          <div className="py-4">
            <ErrorState
              message={serverMessage(query.error, {}, 'Không tải được thông báo.')}
              onRetry={() => void query.refetch()}
            />
          </div>
        )}
        {query.data?.length === 0 && (
          <EmptyState
            icon={Bell}
            title={filter === 'unread' ? 'Bạn đã đọc hết thông báo' : 'Chưa có thông báo nào'}
          >
            Thay đổi lịch học, kết quả thanh toán và phản hồi hỗ trợ sẽ hiện ở đây.
          </EmptyState>
        )}
        {query.data && query.data.length > 0 && (
          <ul>
            {query.data.map((item) => (
              <NotificationRow
                key={item.id}
                item={item}
                role={role}
                busy={busy}
                onRead={() => read(item.id)}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
