import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { matchRoutes, MemoryRouter, useRoutes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appRoutes, router } from '@/app/router';
import { useAuthStore } from '@/features/auth/store/authStore';
import { paymentsApi } from '@/features/payments/api/paymentsApi';
import {
  AccountStatus,
  PaymentMethod,
  PaymentStatus,
  SubscriptionStatus,
  UserRole,
} from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

function AppRoutes() {
  return useRoutes(router.routes);
}

function renderAt(entry: string | { pathname: string; state?: unknown }, role?: UserRole) {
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
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const memberOnlyRoutes = [
  '/payments/subscriptions/501/checkout',
  '/payments/checkout/9001',
  '/payments/return?orderCode=9001',
  '/payments/cancel?orderCode=9001',
];

describe('các route thanh toán ở chế độ API thật', () => {
  beforeEach(() => useAuthStore.getState().clearSession());
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['/payments', ROUTES.PAYMENTS],
    ['/payments/subscriptions/501/checkout', ROUTES.PAYMENT_SUBSCRIPTION_CHECKOUT],
    ['/payments/checkout/9001', ROUTES.PAYMENT_CHECKOUT],
    ['/payments/return?orderCode=9001', ROUTES.PAYMENT_RETURN],
    ['/payments/cancel?orderCode=9001', ROUTES.PAYMENT_CANCEL],
    [ROUTES.USERS, ROUTES.USERS],
  ])('phân giải %s đúng route', (url, route) => {
    expect(matchRoutes(appRoutes, url)?.at(-1)?.route.path).toBe(route);
  });

  it.each([UserRole.MANAGER, UserRole.RECEPTIONIST])(
    '%s tải danh sách giao dịch qua API staff',
    async (role) => {
      const staffList = vi.spyOn(paymentsApi, 'listStaffPayments').mockResolvedValue({
        items: [],
        page: 0,
        size: 20,
        totalElements: 0,
        totalPages: 0,
        last: true,
      });
      const list = vi.spyOn(paymentsApi, 'list');
      const listMine = vi.spyOn(paymentsApi, 'listMyRealPayments');
      renderAt(ROUTES.PAYMENTS, role);
      expect(
        await screen.findByRole('heading', { name: 'Thanh toán & Hóa đơn', level: 1 }),
      ).toBeInTheDocument();
      expect(await screen.findByText('Trang này không có giao dịch phù hợp.')).toBeInTheDocument();
      expect(screen.getByLabelText('Phương thức')).toBeInTheDocument();
      expect(screen.queryByText(/Đang dùng dữ liệu mock/)).toBeNull();
      expect(staffList).toHaveBeenCalledExactlyOnceWith({}, 0, expect.any(AbortSignal));
      expect(list).not.toHaveBeenCalled();
      expect(listMine).not.toHaveBeenCalled();
    },
  );

  it('Member ở /payments gọi API đọc thật Phase 1 và không hiện thông báo mock', async () => {
    const staffList = vi.spyOn(paymentsApi, 'listStaffPayments');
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
    expect(staffList).not.toHaveBeenCalled();
  });

  it.each(memberOnlyRoutes)(
    'Member vào %s dùng API thật Phase 2, không tải mock hoặc hiện công cụ mô phỏng/nút hủy giả',
    async (url) => {
      const getCheckout = vi.spyOn(paymentsApi, 'getCheckout');
      const getById = vi.spyOn(paymentsApi, 'getById');
      vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([
        {
          id: 501,
          membershipPackageId: 10,
          membershipPackageName: 'Gói Quý Pro',
          status: SubscriptionStatus.PENDING_PAYMENT,
          price: 1_950_000,
          startDate: '2026-12-08',
          endDate: '2027-03-07',
          remainingSessions: null,
        },
      ]);
      vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([]);
      vi.spyOn(paymentsApi, 'getRealPaymentById').mockResolvedValue({
        id: 9001,
        subscriptionId: 501,
        memberId: 4,
        memberName: 'Nguyễn Minh Quân',
        amount: 1_950_000,
        method: PaymentMethod.ONLINE,
        status: PaymentStatus.PENDING,
        transactionReference: 'payos-link-9001',
        checkoutUrl: 'https://pay.payos.vn/web/payos-link-9001',
        paidAt: null,
        createdAt: '2026-12-08T04:00:00Z',
        expiresAt: null,
        cancelledAt: null,
        failureReason: null,
      });

      renderAt(url, UserRole.MEMBER);
      expect(await screen.findByText(/Gói Quý Pro/)).toBeInTheDocument();
      expect(screen.queryByText(/Công cụ mock|Minh họa vị trí mã VietQR|Hết hạn sau/)).toBeNull();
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

  it('BR29: Manager không bao giờ thấy form thu tiền tại quầy kể cả khi nhận handoff, chỉ Lễ tân thấy', async () => {
    vi.spyOn(paymentsApi, 'listStaffPayments').mockResolvedValue({
      items: [],
      page: 0,
      size: 20,
      totalElements: 0,
      totalPages: 0,
      last: true,
    });
    const handoffState = {
      from: 'memberships',
      memberId: 4,
      subscription: { id: 31, price: 500_000, status: 'PENDING_PAYMENT' },
    };

    const managerView = renderAt(
      { pathname: ROUTES.PAYMENTS, state: handoffState },
      UserRole.MANAGER,
    );
    expect(
      await screen.findByRole('heading', { name: 'Thanh toán & Hóa đơn', level: 1 }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Thu tại quầy' })).toBeNull();
    managerView.unmount();

    useAuthStore.getState().clearSession();
    vi.spyOn(paymentsApi, 'getCounterMember').mockResolvedValue({
      id: 4,
      fullName: 'Hội viên A',
      email: 'member@example.test',
      accountStatus: AccountStatus.ACTIVE,
    });
    vi.spyOn(paymentsApi, 'listCounterSubscriptions').mockResolvedValue([]);
    vi.spyOn(paymentsApi, 'listCounterMemberPayments').mockResolvedValue([]);
    renderAt({ pathname: ROUTES.PAYMENTS, state: handoffState }, UserRole.RECEPTIONIST);
    expect(await screen.findByRole('heading', { name: 'Thu tại quầy' })).toBeInTheDocument();
  });
});
