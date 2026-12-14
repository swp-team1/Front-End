import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { useAuthStore } from '@/features/auth/store/authStore';
import { RoleGuard } from '@/features/auth/components/RouteGuards';
import { ReportsAnalyticsPage } from '@/features/reports/pages/ReportsAnalyticsPage';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

function renderReportsWithGuard() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[ROUTES.REPORTS]}>
        <Routes>
          <Route
            path={ROUTES.REPORTS}
            element={
              <RoleGuard allowedRoles={[UserRole.MANAGER]}>
                <ReportsAnalyticsPage />
              </RoleGuard>
            }
          />
          <Route path={ROUTES.FORBIDDEN} element={<div>403 Forbidden</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ReportsAnalyticsPage (Manager only)', () => {
  beforeEach(() => {
    useAuthStore.getState().switchDemoRole(UserRole.MANAGER);
  });

  it('hiển thị đầy đủ KPI, biểu đồ và bảng tình trạng lớp học với dữ liệu Mock UI', async () => {
    renderReportsWithGuard();

    await waitFor(() => {
      expect(screen.getByText('Tổng hội viên hoạt động')).toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { name: 'Tổng quan doanh thu' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Doanh thu & đăng ký mới/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Phân bổ gói thành viên' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Tình trạng đăng ký lớp học' })).toBeInTheDocument();

    expect(screen.getByText('Bơi lội buổi sáng')).toBeInTheDocument();
    expect(screen.getByText('Power Yoga')).toBeInTheDocument();
    expect(screen.getByText('Cơ bản (Basic)')).toBeInTheDocument();
  });

  it('cập nhật dữ liệu khi đổi kỳ báo cáo và chế độ xem Theo tuần', async () => {
    const user = userEvent.setup();
    renderReportsWithGuard();

    await waitFor(() => {
      expect(screen.getByText('01/12 – 31/12/2026')).toBeInTheDocument();
    });

    await user.selectOptions(screen.getByLabelText('Chọn kỳ báo cáo'), 'this_quarter');
    await waitFor(() => {
      expect(screen.getByText('01/10 – 31/12/2026')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Theo tuần' }));
    expect(
      screen.getByText('Trung bình doanh thu & đăng ký theo ngày trong tuần'),
    ).toBeInTheDocument();
  });

  it('chặn các vai trò không phải MANAGER truy cập trang Báo cáo & Thống kê', () => {
    for (const role of [UserRole.COACH, UserRole.MEMBER, UserRole.RECEPTIONIST]) {
      useAuthStore.getState().switchDemoRole(role);
      const { unmount } = renderReportsWithGuard();
      expect(screen.getByText('403 Forbidden')).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Tổng quan doanh thu' })).not.toBeInTheDocument();
      unmount();
    }
  });
});
