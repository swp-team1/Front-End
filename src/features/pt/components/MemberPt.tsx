import { useState } from 'react';
import { Dumbbell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SubscriptionStatus, UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { isPtPackage } from '@/shared/utils/packageType';
import { serverMessage } from '@/shared/utils/serverMessage';
import { buttonClass } from '@/shared/components/buttonClass';
import { Notice } from '@/shared/components/Notice';
import { Panel } from '@/shared/components/Panel';
import { EmptyState, ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import { BookPtForm } from '@/features/pt/components/BookPtForm';
import { PtBookingList } from '@/features/pt/components/PtBookingList';
import { usePtBookings, usePtSubscriptions } from '@/features/pt/hooks/usePt';
import { PT_ERRORS, usablePtSubscriptions } from '@/features/pt/ptRules';
import type { PtSubscription } from '@/features/pt/types';

/** Vì sao hội viên chưa đặt được PT, kèm đường đi tiếp. */
function NoPtPackage({ subscriptions }: { subscriptions: PtSubscription[] }) {
  const pt = subscriptions.filter((item) => isPtPackage(item.packageType));
  if (pt.some((item) => item.status === SubscriptionStatus.PENDING_PAYMENT)) {
    return (
      <EmptyState icon={Dumbbell} title="Gói PT đang chờ thanh toán">
        <p className="mb-4">Thanh toán xong là đặt được buổi với HLV.</p>
        <Link to={ROUTES.PAYMENTS} className={buttonClass('primary')}>
          Đến trang thanh toán
        </Link>
      </EmptyState>
    );
  }
  const usedUp = pt.some(
    (item) => item.status === SubscriptionStatus.ACTIVE && item.remainingSessions === 0,
  );
  return (
    <EmptyState
      icon={Dumbbell}
      title={
        usedUp
          ? 'Gói PT đã hết buổi'
          : pt.length
            ? 'Chưa có gói PT còn hiệu lực để đặt'
            : 'Bạn chưa có gói PT 1-1'
      }
    >
      <p className="mb-4">Mua gói PT để đặt buổi tập riêng với huấn luyện viên.</p>
      <Link to={ROUTES.MEMBERSHIPS} className={buttonClass('primary')}>
        Xem gói tập
      </Link>
    </EmptyState>
  );
}

export function MemberPt({
  memberId,
  memberName,
  todayKey,
}: {
  memberId: number;
  memberName: string;
  todayKey: string;
}) {
  const subscriptions = usePtSubscriptions(memberId, true);
  const bookings = usePtBookings(UserRole.MEMBER, memberId, {});
  const [receipt, setReceipt] = useState<string | null>(null);
  const usable = usablePtSubscriptions(subscriptions.data ?? [], todayKey);

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <Panel title="Đặt buổi PT">
        {receipt && (
          <Notice tone="success" onClose={() => setReceipt(null)}>
            {receipt}
          </Notice>
        )}
        {subscriptions.isPending ? (
          <LoadingRows rows={4} label="Đang tải gói PT…" />
        ) : subscriptions.isError ? (
          <ErrorState
            message={serverMessage(subscriptions.error, PT_ERRORS, 'Không tải được gói tập.')}
            onRetry={() => void subscriptions.refetch()}
          />
        ) : usable.length === 0 ? (
          <NoPtPackage subscriptions={subscriptions.data} />
        ) : (
          <BookPtForm
            onBooked={setReceipt}
            role={UserRole.MEMBER}
            memberId={memberId}
            memberName={memberName}
            subscriptions={usable}
            todayKey={todayKey}
          />
        )}
      </Panel>
      <Panel title="Lịch hẹn PT của tôi">
        {bookings.isPending ? (
          <LoadingRows rows={4} label="Đang tải lịch hẹn…" />
        ) : bookings.isError ? (
          <ErrorState
            message={serverMessage(bookings.error, PT_ERRORS, 'Không tải được lịch hẹn.')}
            onRetry={() => void bookings.refetch()}
          />
        ) : (
          <PtBookingList
            role={UserRole.MEMBER}
            bookings={bookings.data}
            emptyTitle="Bạn chưa đặt buổi PT nào"
          />
        )}
      </Panel>
    </div>
  );
}
