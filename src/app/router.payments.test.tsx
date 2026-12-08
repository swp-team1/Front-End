import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { matchRoutes, MemoryRouter, useRoutes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { router } from '@/app/router';
import { useAuthStore } from '@/features/auth/store/authStore';
import { paymentsApi } from '@/features/payments/api/paymentsApi';
import { AccountStatus, UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

function AppRoutes() {
  return useRoutes(router.routes);
}

function renderAt(path: string, role?: UserRole) {
  if (role) {
    useAuthStore.getState().setSession({
      accessToken: 'access-fixture',
      refreshToken: 'refresh-fixture',
      tokenType: 'Bearer',
      expiresInSeconds: 900,
      user: {
        id: 4,
        email: 'fixture@example.test',
        fullName: 'Route test fixture',
        role,
        accountStatus: AccountStatus.ACTIVE,
      },
    });
  }

  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const memberOnlyRoutes = [
  '/payments/checkout/9001',
  '/payments/return?paymentId=9001',
  '/payments/cancel?paymentId=9001',
];

describe('các route thanh toán ở chế độ API thật', () => {
  beforeEach(() => useAuthStore.getState().clearSession());
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['/payments', ROUTES.PAYMENTS],
    ['/payments/checkout/9001', ROUTES.PAYMENT_CHECKOUT],
    ['/payments/return?paymentId=9001', ROUTES.PAYMENT_RETURN],
    ['/payments/cancel?paymentId=9001', ROUTES.PAYMENT_CANCEL],
    [ROUTES.USERS, ROUTES.USERS],
  ])('phân giải %s đúng route', (url, route) => {
    expect(matchRoutes(router.routes, url)?.at(-1)?.route.path).toBe(route);
  });

  it.each([UserRole.MANAGER, UserRole.RECEPTIONIST])(
    '%s thấy thông báo chưa tích hợp ở trang thanh toán',
    async (role) => {
      const list = vi.spyOn(paymentsApi, 'list');
      const listMine = vi.spyOn(paymentsApi, 'listMyRealPayments');
      renderAt(ROUTES.PAYMENTS, role);
      expect(
        await screen.findByRole('heading', { name: 'Thanh toán chưa khả dụng' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('table')).toBeNull();
      expect(screen.queryByLabelText('Phương thức')).toBeNull();
      expect(screen.queryByText(/Đang dùng dữ liệu mock/)).toBeNull();
      expect(list).not.toHaveBeenCalled();
      expect(listMine).not.toHaveBeenCalled();
    },
  );

  it('Member ở /payments gọi API đọc thật Phase 1 và không hiện thông báo mock', async () => {
    const listMyRealPayments = vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([]);
    const listMySubscriptions = vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([]);
    const listMyInvoices = vi.spyOn(paymentsApi, 'listMyInvoices').mockResolvedValue([]);
    const mockListMine = vi.spyOn(paymentsApi, 'listMine');

    renderAt(ROUTES.PAYMENTS, UserRole.MEMBER);

    expect(
      await screen.findByRole('heading', { name: 'Thanh toán của tôi', level: 1 }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Bạn chưa có thanh toán nào.')).toBeInTheDocument();
    expect(await screen.findByText('Bạn chưa có hóa đơn nào.')).toBeInTheDocument();
    expect(screen.queryByText(/Đang dùng dữ liệu mock/)).toBeNull();
    expect(listMyRealPayments).toHaveBeenCalledTimes(1);
    expect(listMySubscriptions).toHaveBeenCalledTimes(1);
    expect(listMyInvoices).toHaveBeenCalledTimes(1);
    expect(mockListMine).not.toHaveBeenCalled();
  });

  it.each(memberOnlyRoutes)(
    'Member vào %s mà không tải mock hoặc hiện nút mô phỏng',
    async (url) => {
      const getCheckout = vi.spyOn(paymentsApi, 'getCheckout');
      const getById = vi.spyOn(paymentsApi, 'getById');
      renderAt(url, UserRole.MEMBER);
      expect(
        await screen.findByText('Giao diện thanh toán chưa tích hợp API.'),
      ).toBeInTheDocument();
      expect(screen.queryByText(/Công cụ mock|VietQR/)).toBeNull();
      expect(screen.queryByRole('button', { name: /Giả lập|Hủy thanh toán/ })).toBeNull();
      expect(getCheckout).not.toHaveBeenCalled();
      expect(getById).not.toHaveBeenCalled();
    },
  );

  const restricted = [UserRole.MANAGER, UserRole.RECEPTIONIST, UserRole.COACH].flatMap((role) =>
    memberOnlyRoutes.map((url) => [role, url] as const),
  );
  it.each(restricted)('%s bị chặn ở %s', async (role, url) => {
    renderAt(url, role);
    expect(await screen.findByRole('heading', { name: /403/ })).toBeInTheDocument();
  });

  it('chặn Coach ở trang danh sách thanh toán', async () => {
    renderAt(ROUTES.PAYMENTS, UserRole.COACH);
    expect(await screen.findByRole('heading', { name: /403/ })).toBeInTheDocument();
  });

  it('yêu cầu đăng nhập trước khi truy cập checkout', async () => {
    renderAt('/payments/checkout/9001');
    expect(await screen.findByRole('button', { name: 'Đăng nhập' })).toBeInTheDocument();
  });
});
