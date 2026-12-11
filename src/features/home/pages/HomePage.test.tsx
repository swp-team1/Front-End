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
import {
  CHRISTMAS_THEME_STORAGE_KEY,
  THEME_MODE_STORAGE_KEY,
  useThemeStore,
} from '@/shared/theme/themeStore';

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

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
}

describe('Public Homepage & Guest Routing', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
    });
    useAuthStore.getState().clearSession();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-holiday');
    useThemeStore.setState({ mode: 'system', christmas: false });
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
        name: 'Nâng nặng hơn hôm qua',
      }),
    ).toBeInTheDocument();

    expect(await screen.findByText('Gói Tháng Cơ bản')).toBeInTheDocument();
    expect(screen.getByText('Gói Quý Pro')).toBeInTheDocument();
    expect(screen.getByText('2 gói đang mở bán')).toBeInTheDocument();

    // Không hiển thị sidebar của Dashboard nội bộ
    expect(screen.queryByRole('link', { name: 'Hồ sơ cá nhân' })).not.toBeInTheDocument();

    // Giá "từ" ở hero lấy gói rẻ nhất BE trả về, không phải số viết sẵn
    expect(screen.getByText(/Gói từ/)).toHaveTextContent(/650\.000.*cho 30 ngày/);

    // Khách bấm chọn gói thì sang đăng ký
    expect(screen.getByRole('link', { name: 'Chọn gói: Gói Quý Pro' })).toHaveAttribute(
      'href',
      ROUTES.REGISTER,
    );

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

    expect(screen.queryByRole('link', { name: 'Đăng ký' })).not.toBeInTheDocument();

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

  it('trang chủ luôn tối; bật/tắt Giáng sinh thì lưu vào localStorage', async () => {
    const user = userEvent.setup();
    vi.spyOn(publicHomeApi, 'listActivePackages').mockResolvedValue([]);
    useThemeStore.setState({ mode: 'light' });

    renderAt(ROUTES.HOME);

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(document.documentElement).toHaveAttribute('data-holiday', 'none');
    expect(screen.queryByRole('group', { name: 'Giao diện' })).not.toBeInTheDocument();

    const christmasButton = screen.getByRole('button', { name: 'Giao diện Giáng sinh' });
    await user.click(christmasButton);
    expect(christmasButton).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement).toHaveAttribute('data-holiday', 'christmas');
    expect(window.localStorage.getItem(CHRISTMAS_THEME_STORAGE_KEY)).toBe('on');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Cuối năm vẫn lên tạ' }),
    ).toBeInTheDocument();

    await user.click(christmasButton);
    expect(document.documentElement).toHaveAttribute('data-holiday', 'none');
    expect(window.localStorage.getItem(CHRISTMAS_THEME_STORAGE_KEY)).toBe('off');
  });

  it('khu vực sau đăng nhập đổi được Sáng/Tối/Hệ thống, lưu lại và không dính Giáng sinh', async () => {
    const user = userEvent.setup();
    useThemeStore.setState({ christmas: true });
    useAuthStore.getState().switchDemoRole(UserRole.MEMBER);

    renderAt(ROUTES.NOTIFICATIONS);

    await user.click(await screen.findByRole('button', { name: 'Tối' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(document.documentElement).toHaveAttribute('data-holiday', 'none');
    expect(window.localStorage.getItem(THEME_MODE_STORAGE_KEY)).toBe('dark');

    await user.click(screen.getByRole('button', { name: 'Sáng' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(window.localStorage.getItem(THEME_MODE_STORAGE_KEY)).toBe('light');

    await user.click(screen.getByRole('button', { name: 'Hệ thống' }));
    expect(window.localStorage.getItem(THEME_MODE_STORAGE_KEY)).toBe('system');
  });

  it('cập nhật active state & smooth scroll khi bấm điều hướng section và đã bỏ khối CTA lặp cuối trang', async () => {
    const user = userEvent.setup();
    const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    vi.spyOn(publicHomeApi, 'listActivePackages').mockResolvedValue([]);

    renderAt(ROUTES.HOME);

    expect(
      screen.queryByText('Tạo tài khoản học viên để bắt đầu tập luyện tại SportCore'),
    ).not.toBeInTheDocument();

    const desktopNav = screen.getByRole('navigation', { name: 'Điều hướng trang chủ' });
    const packagesLink = desktopNav.querySelector('a[href="#goi-thanh-vien"]') as HTMLAnchorElement;
    expect(packagesLink).toBeTruthy();

    await user.click(packagesLink);
    expect(packagesLink).toHaveAttribute('data-active', 'true');
    expect(packagesLink).toHaveAttribute('aria-current', 'location');
    expect(scrollSpy).toHaveBeenCalled();
  });
});
