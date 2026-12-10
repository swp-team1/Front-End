import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation, useRoutes } from 'react-router-dom';
import { router } from '@/app/router';
import { UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { useAuthStore } from '@/features/auth/store/authStore';
import { publicHomeApi } from '@/features/home/api/publicHomeApi';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

function TestApp() {
  const element = useRoutes(router.routes);
  const { pathname } = useLocation();
  return (
    <>
      <output aria-label="Current path">{pathname}</output>
      {element}
    </>
  );
}

function renderAt(path: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <TestApp />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Public Homepage & Guest Routing', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.getState().clearSession();
  });

  it('cho phép Guest truy cập trang chủ / không cần đăng nhập, hiển thị gói tập và điều hướng đăng ký/đăng nhập', async () => {
    const user = userEvent.setup();
    vi.spyOn(publicHomeApi, 'listActivePackages').mockResolvedValue([
      {
        id: 1,
        name: 'Gói Tháng Cơ bản',
        description: 'Khu gym và các lớp nhóm tiêu chuẩn.',
        price: 650_000,
        durationDays: 30,
        sessionLimit: null,
        isActive: true,
      },
      {
        id: 2,
        name: 'Gói Quý Pro',
        description: 'Toàn bộ lớp nhóm và ưu tiên giờ vàng.',
        price: 1_750_000,
        durationDays: 90,
        sessionLimit: null,
        isActive: true,
      },
    ]);

    renderAt(ROUTES.HOME);

    expect(screen.getByLabelText('Current path')).toHaveTextContent(ROUTES.HOME);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Rèn luyện bài bản trong một không gian thể thao đồng bộ',
      }),
    ).toBeInTheDocument();

    expect(await screen.findByText('Gói Tháng Cơ bản')).toBeInTheDocument();
    expect(screen.getByText('Gói Quý Pro')).toBeInTheDocument();
    expect(screen.getByText('2 gói đang mở bán')).toBeInTheDocument();

    // Không hiển thị sidebar của Dashboard nội bộ
    expect(screen.queryByRole('link', { name: 'Hồ sơ cá nhân' })).not.toBeInTheDocument();

    // ProgressStepper phản ánh trạng thái Guest: bước 1 đang thực hiện, các bước sau sắp tới
    const stepperNav = screen.getByRole('navigation', { name: 'Quy trình tham gia tại SportCore' });
    const stepItems = stepperNav.querySelectorAll('li');
    expect(stepItems[0]).toHaveAttribute('data-step-status', 'current');
    expect(stepItems[1]).toHaveAttribute('data-step-status', 'upcoming');

    // Điều hướng sang /login từ thanh điều hướng công khai
    const loginLinks = screen.getAllByRole('link', { name: 'Đăng nhập' });
    await user.click(loginLinks[0]);
    expect(screen.getByLabelText('Current path')).toHaveTextContent(ROUTES.LOGIN);
  });

  it('hiển thị trạng thái lỗi trung thực và cho phép thử lại khi API gói tập thất bại, không giả dữ liệu', async () => {
    const user = userEvent.setup();
    const listSpy = vi
      .spyOn(publicHomeApi, 'listActivePackages')
      .mockRejectedValueOnce(new ApiClientError(503, 'Máy chủ tạm thời quá tải'))
      .mockResolvedValueOnce([]);

    renderAt(ROUTES.HOME);

    expect(await screen.findByRole('alert')).toHaveTextContent('Máy chủ tạm thời quá tải');
    expect(screen.queryByText(/Gói Tháng/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(
      await screen.findByText('Hiện chưa có gói thành viên nào đang mở bán'),
    ).toBeInTheDocument();
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it('phân biệt Homepage public với Dashboard Member khi người dùng đã đăng nhập', async () => {
    const user = userEvent.setup();
    vi.spyOn(publicHomeApi, 'listActivePackages').mockResolvedValue([]);
    useAuthStore.getState().switchDemoRole(UserRole.MEMBER);

    renderAt(ROUTES.HOME);

    expect(screen.getByLabelText('Current path')).toHaveTextContent(ROUTES.HOME);
    const dashboardLinks = screen.getAllByRole('link', { name: 'Vào bảng điều khiển' });
    expect(dashboardLinks.length).toBeGreaterThanOrEqual(1);

    const stepperNav = screen.getByRole('navigation', { name: 'Quy trình tham gia tại SportCore' });
    const stepItems = stepperNav.querySelectorAll('li');
    expect(stepItems[0]).toHaveAttribute('data-step-status', 'completed');
    expect(stepItems[1]).toHaveAttribute('data-step-status', 'current');

    await user.click(dashboardLinks[0]);
    expect(screen.getByLabelText('Current path')).toHaveTextContent(ROUTES.DASHBOARD);
  });

  it.each([ROUTES.DASHBOARD, ROUTES.MEMBERSHIPS, ROUTES.PAYMENTS, ROUTES.USERS])(
    'vẫn bảo vệ route nội bộ %s và chuyển Guest về /login (không hồi quy RBAC)',
    async (protectedPath) => {
      renderAt(protectedPath);
      expect(await screen.findByRole('button', { name: 'Đăng nhập' })).toBeInTheDocument();
      expect(screen.getByLabelText('Current path')).toHaveTextContent(ROUTES.LOGIN);
    },
  );
});
