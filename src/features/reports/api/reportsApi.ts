import { unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import { ApiClientError } from '@/shared/types/api';
import type { ManagerAnalyticsReport, ReportPeriod } from '@/features/reports/types';

export const reportsApi = {
  // Hiện tại BE chưa có API cho Báo cáo & Thống kê (Flow 3 - MANAGER).
  // Chỉ trả mock data khi USE_MOCK_API=true; ở chế độ API thật luôn từ chối 501 để không trộn mock.
  async getOverview(period: ReportPeriod): Promise<ManagerAnalyticsReport> {
    if (!USE_MOCK_API) {
      throw new ApiClientError(501, 'Chế độ API thật chưa tích hợp báo cáo.');
    }
    const { mockFetchManagerAnalyticsReport } = await import('@/mocks/reportsMock');
    return unwrapApiResponse(await mockFetchManagerAnalyticsReport(period));
  },
};
