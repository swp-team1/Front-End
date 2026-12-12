import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { router } from '@/app/router';
import { useAuthStore } from '@/features/auth/store/authStore';
import { membershipsApi } from '@/features/memberships/api/membershipsApi';
import { paymentsApi } from '@/features/payments/api/paymentsApi';
import { httpClient } from '@/shared/api/httpClient';
import { AccountStatus, SubscriptionStatus, UserRole } from '@/shared/constants/enums';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

const PENDING_SUBSCRIPTION = {
  id: 501,
  memberId: 4,
  memberName: 'Học viên thử',
  membershipPackageId: 10,
  membershipPackageName: 'Gói Quý Pro',
  status: SubscriptionStatus.PENDING_PAYMENT,
  price: 1_950_000,
  startDate: '2026-12-22',
  endDate: '2027-03-21',
  remainingSessions: null,
};
const CHECKOUT_URL = '/payments/subscriptions/501/checkout';
const DIALOG = { name: 'Thanh toán gói tập' };

function renderApp(url: string) {
  // router.routes đã có AppLayers ở gốc, giống hệt lúc chạy thật.
  const app = createMemoryRouter(router.routes, { initialEntries: [url] });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={app} />
    </QueryClientProvider>,
  );
  return app;
}

async function openFromMemberships() {
  const app = renderApp('/memberships');
  fireEvent.click(await screen.findByRole('button', { name: 'Tiếp tục thanh toán' }));
  await screen.findByRole('dialog', DIALOG);
  return app;
}

describe('cửa sổ thanh toán mở trên trang đang xem', () => {
  let post: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    useAuthStore.getState().setSession({
      accessToken: 'access-fixture',
      refreshToken: 'refresh-fixture',
      tokenType: 'Bearer',
      expiresInSeconds: 900,
      user: {
        id: 4,
        email: 'fixture@example.test',
        fullName: 'Học viên thử',
        role: UserRole.MEMBER,
        accountStatus: AccountStatus.ACTIVE,
      },
    });
    vi.spyOn(membershipsApi, 'listActivePackages').mockResolvedValue([]);
    vi.spyOn(membershipsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUBSCRIPTION]);
    vi.spyOn(paymentsApi, 'listMySubscriptions').mockResolvedValue([PENDING_SUBSCRIPTION]);
    vi.spyOn(paymentsApi, 'listMyRealPayments').mockResolvedValue([]);
    post = vi.spyOn(httpClient, 'post').mockRejectedValue(new Error('Không được gọi POST'));
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useAuthStore.getState().clearSession();
  });

  it('đổi URL sang checkout nhưng giữ trang cũ bên dưới', async () => {
    const app = await openFromMemberships();

    expect(app.state.location.pathname).toBe(CHECKOUT_URL);
    expect(screen.getByRole('dialog', DIALOG)).toBeInTheDocument();
    // hidden: trang nền bị hộp thoại che với trình đọc màn hình nhưng vẫn còn trong DOM.
    expect(
      screen.getByRole('heading', { name: 'Gói tập', level: 1, hidden: true }),
    ).toBeInTheDocument();
  });

  it('đóng rồi mở lại không tạo hoặc hủy giao dịch nào', async () => {
    const user = userEvent.setup();
    const app = await openFromMemberships();

    await user.click(screen.getByRole('button', { name: 'Đóng, giữ nguyên phiên thanh toán' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(app.state.location.pathname).toBe('/memberships');

    await user.click(screen.getByRole('button', { name: 'Tiếp tục thanh toán' }));
    expect(await screen.findByRole('dialog', DIALOG)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('phím Esc đóng cửa sổ và quay về trang cũ', async () => {
    const app = await openFromMemberships();

    // Trình duyệt phát sự kiện cancel khi bấm Esc trong <dialog>; jsdom không tự phát.
    fireEvent(screen.getByRole('dialog', DIALOG), new Event('cancel', { cancelable: true }));

    await waitFor(() => expect(app.state.location.pathname).toBe('/memberships'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it('nút Back đóng cửa sổ, Forward mở lại', async () => {
    const app = await openFromMemberships();

    await act(() => app.navigate(-1));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await act(() => app.navigate(1));
    expect(await screen.findByRole('dialog', DIALOG)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('vào thẳng link checkout thì hiện trang đầy đủ, không có cửa sổ', async () => {
    renderApp(CHECKOUT_URL);

    expect(await screen.findByText(/Gói Quý Pro/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('background ngoài danh sách hoặc là checkout không mở thêm một lớp', async () => {
    const app = renderApp('/memberships');
    await screen.findByRole('button', { name: 'Tiếp tục thanh toán' });

    for (const pathname of ['/users', CHECKOUT_URL]) {
      await act(() =>
        app.navigate(CHECKOUT_URL, {
          state: { background: { pathname, search: '', hash: '', key: 'invalid-origin' } },
        }),
      );
      expect(await screen.findByText(/Gói Quý Pro/)).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(app.state.location.pathname).toBe(CHECKOUT_URL);
    }

    await act(() => app.navigate('/users'));
    expect(await screen.findByRole('heading', { name: /403/ })).toBeInTheDocument();
  });
});
