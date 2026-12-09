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
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <h2 className="text-base font-semibold text-slate-900">Tình trạng đăng ký lớp học</h2>
        <Link
          to={ROUTES.SCHEDULE}
          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 transition hover:text-emerald-700"
        >
          Xem lịch học
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50/70 text-xs font-medium text-slate-500">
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
          <tbody className="divide-y divide-slate-100 bg-white">
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500">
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
                  <tr key={item.id} className="transition hover:bg-slate-50/60">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">{item.className}</td>
                    {showOccupancyMode ? (
                      <td className="px-5 py-3.5 text-slate-600 tabular-nums">
                        {item.sessionCount ?? 0} buổi
                      </td>
                    ) : (
                      <>
                        <td className="px-5 py-3.5 text-slate-600">{item.sportCategory}</td>
                        <td className="px-5 py-3.5 text-slate-600">{item.coachName}</td>
                      </>
                    )}
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="min-w-11 text-xs font-semibold text-slate-900 tabular-nums">
                          {item.enrolled}/{item.capacity}
                        </span>
                        <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-100 sm:w-36">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all',
                              isFull ? 'bg-slate-400' : 'bg-emerald-600',
                            )}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    {showOccupancyMode && (
                      <td className="px-5 py-3.5 text-xs font-semibold text-slate-700 tabular-nums">
                        {new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(
                          item.occupancyRatePercent ?? pct,
                        )}
                        %
                      </td>
                    )}
                    <td className="px-5 py-3.5 text-right">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-semibold',
                          isFull
                            ? 'bg-slate-100 text-slate-600'
                            : 'bg-emerald-50 text-emerald-700',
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

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/40 px-5 py-3 text-xs text-slate-500">
        <span>
          {showOccupancyMode
            ? `Hiển thị ${items.length} lớp học (${totalScheduledClassesToday} buổi trong kỳ)`
            : `Hiển thị ${items.length} trên ${totalScheduledClassesToday} lớp học trong hôm nay`}
        </span>
        <span>
          {isMockData
            ? 'Dữ liệu mô phỏng (Mock UI) • Cập nhật theo thời gian thực'
            : 'Dữ liệu trực tiếp từ hệ thống'}
        </span>
      </div>
    </section>
  );
}
