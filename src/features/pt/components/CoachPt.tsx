import { useState } from 'react';
import { UserRole } from '@/shared/constants/enums';
import { serverMessage } from '@/shared/utils/serverMessage';
import { Panel } from '@/shared/components/Panel';
import { ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import { Tabs } from '@/shared/components/Tabs';
import { AvailabilityWeek } from '@/features/pt/components/AvailabilityWeek';
import { PtBookingList } from '@/features/pt/components/PtBookingList';
import { usePtBookings } from '@/features/pt/hooks/usePt';
import { PT_ERRORS } from '@/features/pt/ptRules';

type CoachTab = 'bookings' | 'availability';
const TABS = [
  { id: 'bookings', label: 'Lịch hẹn' },
  { id: 'availability', label: 'Lịch rảnh' },
] as const;

/** HLV: xem và ghi kết quả buổi PT của mình, mở hoặc xóa khung giờ rảnh. */
export function CoachPt({ coachId, todayKey }: { coachId: number; todayKey: string }) {
  const [tab, setTab] = useState<CoachTab>('bookings');
  const bookings = usePtBookings(UserRole.COACH, coachId, {});

  return (
    <div className="space-y-4">
      <Tabs ariaLabel="Mục PT" items={TABS} value={tab} onChange={setTab} />
      {bookings.isPending ? (
        <LoadingRows rows={4} label="Đang tải lịch hẹn…" />
      ) : bookings.isError ? (
        <ErrorState
          message={serverMessage(bookings.error, PT_ERRORS, 'Không tải được lịch hẹn.')}
          onRetry={() => void bookings.refetch()}
        />
      ) : tab === 'bookings' ? (
        <Panel title="Lịch hẹn PT">
          <PtBookingList
            role={UserRole.COACH}
            bookings={bookings.data}
            emptyTitle="Chưa có hội viên nào đặt PT"
          />
        </Panel>
      ) : (
        <Panel title="Lịch rảnh trong tuần">
          <AvailabilityWeek todayKey={todayKey} bookings={bookings.data} />
        </Panel>
      )}
    </div>
  );
}
