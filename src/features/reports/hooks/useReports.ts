import { useQuery } from '@tanstack/react-query';
import { reportsApi } from '@/features/reports/api/reportsApi';
import type { CustomReportDateRange, ReportPeriod } from '@/features/reports/types';

export const reportKeys = {
  all: ['reports'] as const,
  overview: (period: ReportPeriod, customRange?: CustomReportDateRange) =>
    period === 'custom'
      ? ([...reportKeys.all, 'overview', period, customRange?.startDate, customRange?.endDate] as const)
      : ([...reportKeys.all, 'overview', period] as const),
};

export function useManagerAnalyticsReport(
  period: ReportPeriod,
  customRange?: CustomReportDateRange,
  enabled = true,
) {
  return useQuery({
    staleTime: 0,
    queryKey: reportKeys.overview(period, customRange),
    queryFn: ({ signal }) => reportsApi.getOverview(period, signal, customRange),
    enabled,
  });
}
