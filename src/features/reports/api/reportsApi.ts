import { unwrapApiResponse } from '@/shared/api/httpClient';
import { mockFetchManagerAnalyticsReport } from '@/mocks/reportsMock';
import type { ManagerAnalyticsReport, ReportPeriod } from '@/features/reports/types';

export const reportsApi = {
  // Hiện tại BE chưa có API cho Báo cáo & Thống kê (Flow 3 - MANAGER).
  // Luôn dùng mock data qua ApiResponse<T> để sẵn sàng thay thế bằng httpClient.get('/api/v1/reports/overview') sau này.
  async getOverview(period: ReportPeriod): Promise<ManagerAnalyticsReport> {
    return unwrapApiResponse(await mockFetchManagerAnalyticsReport(period));
  },
};
