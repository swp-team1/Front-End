import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import type { ApiResponse } from '@/shared/types/api';
import { toDateKeyVN } from '@/shared/utils/format';
import type {
  ClassEnrollmentItem,
  ClassOccupancyDto,
  CustomReportDateRange,
  ManagerAnalyticsReport,
  MembershipPlanSlice,
  PaymentMethodBreakdownItem,
  RegistrationSeriesPointDto,
  ReportPeriod,
  ReportSeriesGranularityDto,
  RevenueByPackageDto,
  RevenueByPaymentMethodDto,
  RevenueSeriesPointDto,
  RevenueSignupPoint,
  RevenueSummaryDto,
} from '@/features/reports/types';

export interface ReportDateRange {
  startDate: string;
  endDate: string;
}

export interface ResolvedReportPeriod {
  current: ReportDateRange;
  previous: ReportDateRange;
  periodLabel: string;
  dateRangeLabel: string;
  comparisonTargetLabel: string;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function formatRangeLabel(startDate: string, endDate: string): string {
  const [sy, sm, sd] = startDate.split('-');
  const [ey, em, ed] = endDate.split('-');
  if (sy === ey) {
    return `${sd}/${sm} – ${ed}/${em}/${ey}`;
  }
  return `${sd}/${sm}/${sy} – ${ed}/${em}/${ey}`;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseIsoDateUtc(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function formatUtcDateIso(utcMs: number): string {
  const d = new Date(utcMs);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/** Khớp RevenueReportService.validateDateRange: endDate >= startDate và tối đa 366 ngày. */
export function validateCustomReportRange(range: CustomReportDateRange): string | null {
  if (!ISO_DATE_RE.test(range.startDate) || !ISO_DATE_RE.test(range.endDate)) {
    return 'Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc hợp lệ.';
  }
  const startMs = parseIsoDateUtc(range.startDate);
  const endMs = parseIsoDateUtc(range.endDate);
  if (endMs < startMs) {
    return 'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.';
  }
  const spanDays = Math.round((endMs - startMs) / MS_PER_DAY) + 1;
  if (spanDays > 366) {
    return 'Khoảng ngày báo cáo không được vượt quá 366 ngày.';
  }
  return null;
}

export function resolveCustomReportPeriod(range: CustomReportDateRange): ResolvedReportPeriod {
  const startMs = parseIsoDateUtc(range.startDate);
  const endMs = parseIsoDateUtc(range.endDate);
  const spanDays = Math.max(1, Math.round((endMs - startMs) / MS_PER_DAY) + 1);
  const prevEndMs = startMs - MS_PER_DAY;
  const prevStartMs = prevEndMs - (spanDays - 1) * MS_PER_DAY;
  const prevStartDate = formatUtcDateIso(prevStartMs);
  const prevEndDate = formatUtcDateIso(prevEndMs);

  return {
    current: { startDate: range.startDate, endDate: range.endDate },
    previous: { startDate: prevStartDate, endDate: prevEndDate },
    periodLabel: 'Khoảng tùy chọn',
    dateRangeLabel: formatRangeLabel(range.startDate, range.endDate),
    comparisonTargetLabel: 'so với kỳ liền trước',
  };
}

export function resolveReportPeriod(
  period: Exclude<ReportPeriod, 'custom'>,
  now: Date = new Date(),
): ResolvedReportPeriod {
  const todayKey = toDateKeyVN(now);
  const [yearStr, monthStr] = todayKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);

  if (period === 'this_month') {
    const startDate = `${year}-${pad2(month)}-01`;
    const endDate = `${year}-${pad2(month)}-${pad2(lastDayOfMonth(year, month))}`;

    const prevYear = month === 1 ? year - 1 : year;
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevStartDate = `${prevYear}-${pad2(prevMonth)}-01`;
    const prevEndDate = `${prevYear}-${pad2(prevMonth)}-${pad2(lastDayOfMonth(prevYear, prevMonth))}`;

    return {
      current: { startDate, endDate },
      previous: { startDate: prevStartDate, endDate: prevEndDate },
      periodLabel: 'Tháng này',
      dateRangeLabel: formatRangeLabel(startDate, endDate),
      comparisonTargetLabel: 'so với tháng trước',
    };
  }

  if (period === 'this_quarter') {
    const qStartMonth = Math.floor((month - 1) / 3) * 3 + 1;
    const qEndMonth = qStartMonth + 2;
    const startDate = `${year}-${pad2(qStartMonth)}-01`;
    const endDate = `${year}-${pad2(qEndMonth)}-${pad2(lastDayOfMonth(year, qEndMonth))}`;

    const prevYear = qStartMonth === 1 ? year - 1 : year;
    const prevStartMonth = qStartMonth === 1 ? 10 : qStartMonth - 3;
    const prevEndMonth = prevStartMonth + 2;
    const prevStartDate = `${prevYear}-${pad2(prevStartMonth)}-01`;
    const prevEndDate = `${prevYear}-${pad2(prevEndMonth)}-${pad2(lastDayOfMonth(prevYear, prevEndMonth))}`;

    return {
      current: { startDate, endDate },
      previous: { startDate: prevStartDate, endDate: prevEndDate },
      periodLabel: 'Quý này',
      dateRangeLabel: formatRangeLabel(startDate, endDate),
      comparisonTargetLabel: 'so với quý trước',
    };
  }

  const startDate = `${year}-01-01`;
  const endDate = `${year}-12-31`;
  return {
    current: { startDate, endDate },
    previous: { startDate: `${year - 1}-01-01`, endDate: `${year - 1}-12-31` },
    periodLabel: 'Năm nay',
    dateRangeLabel: formatRangeLabel(startDate, endDate),
    comparisonTargetLabel: 'so với năm trước',
  };
}

function computeGrowthPct(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  const raw = ((current - previous) / previous) * 100;
  return Math.round(raw * 10) / 10;
}

function formatSeriesPeriodLabel(period: string, granularity: ReportSeriesGranularityDto): string {
  const monthMatch = /^(\d{4})-(\d{2})$/.exec(period.trim());
  if (monthMatch) {
    return `T${Number(monthMatch[2])}/${monthMatch[1]}`;
  }

  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(period.trim());
  if (dateMatch) {
    return granularity === 'MONTH'
      ? `T${Number(dateMatch[2])}/${dateMatch[1]}`
      : `${dateMatch[3]}/${dateMatch[2]}`;
  }

  return period;
}

function mergeRevenueAndRegistrationSeries(
  revenuePoints: RevenueSeriesPointDto[],
  registrationPoints: RegistrationSeriesPointDto[],
  granularity: ReportSeriesGranularityDto,
): RevenueSignupPoint[] {
  const byPeriod = new Map<
    string,
    { revenueVnd: number; newSignups: number; newSubscriptions: number }
  >();

  for (const item of revenuePoints) {
    const existing = byPeriod.get(item.period) ?? {
      revenueVnd: 0,
      newSignups: 0,
      newSubscriptions: 0,
    };
    existing.revenueVnd += Number(item.revenue) || 0;
    byPeriod.set(item.period, existing);
  }

  for (const item of registrationPoints) {
    const existing = byPeriod.get(item.period) ?? {
      revenueVnd: 0,
      newSignups: 0,
      newSubscriptions: 0,
    };
    existing.newSignups += Number(item.newMembers) || 0;
    existing.newSubscriptions += Number(item.newSubscriptions) || 0;
    byPeriod.set(item.period, existing);
  }

  return Array.from(byPeriod.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([periodKey, values]) => ({
      label: formatSeriesPeriodLabel(periodKey, granularity),
      revenueVnd: values.revenueVnd,
      newSignups: values.newSignups,
      newSubscriptions: values.newSubscriptions,
    }));
}

function mapPackageDistribution(items: RevenueByPackageDto[]): {
  slices: MembershipPlanSlice[];
  totalTransactions: number;
} {
  const totalTransactions = items.reduce((sum, item) => sum + item.transactionCount, 0);
  const totalRevenue = items.reduce((sum, item) => sum + item.revenue, 0);

  const slices: MembershipPlanSlice[] = items.map((item) => {
    const ratio =
      totalTransactions > 0
        ? item.transactionCount / totalTransactions
        : totalRevenue > 0
          ? item.revenue / totalRevenue
          : 0;
    return {
      id: String(item.packageId),
      name: item.packageName,
      membersCount: item.transactionCount,
      revenueVnd: item.revenue,
      percentage: Math.round(ratio * 100),
    };
  });

  return { slices, totalTransactions };
}

function mapPaymentMethods(items: RevenueByPaymentMethodDto[]): PaymentMethodBreakdownItem[] {
  const totalRevenue = items.reduce((sum, item) => sum + item.revenue, 0);
  return items.map((item) => ({
    paymentMethod: item.paymentMethod,
    transactionCount: item.transactionCount,
    revenueVnd: item.revenue,
    percentage: totalRevenue > 0 ? Math.round((item.revenue / totalRevenue) * 100) : 0,
  }));
}

function mapClassEnrollments(items: ClassOccupancyDto[]): {
  enrollments: ClassEnrollmentItem[];
  overallOccupancyRatePct: number;
  totalSessions: number;
} {
  const totalCapacity = items.reduce((sum, item) => sum + item.totalCapacity, 0);
  const totalBookings = items.reduce((sum, item) => sum + item.totalBookings, 0);
  const totalSessions = items.reduce((sum, item) => sum + item.sessionCount, 0);
  const overallOccupancyRatePct =
    totalCapacity > 0 ? Math.round((totalBookings / totalCapacity) * 1000) / 10 : 0;

  const enrollments: ClassEnrollmentItem[] = items.map((item) => {
    const isFull = item.totalCapacity > 0 && item.totalBookings >= item.totalCapacity;
    return {
      id: item.sportClassId,
      className: item.sportClassName,
      sportCategory: '',
      coachName: '',
      enrolled: item.totalBookings,
      capacity: item.totalCapacity,
      status: isFull ? 'FULL' : 'OPEN',
      sessionCount: item.sessionCount,
      occupancyRatePercent: Math.round(item.occupancyRatePercent * 10) / 10,
    };
  });

  return { enrollments, overallOccupancyRatePct, totalSessions };
}

function formatComparisonText(growthPct: number | null, targetLabel: string): string {
  if (growthPct === null) {
    return `Chưa có dữ liệu kỳ trước để so sánh (${targetLabel})`;
  }
  const sign = growthPct > 0 ? '+' : '';
  const formatted = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(growthPct);
  return `Doanh thu ${sign}${formatted}% ${targetLabel}`;
}

export const reportsApi = {
  async getRevenueSummary(
    startDate: string,
    endDate: string,
    signal?: AbortSignal,
  ): Promise<RevenueSummaryDto> {
    const { data } = await httpClient.get<ApiResponse<RevenueSummaryDto>>(
      '/api/v1/reports/revenue',
      { params: { startDate, endDate }, signal },
    );
    return unwrapApiResponse(data);
  },

  async getRevenueSeries(
    startDate: string,
    endDate: string,
    granularity: ReportSeriesGranularityDto = 'DAY',
    signal?: AbortSignal,
  ): Promise<RevenueSeriesPointDto[]> {
    const { data } = await httpClient.get<ApiResponse<RevenueSeriesPointDto[]>>(
      '/api/v1/reports/revenue/series',
      { params: { startDate, endDate, granularity }, signal },
    );
    return unwrapApiResponse(data);
  },

  async getRegistrationsSeries(
    startDate: string,
    endDate: string,
    granularity: ReportSeriesGranularityDto = 'DAY',
    signal?: AbortSignal,
  ): Promise<RegistrationSeriesPointDto[]> {
    const { data } = await httpClient.get<ApiResponse<RegistrationSeriesPointDto[]>>(
      '/api/v1/reports/registrations/series',
      { params: { startDate, endDate, granularity }, signal },
    );
    return unwrapApiResponse(data);
  },

  async getRevenueByPackage(
    startDate: string,
    endDate: string,
    signal?: AbortSignal,
  ): Promise<RevenueByPackageDto[]> {
    const { data } = await httpClient.get<ApiResponse<RevenueByPackageDto[]>>(
      '/api/v1/reports/revenue/by-package',
      { params: { startDate, endDate }, signal },
    );
    return unwrapApiResponse(data);
  },

  async getRevenueByPaymentMethod(
    startDate: string,
    endDate: string,
    signal?: AbortSignal,
  ): Promise<RevenueByPaymentMethodDto[]> {
    const { data } = await httpClient.get<ApiResponse<RevenueByPaymentMethodDto[]>>(
      '/api/v1/reports/revenue/by-payment-method',
      { params: { startDate, endDate }, signal },
    );
    return unwrapApiResponse(data);
  },

  async getClassOccupancy(
    startDate: string,
    endDate: string,
    signal?: AbortSignal,
  ): Promise<ClassOccupancyDto[]> {
    const { data } = await httpClient.get<ApiResponse<ClassOccupancyDto[]>>(
      '/api/v1/reports/classes/occupancy',
      { params: { startDate, endDate }, signal },
    );
    return unwrapApiResponse(data);
  },

  async getOverview(
    period: ReportPeriod,
    signal?: AbortSignal,
    customRange?: CustomReportDateRange,
  ): Promise<ManagerAnalyticsReport> {
    if (USE_MOCK_API) {
      const { mockFetchManagerAnalyticsReport } = await import('@/mocks/reportsMock');
      const mockReport = unwrapApiResponse(
        await mockFetchManagerAnalyticsReport(period, customRange),
      );
      return { ...mockReport, isMockData: true };
    }

    const resolved =
      period === 'custom'
        ? resolveCustomReportPeriod(customRange ?? resolveReportPeriod('this_month').current)
        : resolveReportPeriod(period);
    const { startDate, endDate } = resolved.current;
    const { startDate: prevStartDate, endDate: prevEndDate } = resolved.previous;

    const [
      summary,
      prevSummary,
      monthlyRevenueSeries,
      monthlyRegistrationsSeries,
      prevMonthlyRegistrationsSeries,
      dailyRevenueSeries,
      dailyRegistrationsSeries,
      byPackage,
      byPaymentMethod,
      classOccupancy,
    ] = await Promise.all([
      reportsApi.getRevenueSummary(startDate, endDate, signal),
      reportsApi.getRevenueSummary(prevStartDate, prevEndDate, signal),
      reportsApi.getRevenueSeries(startDate, endDate, 'MONTH', signal),
      reportsApi.getRegistrationsSeries(startDate, endDate, 'MONTH', signal),
      reportsApi.getRegistrationsSeries(prevStartDate, prevEndDate, 'MONTH', signal),
      reportsApi.getRevenueSeries(startDate, endDate, 'DAY', signal),
      reportsApi.getRegistrationsSeries(startDate, endDate, 'DAY', signal),
      reportsApi.getRevenueByPackage(startDate, endDate, signal),
      reportsApi.getRevenueByPaymentMethod(startDate, endDate, signal),
      reportsApi.getClassOccupancy(startDate, endDate, signal),
    ]);

    const revenueGrowthPct = computeGrowthPct(summary.paidRevenue, prevSummary.paidRevenue);
    // BE activeMembers là snapshot tài khoản ACTIVE hiện tại (không lọc theo startDate/endDate),
    // nên tăng trưởng hội viên phải tính từ tổng hội viên mới (registrations/series) của kỳ hiện tại so với kỳ trước.
    const currentNewMembers = monthlyRegistrationsSeries.reduce(
      (sum, item) => sum + (Number(item.newMembers) || 0),
      0,
    );
    const currentNewSubscriptions = monthlyRegistrationsSeries.reduce(
      (sum, item) => sum + (Number(item.newSubscriptions) || 0),
      0,
    );
    const prevNewMembers = prevMonthlyRegistrationsSeries.reduce(
      (sum, item) => sum + (Number(item.newMembers) || 0),
      0,
    );
    const activeMembersGrowthPct = computeGrowthPct(currentNewMembers, prevNewMembers);
    const { slices, totalTransactions } = mapPackageDistribution(byPackage);
    const { enrollments, overallOccupancyRatePct, totalSessions } =
      mapClassEnrollments(classOccupancy);

    return {
      period,
      periodLabel: resolved.periodLabel,
      dateRangeLabel: resolved.dateRangeLabel,
      kpi: {
        totalActiveMembers: summary.activeMembers,
        activeMembersGrowthPct,
        newMembersInPeriod: currentNewMembers,
        newSubscriptionsInPeriod: currentNewSubscriptions,
        monthlyRevenueVnd: summary.paidRevenue,
        revenueGrowthPct,
        paidTransactions: summary.paidTransactions,
        confirmedBookings: summary.confirmedBookings,
        classOccupancyRatePct: overallOccupancyRatePct,
        activeClassesToday: totalSessions,
        sessionsLabel: 'Buổi học trong kỳ',
        sessionsUnit: `${new Intl.NumberFormat('vi-VN').format(summary.confirmedBookings)} lượt đặt`,
      },
      revenueSeries: {
        monthly: mergeRevenueAndRegistrationSeries(
          monthlyRevenueSeries,
          monthlyRegistrationsSeries,
          'MONTH',
        ),
        weekly: mergeRevenueAndRegistrationSeries(
          dailyRevenueSeries,
          dailyRegistrationsSeries,
          'DAY',
        ),
      },
      seriesFootnote: {
        monthly: 'Tổng hợp doanh thu & hội viên mới theo từng tháng trong kỳ',
        weekly: 'Tổng hợp doanh thu & hội viên mới theo từng ngày trong kỳ',
      },
      granularityLabels: {
        monthly: 'Theo tháng',
        weekly: 'Theo ngày',
      },
      revenueComparisonText: formatComparisonText(revenueGrowthPct, resolved.comparisonTargetLabel),
      membershipDistribution: slices,
      totalMembersInDistribution: totalTransactions,
      distributionUnitLabel: 'giao dịch',
      revenueByPaymentMethod: mapPaymentMethods(byPaymentMethod),
      classEnrollments: enrollments,
      totalScheduledClassesToday: totalSessions,
      isMockData: false,
    };
  },
};
