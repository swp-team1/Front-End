import { CalendarCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AttendanceStatus } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import {
  formatDateTimeVN,
  formatLocalDate,
  formatLocalTime,
  toDateKeyVN,
} from '@/shared/utils/format';
import { serverMessage } from '@/shared/utils/serverMessage';
import { countPerWeek, weekdayLabel } from '@/shared/utils/week';
import { BarChart } from '@/shared/components/BarChart';
import { buttonClass } from '@/shared/components/buttonClass';
import { PageHeader } from '@/shared/components/PageHeader';
import { Panel } from '@/shared/components/Panel';
import { EmptyState, ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { useMyAttendance } from '@/features/attendance/hooks/useAttendance';

function HistoryStatus({ status }: { status: AttendanceStatus | null }) {
  if (status === AttendanceStatus.PRESENT) return <StatusBadge label="Có mặt" tone="success" />;
  if (status === AttendanceStatus.ABSENT) return <StatusBadge label="Vắng" tone="danger" />;
  return <StatusBadge label="Chưa ghi nhận" tone="neutral" />;
}

export function MemberAttendance({ memberId }: { memberId: number }) {
  const query = useMyAttendance(memberId);
  const rows = query.data ?? [];
  const present = rows.filter((row) => row.status === AttendanceStatus.PRESENT);
  const weeks = countPerWeek(
    present.map((row) => row.sessionDate),
    toDateKeyVN(),
  );

  return (
    <div className="space-y-5">
      <PageHeader title="Lịch sử điểm danh" />
      {query.isPending ? (
        <LoadingRows rows={5} label="Đang tải lịch sử điểm danh…" />
      ) : query.isError && !query.data ? (
        <ErrorState
          message={serverMessage(query.error, {}, 'Không tải được lịch sử điểm danh.')}
          onRetry={() => void query.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="Bạn chưa có buổi tập nào được ghi nhận">
          <p className="mb-4">Đặt một buổi và điểm danh tại quầy khi đến lớp.</p>
          <Link to={ROUTES.BOOKINGS} className={buttonClass('primary')}>
            Đặt buổi tập
          </Link>
        </EmptyState>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
          <Panel title="Các buổi đã qua">
            <ul>
              {rows.map((row) => (
                <li
                  key={row.classSessionId}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line py-3 first:border-0"
                >
                  <div className="min-w-0">
                    <p className="font-semibold break-words">
                      {row.className ?? `Buổi học #${row.classSessionId}`}
                    </p>
                    <p className="text-sm text-muted tabular-nums">
                      {weekdayLabel(row.sessionDate)}, {formatLocalDate(row.sessionDate)} lúc{' '}
                      {formatLocalTime(row.startTime)}
                    </p>
                  </div>
                  <div className="text-right">
                    <HistoryStatus status={row.status} />
                    {row.checkedAt && (
                      <p className="mt-0.5 text-sm text-muted tabular-nums">
                        Ghi lúc {formatDateTimeVN(row.checkedAt)}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Số buổi có mặt mỗi tuần">
            <p className="mb-2 text-muted">
              <b className="mr-1 font-display text-5xl leading-none font-black text-content tabular-nums">
                {present.length}
              </b>{' '}
              buổi từ trước tới nay
            </p>
            <BarChart
              label="Số buổi có mặt trong 8 tuần gần đây"
              points={weeks.map((week) => ({
                label: formatLocalDate(week.weekStart).slice(0, 5),
                value: week.count,
              }))}
              formatValue={(value) => `${value} buổi`}
              formatTick={(tick) => (Number.isInteger(tick) ? String(tick) : '')}
            />
            <p className="text-sm text-muted">Mỗi cột là một tuần, ghi theo ngày thứ Hai.</p>
          </Panel>
        </div>
      )}
    </div>
  );
}
