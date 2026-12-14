import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation, useRoutes } from 'react-router-dom';
import { router } from '@/app/router';
import { UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { useAuthStore } from '@/features/auth/store/authStore';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

function TestRoutes() {
  const element = useRoutes(router.routes);
  const { pathname } = useLocation();
  return (
    <>
      <output aria-label="Current path">{pathname}</output>
      {element}
    </>
  );
}

function renderRoute(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <TestRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('application route guards', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
  });

  it('holds protected content until a restored session has been verified', async () => {
    useAuthStore.getState().switchDemoRole(UserRole.MANAGER);
    useAuthStore.setState({ restoreStatus: 'checking' });
    renderRoute(ROUTES.USERS);

    expect(screen.getByText(/Đang khôi phục phiên đăng nhập/)).toHaveAttribute('role', 'status');
    expect(screen.queryByRole('link', { name: /^(Người dùng|Thành viên)$/ })).toBeNull();
  });

  it('offers retry or logout when verification fails', async () => {
    useAuthStore.getState().switchDemoRole(UserRole.MANAGER);
    useAuthStore.setState({ restoreStatus: 'failed' });
    renderRoute(ROUTES.USERS);

    expect(screen.getByRole('alert')).toHaveTextContent('Chưa xác minh được phiên');
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đăng xuất' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^(Người dùng|Thành viên)$/ })).toBeNull();
  });

  it('redirects unauthenticated users to login', async () => {
    renderRoute(ROUTES.DASHBOARD);
    expect(await screen.findByRole('button', { name: 'Đăng nhập' })).toBeInTheDocument();
    expect(screen.getByLabelText('Current path')).toHaveTextContent(ROUTES.LOGIN);
  });

  it.each([
    [UserRole.MANAGER, true, true],
    [UserRole.RECEPTIONIST, true, false],
    [UserRole.COACH, false, false],
    [UserRole.MEMBER, false, false],
  ])('applies the actual routes and menu to %s', async (role, canListUsers, canViewReports) => {
    useAuthStore.getState().switchDemoRole(role);
    renderRoute(ROUTES.USERS);

    if (canListUsers) {
      expect(
        await screen.findByRole('searchbox', { name: 'Tìm kiếm người dùng' }),
      ).toBeInTheDocument();
    } else {
      expect(await screen.findByRole('heading', { name: /403/ })).toBeInTheDocument();
    }
    expect(Boolean(screen.queryByRole('link', { name: /^(Người dùng|Thành viên)$/ }))).toBe(
      canListUsers,
    );
    expect(Boolean(screen.queryByRole('link', { name: 'Báo cáo' }))).toBe(canViewReports);
  });

  it.each([
    [UserRole.MANAGER, ROUTES.REPORTS, 'Tổng quan doanh thu'],
    [UserRole.RECEPTIONIST, ROUTES.REPORTS, /403/],
    [UserRole.RECEPTIONIST, ROUTES.SUPPORT, 'Danh sách yêu cầu hỗ trợ'],
    [UserRole.MANAGER, ROUTES.SUPPORT, 'Quản lý yêu cầu hỗ trợ'],
    [UserRole.COACH, ROUTES.SUPPORT, /403/],
    [UserRole.MEMBER, ROUTES.SUPPORT, 'Yêu cầu hỗ trợ của tôi'],
    [UserRole.COACH, ROUTES.AI_WORKOUT, 'Gợi ý bài tập'],
    [UserRole.MEMBER, ROUTES.AI_WORKOUT, /403/],
    [UserRole.MEMBER, ROUTES.AI_ASSISTANT, 'Trợ lý tập luyện'],
    [UserRole.COACH, ROUTES.AI_ASSISTANT, /403/],
    [UserRole.RECEPTIONIST, ROUTES.TRAINING, /403/],
  ])('applies role-specific direct navigation (%s %s)', async (role, route, heading) => {
    useAuthStore.getState().switchDemoRole(role);
    renderRoute(route);
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
  });
});
