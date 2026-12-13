import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import type { AxiosResponse } from 'axios';
import { AccountStatus, UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { httpClient } from '@/shared/api/httpClient';
import { ApiClientError } from '@/shared/types/api';
import { router } from '@/app/router';
import { useAuthStore } from '@/features/auth/store/authStore';
import {
  reportsApi,
  resolveCustomReportPeriod,
  resolveReportPeriod,
  validateCustomReportRange,
} from '@/features/reports/api/reportsApi';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

function RealModeRoutes() {
  return useRoutes(router.routes);
}

function okResponse<T>(data: T): AxiosResponse<{ code: number; message: string; data: T }> {
  return {
    data: { code: 200, message: 'Success', data },
    status: 200,
    statusText: 'OK',
    headers: {},
    config: {} as AxiosResponse['config'],
  };
}

function mockAllReportEndpoints() {
  return vi.spyOn(httpClient, 'get').mockImplementation(async (url, config) => {
    const params = (config?.params ?? {}) as Record<string, string>;

    if (url === '/api/v1/reports/revenue') {
      const isPrevMonth = params.startDate?.endsWith('-11-01') || params.startDate?.endsWith('-03-01');
      if (isPrevMonth) {
        return okResponse({
          startDate: params.startDate,
          endDate: params.endDate,
          currency: 'VND',
          paidRevenue: 40000000,
          paidTransactions: 25,
          // BE luôn trả snapshot tài khoản ACTIVE hiện tại cho mọi khoảng ngày
          activeMembers: 120,
          confirmedBookings: 380,
        });
      }
      return okResponse({
        startDate: params.startDate,
        endDate: params.endDate,
        currency: 'VND',
        paidRevenue: 45000000,
        paidTransactions: 30,
        activeMembers: 120,
        confirmedBookings: 450,
      });
    }

    if (url === '/api/v1/reports/revenue/series') {
      if (params.granularity === 'MONTH') {
        return okResponse([{ period: '2026-04', revenue: 45000000, transactionCount: 30 }]);
      }
      return okResponse([
        { period: '2026-04-01', revenue: 3000000, transactionCount: 2 },
        { period: '2026-04-02', revenue: 4500000, transactionCount: 3 },
      ]);
    }

    if (url === '/api/v1/reports/registrations/series') {
      const isPrevMonth = params.startDate?.endsWith('-11-01') || params.startDate?.endsWith('-03-01');
      if (params.granularity === 'MONTH') {
        if (isPrevMonth) {
          return okResponse([{ period: '2026-03', newMembers: 15, newSubscriptions: 20 }]);
        }
        return okResponse([{ period: '2026-04', newMembers: 18, newSubscriptions: 24 }]);
      }
      return okResponse([
        { period: '2026-04-01', newMembers: 5, newSubscriptions: 7 },
        { period: '2026-04-02', newMembers: 4, newSubscriptions: 6 },
      ]);
    }

    if (url === '/api/v1/reports/revenue/by-package') {
      return okResponse([
        { packageId: 1, packageName: 'Gói VIP 3 Tháng', transactionCount: 15, revenue: 22500000 },
        { packageId: 2, packageName: 'Gói Cơ bản 1 Tháng', transactionCount: 15, revenue: 22500000 },
      ]);
    }

    if (url === '/api/v1/reports/revenue/by-payment-method') {
      return okResponse([
        { paymentMethod: 'ONLINE', transactionCount: 20, revenue: 30000000 },
        { paymentMethod: 'CASH', transactionCount: 10, revenue: 15000000 },
      ]);
    }

    if (url === '/api/v1/reports/classes/occupancy') {
      return okResponse([
        {
          sportClassId: 3,
          sportClassName: 'Yoga Cơ Bản',
          sessionCount: 12,
          totalCapacity: 240,
          totalBookings: 192,
          occupancyRatePercent: 80.0,
        },
      ]);
    }

    throw new Error(`Unexpected GET ${url}`);
  });
}

describe('reports real API integration (VITE_USE_MOCK=false)', () => {
  beforeEach(() => {
    useAuthStore.getState().setSession({
      accessToken: 'real-access',
      refreshToken: 'real-refresh',
      tokenType: 'Bearer',
      expiresInSeconds: 900,
      user: {
        id: 1,
        email: 'manager@sportcenter.vn',
        fullName: 'Quản lý',
        role: UserRole.MANAGER,
        accountStatus: AccountStatus.ACTIVE,
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('tính đúng khoảng ngày hiện tại và kỳ trước cho tháng, quý, năm', () => {
    const janDate = new Date('2026-01-15T10:00:00+07:00');
    const monthRange = resolveReportPeriod('this_month', janDate);
    expect(monthRange.current).toEqual({ startDate: '2026-01-01', endDate: '2026-01-31' });
    expect(monthRange.previous).toEqual({ startDate: '2025-12-01', endDate: '2025-12-31' });

    const quarterRange = resolveReportPeriod('this_quarter', janDate);
    expect(quarterRange.current).toEqual({ startDate: '2026-01-01', endDate: '2026-03-31' });
    expect(quarterRange.previous).toEqual({ startDate: '2025-10-01', endDate: '2025-12-31' });

    const yearRange = resolveReportPeriod('this_year', janDate);
    expect(yearRange.current).toEqual({ startDate: '2026-01-01', endDate: '2026-12-31' });
    expect(yearRange.previous).toEqual({ startDate: '2025-01-01', endDate: '2025-12-31' });

    expect(validateCustomReportRange({ startDate: '2026-04-01', endDate: '2026-04-14' })).toBeNull();
    expect(validateCustomReportRange({ startDate: '2026-04-15', endDate: '2026-04-14' })).toMatch(
      /lớn hơn hoặc bằng/i,
    );
    expect(validateCustomReportRange({ startDate: '2025-01-01', endDate: '2026-01-05' })).toMatch(
      /366 ngày/i,
    );

    const customResolved = resolveCustomReportPeriod({
      startDate: '2026-04-01',
      endDate: '2026-04-14',
    });
    expect(customResolved.current).toEqual({ startDate: '2026-04-01', endDate: '2026-04-14' });
    expect(customResolved.previous).toEqual({ startDate: '2026-03-18', endDate: '2026-03-31' });
  });

  it('gọi đầy đủ 6 endpoint /api/v1/reports/** và ánh xạ đúng KPI + biểu đồ + bảng', async () => {
    const getSpy = mockAllReportEndpoints();

    const report = await reportsApi.getOverview('this_month');

    expect(report.isMockData).toBe(false);
    expect(report.kpi.totalActiveMembers).toBe(120);
    expect(report.kpi.monthlyRevenueVnd).toBe(45000000);
    expect(report.kpi.paidTransactions).toBe(30);
    expect(report.kpi.confirmedBookings).toBe(450);
    expect(report.kpi.classOccupancyRatePct).toBe(80);
    expect(report.kpi.activeClassesToday).toBe(12);
    expect(report.kpi.revenueGrowthPct).toBe(12.5);
    expect(report.kpi.newMembersInPeriod).toBe(18);
    expect(report.kpi.newSubscriptionsInPeriod).toBe(24);
    expect(report.kpi.activeMembersGrowthPct).toBe(20);

    expect(report.revenueSeries.monthly).toEqual([
      { label: 'T4/2026', revenueVnd: 45000000, newSignups: 18, newSubscriptions: 24 },
    ]);
    expect(report.revenueSeries.weekly).toEqual([
      { label: '01/04', revenueVnd: 3000000, newSignups: 5, newSubscriptions: 7 },
      { label: '02/04', revenueVnd: 4500000, newSignups: 4, newSubscriptions: 6 },
    ]);

    expect(report.membershipDistribution).toHaveLength(2);
    expect(report.membershipDistribution[0]).toMatchObject({
      id: '1',
      name: 'Gói VIP 3 Tháng',
      membersCount: 15,
      percentage: 50,
    });

    expect(report.revenueByPaymentMethod).toEqual([
      { paymentMethod: 'ONLINE', transactionCount: 20, revenueVnd: 30000000, percentage: 67 },
      { paymentMethod: 'CASH', transactionCount: 10, revenueVnd: 15000000, percentage: 33 },
    ]);

    expect(report.classEnrollments).toEqual([
      expect.objectContaining({
        id: 3,
        className: 'Yoga Cơ Bản',
        sessionCount: 12,
        enrolled: 192,
        capacity: 240,
        occupancyRatePercent: 80,
        status: 'OPEN',
      }),
    ]);

    const calledUrls = getSpy.mock.calls.map(([url]) => url);
    expect(calledUrls).toContain('/api/v1/reports/revenue');
    expect(calledUrls).toContain('/api/v1/reports/revenue/series');
    expect(calledUrls).toContain('/api/v1/reports/registrations/series');
    expect(calledUrls).toContain('/api/v1/reports/revenue/by-package');
    expect(calledUrls).toContain('/api/v1/reports/revenue/by-payment-method');
    expect(calledUrls).toContain('/api/v1/reports/classes/occupancy');
  });

  it('render trang Báo cáo & Thống kê với dữ liệu thật tại /reports và không gắn nhãn Mock UI', async () => {
    mockAllReportEndpoints();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[ROUTES.REPORTS]}>
          <RealModeRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByRole('heading', { name: 'Tổng quan doanh thu' })).toBeInTheDocument();
    expect(screen.queryByText('Mock UI')).toBeNull();

    await waitFor(() => {
      expect(screen.getByText('120')).toBeInTheDocument();
    });
    expect(screen.getByText('Gói VIP 3 Tháng')).toBeInTheDocument();
    expect(screen.getByText(/\+24 gói đăng ký mới/i)).toBeInTheDocument();
    expect(screen.getByText(/30 giao dịch đã thanh toán/i)).toBeInTheDocument();
    expect(screen.getByText('Thanh toán trực tuyến')).toBeInTheDocument();
    expect(screen.getByText('Yoga Cơ Bản')).toBeInTheDocument();
    expect(screen.getByText('12 buổi')).toBeInTheDocument();
    expect(screen.getByText('Dữ liệu trực tiếp từ hệ thống')).toBeInTheDocument();
  });

  it('hiển thị thông báo lỗi khi API báo cáo thất bại', async () => {
    vi.spyOn(httpClient, 'get').mockRejectedValue(new ApiClientError(500, 'Lỗi máy chủ báo cáo'));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[ROUTES.REPORTS]}>
          <RealModeRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Lỗi máy chủ báo cáo')).toBeInTheDocument();
  });
});
