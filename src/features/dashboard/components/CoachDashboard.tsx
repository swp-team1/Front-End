import { Users } from 'lucide-react';
import { Panel } from '@/shared/components/Panel';
import { EmptyState } from '@/shared/components/StateBlock';
import { ROUTES } from '@/shared/constants/routes';
import { getMondayOfDateKey } from '@/shared/utils/week';
import { MoreLink } from '@/features/dashboard/components/MoreLink';
import { QueryBlock } from '@/features/dashboard/components/QueryBlock';
import { SessionList } from '@/features/dashboard/components/SessionList';
import { useWeekSessions } from '@/features/dashboard/hooks/useDashboard';

export function CoachDashboard({ coachId, todayKey }: { coachId: number; todayKey: string }) {
  const week = useWeekSessions(getMondayOfDateKey(todayKey), coachId);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="Buổi bạn dạy hôm nay">
        <QueryBlock query={week}>
          {(sessions) => (
            <SessionList
              sessions={sessions.filter((session) => session.sessionDate === todayKey)}
              emptyText="Hôm nay bạn không có buổi dạy"
              hideCoach
            />
          )}
        </QueryBlock>
      </Panel>

      {/* BE chỉ mở GET /api/v1/bookings cho MANAGER và RECEPTIONIST nên chưa có danh sách học viên. */}
      <Panel title="Học viên của buổi học">
        <EmptyState icon={Users} title="Chưa xem được danh sách học viên">
          Tên học viên sẽ hiện ở đây khi hệ thống mở quyền xem cho huấn luyện viên.
        </EmptyState>
      </Panel>

      <Panel
        title="Những ngày tới trong tuần"
        action={<MoreLink to={ROUTES.SCHEDULE}>Lịch cả tuần</MoreLink>}
        className="lg:col-span-2"
      >
        <QueryBlock query={week}>
          {(sessions) => (
            <SessionList
              sessions={sessions.filter((session) => session.sessionDate > todayKey)}
              emptyText="Tuần này bạn không còn buổi dạy nào"
              showDate
              hideCoach
            />
          )}
        </QueryBlock>
      </Panel>
    </div>
  );
}
