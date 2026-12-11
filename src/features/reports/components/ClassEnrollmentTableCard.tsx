import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/shared/constants/routes';
import { cn } from '@/shared/utils/cn';
import type { ClassEnrollmentItem } from '@/features/reports/types';

interface ClassEnrollmentTableCardProps {
  items: ClassEnrollmentItem[];
  totalScheduledClassesToday: number;
  isMockData?: boolean;
}

export function ClassEnrollmentTableCard({
  items,
  totalScheduledClassesToday,
  isMockData = true,
}: ClassEnrollmentTableCardProps) {
  const showOccupancyMode = !isMockData || items.some((item) => item.sessionCount !== undefined);

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 className="text-lg font-bold">Tình trạng đăng ký lớp học</h2>
        <Link to={ROUTES.SCHEDULE} className="inline-flex items-center gap-1 text-sm text-link">
          Xem lịch học
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-line text-left text-sm">
          <thead className="bg-raised text-xs font-medium text-muted">
            <tr>
              <th className="px-5 py-3 font-medium">Tên lớp học</th>
              {showOccupancyMode ? (
                <th className="px-5 py-3 font-medium">Số buổi học</th>
              ) : (
                <>
                  <th className="px-5 py-3 font-medium">Bộ môn</th>
                  <th className="px-5 py-3 font-medium">Huấn luyện viên</th>
                </>
              )}
              <th className="px-5 py-3 font-medium">
                {showOccupancyMode ? 'Lượt đặt / Sức chứa' : 'Sĩ số / Sức chứa'}
              </th>
              {showOccupancyMode && <th className="px-5 py-3 font-medium">Tỷ lệ lấp đầy</th>}
              <th className="px-5 py-3 text-right font-medium">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-surface">
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-xs text-muted">
                  Chưa có dữ liệu lớp học trong kỳ này.
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const pct =
                  item.occupancyRatePercent !== undefined
                    ? Math.min(Math.round(item.occupancyRatePercent), 100)
                    : Math.min(Math.round((item.enrolled / Math.max(item.capacity, 1)) * 100), 100);
                const isFull =
                  item.status === 'FULL' || (item.capacity > 0 && item.enrolled >= item.capacity);

                return (
                  <tr key={item.id} className="transition hover:bg-raised">
                    <td className="min-w-32 px-5 py-3.5 font-semibold text-content">
                      {item.className}
                    </td>
                    {showOccupancyMode ? (
                      <td className="px-5 py-3.5 text-muted tabular-nums">
                        {item.sessionCount ?? 0} buổi
                      </td>
                    ) : (
                      <>
                        <td className="px-5 py-3.5 text-muted">{item.sportCategory}</td>
                        <td className="px-5 py-3.5 text-muted">{item.coachName}</td>
                      </>
                    )}
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="min-w-11 text-xs font-semibold text-content tabular-nums">
                          {item.enrolled}/{item.capacity}
                        </span>
                        <div className="h-2 w-28 overflow-hidden rounded-full bg-raised sm:w-36">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all',
                              isFull ? 'bg-muted' : 'bg-brand',
                            )}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    {showOccupancyMode && (
                      <td className="px-5 py-3.5 text-xs font-semibold text-content tabular-nums">
                        {new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(
                          item.occupancyRatePercent ?? pct,
                        )}
                        %
                      </td>
                    )}
                    <td className="px-5 py-3.5 text-right">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
                          isFull ? 'bg-raised text-muted' : 'bg-ok-soft text-ok',
                        )}
                      >
                        {isFull ? 'Đã đầy' : 'Còn chỗ'}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-raised px-5 py-3 text-xs text-muted">
        <span>
          {showOccupancyMode
            ? `Hiển thị ${items.length} lớp học (${totalScheduledClassesToday} buổi trong kỳ)`
            : `Hiển thị ${items.length} trên ${totalScheduledClassesToday} lớp học trong hôm nay`}
        </span>
        <span>{isMockData ? 'Dữ liệu mock' : 'Dữ liệu trực tiếp từ hệ thống'}</span>
      </div>
    </section>
  );
}
