import {
  CalendarCheck,
  CircleDollarSign,
  Gauge,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { formatCurrencyVND } from '@/shared/utils/format';
import type { ReportPeriod, RevenueKpiSummary } from '@/features/reports/types';

interface AnalyticsKpiGridProps {
  kpi: RevenueKpiSummary;
  period: ReportPeriod;
}

const REVENUE_LABELS: Record<ReportPeriod, string> = {
  this_month: 'Doanh thu tháng',
  this_quarter: 'Doanh thu quý',
  this_year: 'Doanh thu năm',
};

function GrowthBadge({ value }: { value: number | null }) {
  if (value === null) return null;

  const formatted = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(
    Math.abs(value),
  );

  if (value < 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
        <TrendingDown className="h-3 w-3" />-{formatted}%
      </span>
    );
  }

  if (value === 0) {
    return (
      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
        0%
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
      <TrendingUp className="h-3 w-3" />+{formatted}%
    </span>
  );
}

export function AnalyticsKpiGrid({ kpi, period }: AnalyticsKpiGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-slate-500">Tổng hội viên hoạt động</p>
          <Users className="h-4 w-4 text-slate-400" />
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <p className="text-2xl font-bold tracking-tight text-slate-900">
            {new Intl.NumberFormat('vi-VN').format(kpi.totalActiveMembers)}
          </p>
          {kpi.activeMembersGrowthPct !== null ? (
            <GrowthBadge value={kpi.activeMembersGrowthPct} />
          ) : kpi.newMembersInPeriod !== undefined ? (
            <span className="text-xs font-medium text-emerald-700">
              +{new Intl.NumberFormat('vi-VN').format(kpi.newMembersInPeriod)} mới
            </span>
          ) : null}
        </div>
        {kpi.newMembersInPeriod !== undefined && kpi.activeMembersGrowthPct !== null && (
          <p className="mt-1 text-[11px] text-slate-500">
            +{new Intl.NumberFormat('vi-VN').format(kpi.newMembersInPeriod)} hội viên mới trong kỳ
          </p>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-slate-500">{REVENUE_LABELS[period]}</p>
          <CircleDollarSign className="h-4 w-4 text-slate-400" />
        </div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-2xl font-bold tracking-tight text-slate-900">
            {formatCurrencyVND(kpi.monthlyRevenueVnd)}
          </p>
          {kpi.revenueGrowthPct !== null ? (
            <GrowthBadge value={kpi.revenueGrowthPct} />
          ) : kpi.paidTransactions !== undefined ? (
            <span className="text-xs font-medium text-slate-500">
              {new Intl.NumberFormat('vi-VN').format(kpi.paidTransactions)} giao dịch
            </span>
          ) : null}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-slate-500">Tỷ lệ lấp đầy lớp học</p>
          <Gauge className="h-4 w-4 text-slate-400" />
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <p className="text-2xl font-bold tracking-tight text-slate-900">
            {new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(
              kpi.classOccupancyRatePct,
            )}
            %
          </p>
          <span className="text-xs font-medium text-slate-500">công suất</span>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-slate-500">
            {kpi.sessionsLabel ?? 'Lớp học hoạt động hôm nay'}
          </p>
          <CalendarCheck className="h-4 w-4 text-slate-400" />
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <p className="text-2xl font-bold tracking-tight text-slate-900">
            {new Intl.NumberFormat('vi-VN').format(kpi.activeClassesToday)}
          </p>
          <span className="text-xs font-medium text-slate-500">
            {kpi.sessionsUnit ?? 'đã lên lịch'}
          </span>
        </div>
      </div>
    </div>
  );
}
