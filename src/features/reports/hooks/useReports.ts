import { useQuery } from '@tanstack/react-query';
import { reportsApi } from '@/features/reports/api/reportsApi';
import type { ReportPeriod } from '@/features/reports/types';

export const reportKeys = {
  all: ['reports'] as const,
  overview: (period: ReportPeriod) => [...reportKeys.all, 'overview', period] as const,
};

export function useManagerAnalyticsReport(period: ReportPeriod) {
  return useQuery({
    staleTime: 0,
    queryKey: reportKeys.overview(period),
    queryFn: ({ signal }) => reportsApi.getOverview(period, signal),
  });
}
