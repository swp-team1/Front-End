import { pendingForMember, PENDING_CONFLICT } from '@/shared/utils/pendingSubscription';
import { useState, type FormEvent } from 'react';
import { Receipt, Search, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/shared/components/Button';
import { buttonClass } from '@/shared/components/buttonClass';
import { Panel } from '@/shared/components/Panel';
import { EmptyState } from '@/shared/components/StateBlock';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { PaymentStatus, SubscriptionStatus } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { formatCurrencyVND, formatDateTimeVN, formatLocalDate } from '@/shared/utils/format';
import { isPtPackage } from '@/shared/utils/packageType';
import { getMondayOfDateKey } from '@/shared/utils/week';
import { MoreLink } from '@/features/dashboard/components/MoreLink';
import { QueryBlock } from '@/features/dashboard/components/QueryBlock';
import { SessionList } from '@/features/dashboard/components/SessionList';
import {
  useMemberSearch,
  useMemberSubscriptions,
  usePaymentQueue,
  useWeekSessions,
} from '@/features/dashboard/hooks/useDashboard';
import type { DashboardMember, PaymentQueue } from '@/features/dashboard/types';

/** Một dòng kết quả tìm kiếm, kèm gói hiện tại để trả lời khách ngay tại quầy. */
function MemberRow({ member }: { member: DashboardMember }) {
  const subscriptions = useMemberSubscriptions(member.id);
  const active = subscriptions.data?.find(
    (item) => item.status === SubscriptionStatus.ACTIVE && !isPtPackage(item.packageType),
  );
  // Gói PT trả lời câu "còn bao nhiêu buổi PT" riêng, không lẫn với gói lớp nhóm.
  const activePt = subscriptions.data?.filter(
    (item) => item.status === SubscriptionStatus.ACTIVE && isPtPackage(item.packageType),
  );
  const { subscription: pending, conflict } = pendingForMember(subscriptions.data);

  return (
    <li className="grid items-center gap-x-6 gap-y-2 border-t border-line py-3.5 first:border-0 first:pt-1 md:grid-cols-[1fr_1.4fr_auto]">
      <div className="min-w-0">
        <b>{member.fullName}</b>
        <p className="truncate text-sm text-muted">{member.phone ?? member.email}</p>
      </div>
      <div className="text-sm">
        {subscriptions.isPending && <span className="text-muted">Đang xem gói…</span>}
        {subscriptions.isError && <span className="text-danger">Không tải được gói.</span>}
        {active && (
          <p>
            <b>{active.membershipPackageName}</b>, hết hạn {formatLocalDate(active.endDate)}
            {active.remainingSessions !== null && `, còn ${active.remainingSessions} buổi`}
          </p>
        )}
        {subscriptions.data && !active && (
          <p className="text-muted">Không có gói lớp nhóm đang dùng</p>
        )}
        {activePt?.map((item) => (
          <p key={item.id} className="mt-1">
            PT 1-1: <b>{item.membershipPackageName}</b>, còn {item.remainingSessions ?? 0} buổi
          </p>
        ))}
        {conflict && <p role="alert">{PENDING_CONFLICT}</p>}
        {pending && (
          <p className="mt-1 flex flex-wrap items-center gap-2">
            <StatusBadge label="Chờ thanh toán" tone="warning" />
            {pending.membershipPackageName}, {formatCurrencyVND(pending.price)}
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <Link to={ROUTES.MEMBERSHIPS} className={buttonClass('secondary', 'sm')}>
          Gói tập
        </Link>
        <Link to={ROUTES.BOOKINGS} className={buttonClass('secondary', 'sm')}>
          Đặt buổi
        </Link>
      </div>
    </li>
  );
}

function MemberSearch() {
  const [input, setInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const members = useMemberSearch(keyword);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setKeyword(input.trim());
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit}>
        <label htmlFor="member-search" className="mb-2 block font-semibold">
          Tìm thành viên
        </label>
        <div className="flex flex-wrap gap-3">
          <div className="relative min-w-0 flex-1 basis-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="member-search"
              type="search"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Tên, email hoặc số điện thoại"
              className="field field-lg h-full w-full pl-12"
            />
          </div>
          <Button type="submit" size="lg" disabled={input.trim() === ''}>
            Tìm
          </Button>
          <Link to={ROUTES.USERS} className={buttonClass('secondary', 'lg')}>
            <UserPlus className="h-5 w-5" aria-hidden="true" />
            Thành viên mới
          </Link>
        </div>
      </form>

      {keyword !== '' && (
        <Panel title={`Kết quả cho “${keyword}”`}>
          <QueryBlock query={members} rows={2}>
            {(items) =>
              items.length === 0 ? (
                <p className="text-muted">
                  Không tìm thấy thành viên nào. Kiểm tra lại số điện thoại hoặc email.
                </p>
              ) : (
                <ul>
                  {items.map((member) => (
                    <MemberRow key={member.id} member={member} />
                  ))}
                </ul>
              )
            }
          </QueryBlock>
        </Panel>
      )}
    </div>
  );
}

function PendingPaymentsTable({ queue }: { queue: PaymentQueue }) {
  if (queue.items.length === 0) {
    return <EmptyState icon={Receipt} title="Không có giao dịch nào đang chờ" />;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className="text-sm text-muted">
          <tr>
            <th className="pr-4 pb-2 font-medium">Thành viên</th>
            <th className="pr-4 pb-2 font-medium">Tạo lúc</th>
            <th className="pr-4 pb-2 text-right font-medium">Số tiền</th>
            <th className="pb-2 font-medium">Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          {queue.items.map((payment) => (
            <tr key={payment.id} className="border-t border-line whitespace-nowrap">
              <td className="py-3 pr-4">
                <b>{payment.memberName ?? 'Học viên'}</b>
                <span className="block text-xs text-muted">#{payment.id}</span>
              </td>
              <td className="py-3 pr-4 text-sm tabular-nums">
                {formatDateTimeVN(payment.createdAt)}
              </td>
              <td className="py-3 pr-4 text-right font-semibold tabular-nums">
                {formatCurrencyVND(payment.amount)}
              </td>
              <td className="py-3">
                <StatusBadge label="Chờ thanh toán" tone="warning" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {queue.total > queue.items.length && (
        <p className="border-t border-line pt-3 text-sm text-muted">
          Đang hiện {queue.items.length} trên {queue.total} giao dịch.
        </p>
      )}
    </div>
  );
}

export function ReceptionistDashboard({ todayKey }: { todayKey: string }) {
  const pending = usePaymentQueue(PaymentStatus.PENDING);
  const week = useWeekSessions(getMondayOfDateKey(todayKey));

  return (
    <div className="space-y-5">
      <MemberSearch />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel
          title="Giao dịch đang chờ"
          action={<MoreLink to={ROUTES.PAYMENTS}>Tất cả giao dịch</MoreLink>}
        >
          <QueryBlock query={pending}>
            {(queue) => <PendingPaymentsTable queue={queue} />}
          </QueryBlock>
        </Panel>

        <Panel title="Hôm nay" action={<MoreLink to={ROUTES.SCHEDULE}>Lịch tuần</MoreLink>}>
          <QueryBlock query={week}>
            {(sessions) => (
              <SessionList
                sessions={sessions.filter((session) => session.sessionDate === todayKey)}
                emptyText="Hôm nay không có buổi học"
              />
            )}
          </QueryBlock>
        </Panel>
      </div>
    </div>
  );
}
