import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { AccountStatus, UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { router } from '@/app/router';
import { useAuthStore } from '@/features/auth/store/authStore';
import { reportsApi } from '@/features/reports/api/reportsApi';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

function RealModeRoutes() {
  return useRoutes(router.routes);
}

describe('reports real API isolation (VITE_USE_MOCK=false)', () => {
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

  it('từ chối trả dữ liệu mock ở reportsApi.getOverview với mã 501 khi chạy API thật', async () => {
    const error = await reportsApi.getOverview('this_month').catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiClientError);
    expect((error as ApiClientError).code).toBe(501);
  });

  it('hiển thị màn hình chưa tích hợp ở /reports và không render dữ liệu báo cáo mock', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[ROUTES.REPORTS]}>
          <RealModeRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Báo cáo & Thống kê doanh thu' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Chế độ API thật chưa tích hợp báo cáo.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Tổng quan doanh thu' })).toBeNull();
    expect(screen.queryByText('Bơi lội buổi sáng')).toBeNull();
  });
});
