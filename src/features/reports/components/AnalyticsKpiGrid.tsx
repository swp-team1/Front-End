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
  custom: 'Doanh thu trong kỳ',
};

function GrowthBadge({ value }: { value: number | null }) {
  if (value === null) return null;

  const formatted = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(
    Math.abs(value),
  );

  if (value < 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger">
        <TrendingDown className="h-3 w-3" />-{formatted}%
      </span>
    );
  }

  if (value === 0) {
    return (
      <span className="inline-flex items-center rounded-md bg-raised px-2 py-0.5 text-xs font-semibold text-muted">
        0%
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-ok-soft px-2 py-0.5 text-xs font-semibold text-ok">
      <TrendingUp className="h-3 w-3" />+{formatted}%
    </span>
  );
}

export function AnalyticsKpiGrid({ kpi, period }: AnalyticsKpiGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-lg border border-line bg-surface p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted">Tổng hội viên hoạt động</p>
          <Users className="h-4 w-4 text-muted" />
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <p className="font-display text-4xl leading-none font-extrabold tabular-nums">
            {new Intl.NumberFormat('vi-VN').format(kpi.totalActiveMembers)}
          </p>
          {kpi.activeMembersGrowthPct !== null ? (
            <GrowthBadge value={kpi.activeMembersGrowthPct} />
          ) : kpi.newMembersInPeriod !== undefined ? (
            <span className="text-sm font-medium text-ok">
              +{new Intl.NumberFormat('vi-VN').format(kpi.newMembersInPeriod)} mới
            </span>
          ) : null}
        </div>
        {(kpi.newMembersInPeriod !== undefined || kpi.newSubscriptionsInPeriod !== undefined) && (
          <p className="mt-1.5 text-xs text-muted tabular-nums">
            {kpi.newMembersInPeriod !== undefined && kpi.activeMembersGrowthPct !== null
              ? `+${new Intl.NumberFormat('vi-VN').format(kpi.newMembersInPeriod)} hội viên mới`
              : null}
            {kpi.newMembersInPeriod !== undefined &&
            kpi.activeMembersGrowthPct !== null &&
            kpi.newSubscriptionsInPeriod !== undefined
              ? ' · '
              : null}
            {kpi.newSubscriptionsInPeriod !== undefined
              ? `+${new Intl.NumberFormat('vi-VN').format(kpi.newSubscriptionsInPeriod)} gói đăng ký mới`
              : null}
          </p>
        )}
      </div>

      <div className="rounded-lg border border-line bg-surface p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted">{REVENUE_LABELS[period]}</p>
          <CircleDollarSign className="h-4 w-4 text-muted" />
        </div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-display text-4xl leading-none font-extrabold tabular-nums">
            {formatCurrencyVND(kpi.monthlyRevenueVnd)}
          </p>
          {kpi.revenueGrowthPct !== null ? (
            <GrowthBadge value={kpi.revenueGrowthPct} />
          ) : kpi.paidTransactions !== undefined ? (
            <span className="text-sm text-muted">
              {new Intl.NumberFormat('vi-VN').format(kpi.paidTransactions)} giao dịch
            </span>
          ) : null}
        </div>
        {kpi.paidTransactions !== undefined && kpi.revenueGrowthPct !== null && (
          <p className="mt-1.5 text-xs text-muted tabular-nums">
            {new Intl.NumberFormat('vi-VN').format(kpi.paidTransactions)} giao dịch đã thanh toán
          </p>
        )}
      </div>

      <div className="rounded-lg border border-line bg-surface p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted">Tỷ lệ lấp đầy lớp học</p>
          <Gauge className="h-4 w-4 text-muted" />
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <p className="font-display text-4xl leading-none font-extrabold tabular-nums">
            {new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(
              kpi.classOccupancyRatePct,
            )}
            %
          </p>
          <span className="text-sm text-muted">công suất</span>
        </div>
      </div>

      <div className="rounded-lg border border-line bg-surface p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted">{kpi.sessionsLabel ?? 'Lớp học hoạt động hôm nay'}</p>
          <CalendarCheck className="h-4 w-4 text-muted" />
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <p className="font-display text-4xl leading-none font-extrabold tabular-nums">
            {new Intl.NumberFormat('vi-VN').format(kpi.activeClassesToday)}
          </p>
          <span className="text-sm text-muted">{kpi.sessionsUnit ?? 'đã lên lịch'}</span>
        </div>
      </div>
    </div>
  );
}
