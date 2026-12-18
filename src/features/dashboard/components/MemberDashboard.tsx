import { pendingForMember, PENDING_CONFLICT } from '@/shared/utils/pendingSubscription';
import { CalendarPlus, CreditCard, Dumbbell, Lock } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { buttonClass } from '@/shared/components/buttonClass';
import { Panel } from '@/shared/components/Panel';
import { EmptyState, ErrorState } from '@/shared/components/StateBlock';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { BookingStatus, PaymentStatus, SubscriptionStatus } from '@/shared/constants/enums';
import { PHOTOS } from '@/shared/constants/photos';
import { paymentSubscriptionCheckoutPath, ROUTES } from '@/shared/constants/routes';
import { cn } from '@/shared/utils/cn';
import { isPtPackage } from '@/shared/utils/packageType';
import {
  formatCurrencyVND,
  formatDateTimeVN,
  formatLocalDate,
  formatLocalTime,
} from '@/shared/utils/format';
import {
  getMondayOfDateKey,
  getWeekDateKeys,
  vietnamTime,
  weekdayLabel,
} from '@/shared/utils/week';
import { MoreLink } from '@/features/dashboard/components/MoreLink';
import { QueryBlock } from '@/features/dashboard/components/QueryBlock';
import {
  useMyBookings,
  useMyPayments,
  useMySubscriptions,
  useSession,
} from '@/features/dashboard/hooks/useDashboard';
import type { DashboardBooking, DashboardSubscription } from '@/features/dashboard/types';

const HOUR_MS = 60 * 60 * 1000;
/** BR07: chỉ hủy được khi còn ít nhất 12 giờ trước giờ học. */
const CANCEL_LIMIT_MS = 12 * HOUR_MS;

/** Thanh nhắc gói đang chờ thanh toán. Giao dịch cần đối soát thì không cho trả lại lần nữa. */
function PendingPaymentBar({
  subscription,
  isReconciling,
}: {
  subscription: DashboardSubscription;
  isReconciling: boolean;
}) {
  const location = useLocation();
  return (
    <section className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg bg-warn-soft px-5 py-4 text-warn">
      <CreditCard className="h-6 w-6 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <div className="min-w-0 flex-1 basis-60">
        <b>{subscription.membershipPackageName} đang chờ thanh toán</b>
        <p className="text-sm">
          {isReconciling
            ? 'Đang đối soát khoản chuyển khoản. Đừng thanh toán lại.'
            : `${formatCurrencyVND(subscription.price)}, dùng từ ${formatLocalDate(subscription.startDate)} đến ${formatLocalDate(subscription.endDate)}`}
        </p>
      </div>
      {isReconciling ? (
        <Link to={ROUTES.PAYMENTS} className={buttonClass('secondary')}>
          Xem trạng thái
        </Link>
      ) : (
        <Link
          to={paymentSubscriptionCheckoutPath(subscription.id)}
          state={{ background: location }}
          className={buttonClass('primary')}
        >
          Tiếp tục thanh toán
        </Link>
      )}
    </section>
  );
}

function PassCard({
  subscription,
  todayKey,
}: {
  subscription: DashboardSubscription;
  todayKey: string;
}) {
  const daysLeft = Math.round(
    (vietnamTime(subscription.endDate, '00:00:00') - vietnamTime(todayKey, '00:00:00')) /
      (24 * HOUR_MS),
  );
  return (
    <section className="relative flex min-h-[340px] items-end overflow-hidden rounded-lg bg-shell text-shell-content">
      <img
        src={PHOTOS.curl}
        alt=""
        className="absolute inset-0 h-full w-full [mask-image:linear-gradient(90deg,rgb(0_0_0/0.12),#000_75%)] object-cover object-[50%_25%]"
      />
      <div className="relative p-6">
        <StatusBadge label="Đang dùng" tone="success" />
        <h2 className="mt-3 text-xl font-bold">{subscription.membershipPackageName}</h2>
        {subscription.remainingSessions === null ? (
          <p className="my-2 font-display text-6xl leading-none font-extrabold">
            Không giới hạn buổi
          </p>
        ) : (
          <p className="text-xl font-semibold">
            <b className="mr-1 font-display text-[112px] leading-none font-black tabular-nums">
              {subscription.remainingSessions}
            </b>{' '}
            buổi còn lại
          </p>
        )}
        <p>
          Hết hạn {formatLocalDate(subscription.endDate)},{' '}
          {daysLeft > 0 ? `còn ${daysLeft} ngày` : 'hôm nay là ngày cuối'}
        </p>
      </div>
    </section>
  );
}

function NextSession({ booking, todayKey }: { booking: DashboardBooking; todayKey: string }) {
  const session = useSession(booking.classSessionId);
  const cancelUntil = vietnamTime(booking.sessionDate, booking.startTime) - CANCEL_LIMIT_MS;
  const canCancel = Date.now() <= cancelUntil;

  return (
    <Panel title="Buổi tiếp theo">
      <p className="text-lg">
        {booking.sessionDate === todayKey
          ? 'Hôm nay'
          : `${weekdayLabel(booking.sessionDate)}, ${formatLocalDate(booking.sessionDate).slice(0, 5)}`}
        <b className="block font-display text-7xl leading-none font-black tabular-nums">
          {formatLocalTime(booking.startTime)}
        </b>
      </p>
      <h3 className="mt-3 text-xl font-bold">{booking.className}</h3>
      {session.data && (
        <p className="text-muted">
          {session.data.substituteCoachName ?? session.data.coachName}, {session.data.roomName}
        </p>
      )}
      <p className="mt-3 mb-4 flex items-center gap-1.5 text-sm text-muted">
        {!canCancel && <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />}
        {canCancel
          ? `Hủy được đến ${formatDateTimeVN(new Date(cancelUntil).toISOString())}`
          : 'Không hủy được nữa vì còn dưới 12 giờ'}
      </p>
      <Link to={ROUTES.BOOKINGS} className={buttonClass('secondary')}>
        Xem buổi đã đặt
      </Link>
    </Panel>
  );
}

function MyWeek({ bookings, todayKey }: { bookings: DashboardBooking[]; todayKey: string }) {
  return (
    <ul className="grid gap-1.5 sm:grid-cols-7">
      {getWeekDateKeys(getMondayOfDateKey(todayKey)).map((dateKey) => {
        const items = bookings
          .filter((booking) => booking.sessionDate === dateKey)
          .sort((a, b) => a.startTime.localeCompare(b.startTime));
        return (
          <li
            key={dateKey}
            className={cn(
              'min-w-0 rounded-md border p-2.5 max-sm:flex max-sm:items-baseline max-sm:gap-4 sm:min-h-28',
              dateKey === todayKey ? 'border-content ring-1 ring-content' : 'border-line',
              items.length > 0 && 'bg-brand text-on-brand',
            )}
          >
            <p className="shrink-0 text-sm max-sm:w-24">
              <b>{weekdayLabel(dateKey)}</b>{' '}
              <span className={cn(items.length === 0 && 'text-muted')}>{dateKey.slice(8)}</span>
            </p>
            {items.length === 0 ? (
              <p className="text-xs text-muted sm:mt-3">Trống</p>
            ) : (
              <div className="grid gap-2 sm:mt-3">
                {items.map((item) => (
                  <p key={item.id} className="text-xs leading-tight">
                    <b className="block text-sm tabular-nums">{formatLocalTime(item.startTime)}</b>
                    {item.className}
                  </p>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Gói PT 1-1 đang dùng hoặc sắp bắt đầu, dẫn sang trang PT để đặt lịch với huấn luyện viên. */
function PtPackages({ subscriptions }: { subscriptions: DashboardSubscription[] }) {
  const pt = subscriptions.filter(
    (item) =>
      isPtPackage(item.packageType) &&
      (item.status === SubscriptionStatus.ACTIVE || item.status === SubscriptionStatus.SCHEDULED),
  );
  if (pt.length === 0) return null;
  return (
    <Panel title="PT 1-1" action={<MoreLink to={ROUTES.PT}>Đặt lịch PT</MoreLink>}>
      <ul>
        {pt.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line py-2.5 first:border-0"
          >
            <Dumbbell className="h-4 w-4 text-muted" aria-hidden="true" />
            <b className="min-w-0 break-words">{item.membershipPackageName}</b>
            <span className="text-muted tabular-nums">
              {item.status === SubscriptionStatus.SCHEDULED
                ? `bắt đầu ${formatLocalDate(item.startDate)}`
                : `còn ${item.remainingSessions ?? 0} buổi, đến ${formatLocalDate(item.endDate)}`}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function MemberDashboard({ memberId, todayKey }: { memberId: number; todayKey: string }) {
  const subscriptions = useMySubscriptions(memberId);
  const payments = useMyPayments(memberId);
  const bookings = useMyBookings(memberId);

  const { subscription: pending, conflict } = pendingForMember(subscriptions.data);
  const confirmed = (bookings.data ?? []).filter((b) => b.status === BookingStatus.CONFIRMED);
  const next = confirmed
    .filter((booking) => vietnamTime(booking.sessionDate, booking.startTime) > Date.now())
    .sort((a, b) => (a.sessionDate + a.startTime).localeCompare(b.sessionDate + b.startTime))[0];

  return (
    <div className="space-y-5">
      {/* Chờ biết chắc giao dịch có đang đối soát không rồi mới hiện nút thanh toán. */}
      {conflict && <p role="alert">{PENDING_CONFLICT}</p>}
      {pending && payments.isError && (
        <ErrorState
          message="Chưa kiểm tra được trạng thái thanh toán."
          onRetry={() => void payments.refetch()}
        />
      )}
      {subscriptions.isSuccess &&
        !subscriptions.isFetching &&
        payments.isSuccess &&
        !payments.isFetching &&
        pending && (
          <PendingPaymentBar
            key={pending.id}
            subscription={pending}
            isReconciling={payments.data.some(
              (payment) =>
                payment.subscriptionId === pending.id &&
                payment.status === PaymentStatus.RECONCILIATION_REQUIRED,
            )}
          />
        )}

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <QueryBlock query={subscriptions} rows={5}>
          {(items) => {
            // Thẻ lớn là gói lớp nhóm. Gói PT có số buổi riêng nên hiện ở khung PT bên dưới.
            const active = items.find(
              (item) => item.status === SubscriptionStatus.ACTIVE && !isPtPackage(item.packageType),
            );
            return active ? (
              <PassCard subscription={active} todayKey={todayKey} />
            ) : (
              <EmptyState
                icon={CreditCard}
                title="Bạn chưa có gói nào đang dùng"
                className="content-center rounded-lg border border-line bg-surface py-14"
              >
                <p className="mb-4">Chọn một gói để bắt đầu đặt buổi tập.</p>
                <Link to={ROUTES.MEMBERSHIPS} className={buttonClass('primary')}>
                  Xem gói tập
                </Link>
              </EmptyState>
            );
          }}
        </QueryBlock>

        <QueryBlock query={bookings} rows={5}>
          {() =>
            next ? (
              <NextSession booking={next} todayKey={todayKey} />
            ) : (
              <Panel title="Buổi tiếp theo">
                <EmptyState icon={CalendarPlus} title="Bạn chưa đặt buổi nào sắp tới">
                  <p className="mb-4">Mở lịch tuần và chọn một buổi còn chỗ.</p>
                  <Link to={ROUTES.SCHEDULE} className={buttonClass('primary')}>
                    Xem lịch học
                  </Link>
                </EmptyState>
              </Panel>
            )
          }
        </QueryBlock>
      </div>

      <PtPackages subscriptions={subscriptions.data ?? []} />

      <Panel
        title="Tuần này của bạn"
        action={<MoreLink to={ROUTES.SCHEDULE}>Đặt thêm buổi</MoreLink>}
      >
        <QueryBlock query={bookings}>
          {() => <MyWeek bookings={confirmed} todayKey={todayKey} />}
        </QueryBlock>
      </Panel>
    </div>
  );
}
