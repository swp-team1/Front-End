import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AxiosResponse } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/features/auth/store/authStore';
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage';
import { httpClient } from '@/shared/api/httpClient';
import { AccountStatus, UserRole } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { toDateKeyVN } from '@/shared/utils/format';
import { addDaysToDateKey, getMondayOfDateKey } from '@/shared/utils/week';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

const TODAY = toDateKeyVN();
const MONDAY = getMondayOfDateKey(TODAY);

const session = {
  id: 112,
  sportClassName: 'Zumba',
  coachName: 'Phạm Thùy Dương',
  substituteCoachName: null,
  roomName: 'Studio A',
  sessionDate: TODAY,
  startTime: '23:58:00',
  endTime: '23:59:00',
  capacity: 30,
  currentBookings: 12,
  status: 'SCHEDULED',
};
const subscriptions = [
  {
    id: 500,
    membershipPackageName: 'Gói Tháng Cơ bản',
    status: 'ACTIVE',
    price: 650_000,
    startDate: addDaysToDateKey(TODAY, -20),
    endDate: addDaysToDateKey(TODAY, 10),
    remainingSessions: 5,
  },
];
const page = <T,>(items: T[], totalElements = items.length) => ({
  items,
  page: 0,
  size: 5,
  totalElements,
  totalPages: 1,
  last: true,
});

/** Phản hồi theo đường dẫn. Đường dẫn không khai báo thì báo lỗi, để lộ API gọi ngoài dự kiến. */
const RESPONSES: Record<string, (params: Record<string, unknown>) => unknown> = {
  '/api/v1/class-sessions/weekly': () => [session],
  '/api/v1/class-sessions/112': () => session,
  '/api/v1/payments': ({ status }) =>
    status === 'PENDING'
      ? page(
          [
            {
              id: 9001,
              subscriptionId: 501,
              memberName: 'Trần Thu Hà',
              amount: 650_000,
              status,
              createdAt: '2026-12-11T03:00:00Z',
            },
          ],
          8,
        )
      : page([]),
  '/api/v1/support-requests': () => [],
  '/api/v1/reports/revenue': () => ({
    paidRevenue: 48_650_000,
    paidTransactions: 37,
    activeMembers: 214,
    confirmedBookings: 512,
  }),
  '/api/v1/reports/revenue/series': () => [{ period: TODAY, revenue: 48_650_000 }],
  '/api/v1/reports/classes/occupancy': () => [],
  '/api/v1/subscriptions/me': () => subscriptions,
  '/api/v1/subscriptions/members/4': () => subscriptions,
  '/api/v1/payments/me': () => [],
  '/api/v1/bookings/me': () => [
    {
      id: 700,
      classSessionId: 112,
      className: 'Zumba',
      sessionDate: TODAY,
      startTime: '23:58:00',
      endTime: '23:59:00',
      status: 'CONFIRMED',
    },
  ],
  '/api/v1/users': () =>
    page([{ id: 4, fullName: 'Phạm Văn Học Viên', email: 'hv@example.test', phone: '0901234567' }]),
};

function renderAs(
  role: UserRole,
  id: number,
  failing: string[] = [],
  overrides: typeof RESPONSES = {},
) {
  useAuthStore.getState().setSession({
    accessToken: 'access-fixture',
    refreshToken: 'refresh-fixture',
    tokenType: 'Bearer',
    expiresInSeconds: 900,
    user: {
      id,
      email: 'fixture@example.test',
      fullName: 'Người dùng thử',
      role,
      accountStatus: AccountStatus.ACTIVE,
    },
  });
  const get = vi.spyOn(httpClient, 'get').mockImplementation(async (url, config) => {
    const respond = overrides[url] ?? RESPONSES[url];
    if (!respond || failing.includes(url)) throw new ApiClientError(500, 'Máy chủ bận');
    return {
      data: {
        code: 200,
        message: 'OK',
        data: respond((config?.params ?? {}) as Record<string, unknown>),
      },
      status: 200,
    } as AxiosResponse;
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  const calls = () => get.mock.calls.map(([url, config]) => [url, config?.params] as const);
  return { calls, urls: () => [...new Set(calls().map(([url]) => url))].sort() };
}

const panel = (title: string) =>
  screen.getByRole('heading', { name: title }).closest('section') as HTMLElement;

describe('Trang tổng quan ở chế độ API thật', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useAuthStore.getState().clearSession();
  });

  it('Quản lý: doanh thu 14 ngày, việc cần xử lý và lớp hôm nay', async () => {
    const { calls } = renderAs(UserRole.MANAGER, 1);

    expect(await screen.findByText('48.650.000 ₫')).toBeInTheDocument();
    expect(await screen.findByText('8 khoản đang chờ thanh toán')).toBeInTheDocument();
    expect(await within(panel('Hôm nay')).findByText('12/30 chỗ')).toBeInTheDocument();
    expect(calls()).toContainEqual([
      '/api/v1/reports/revenue/series',
      { startDate: addDaysToDateKey(TODAY, -13), endDate: TODAY, granularity: 'DAY' },
    ]);
    expect(calls()).toContainEqual([
      '/api/v1/reports/classes/occupancy',
      { startDate: MONDAY, endDate: addDaysToDateKey(MONDAY, 6) },
    ]);
  });

  it('Quản lý: một API lỗi chỉ báo lỗi đúng khối đó', async () => {
    renderAs(UserRole.MANAGER, 1, ['/api/v1/reports/revenue']);

    expect(await screen.findByText('Máy chủ bận')).toBeInTheDocument();
    expect(await screen.findByText('8 khoản đang chờ thanh toán')).toBeInTheDocument();
    expect(await within(panel('Hôm nay')).findByText('Zumba')).toBeInTheDocument();
  });

  it('không mời thanh toán lại gói duy nhất đang đối soát', async () => {
    renderAs(UserRole.MEMBER, 4, [], {
      '/api/v1/subscriptions/me': () => [
        { ...subscriptions[0], id: 51, status: 'PENDING_PAYMENT' },
      ],
      '/api/v1/payments/me': () => [{ subscriptionId: 51, status: 'RECONCILIATION_REQUIRED' }],
    });
    expect(await screen.findByText(/Đang đối soát khoản chuyển khoản/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tiếp tục thanh toán' })).toBeNull();
  });

  it('khóa thanh toán nếu API trả đồng thời gói PT và gói nhóm chờ', async () => {
    renderAs(UserRole.MEMBER, 4, [], {
      '/api/v1/subscriptions/me': () => [
        {
          ...subscriptions[0],
          id: 51,
          status: 'PENDING_PAYMENT',
          membershipPackageName: 'PT 45',
          packageType: 'PERSONAL_TRAINING',
        },
        { ...subscriptions[0], id: 52, status: 'PENDING_PAYMENT' },
      ],
      '/api/v1/payments/me': () => [{ subscriptionId: 51, status: 'RECONCILIATION_REQUIRED' }],
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(/nhiều gói chờ/);
    expect(screen.queryByRole('link', { name: 'Tiếp tục thanh toán' })).toBeNull();
  });

  it('Học viên: chỉ gọi API của chính mình', async () => {
    const { urls } = renderAs(UserRole.MEMBER, 4);

    expect(await screen.findByText('Gói Tháng Cơ bản')).toBeInTheDocument();
    expect(await within(panel('Buổi tiếp theo')).findByText('Zumba')).toBeInTheDocument();
    await waitFor(() =>
      expect(urls()).toEqual([
        '/api/v1/bookings/me',
        '/api/v1/class-sessions/112',
        '/api/v1/payments/me',
        '/api/v1/subscriptions/me',
      ]),
    );
  });

  it('Học viên: không mời trả tiền khi API kiểm tra trạng thái giao dịch lỗi', async () => {
    renderAs(UserRole.MEMBER, 4, ['/api/v1/payments/me'], {
      '/api/v1/subscriptions/me': () => [
        { ...subscriptions[0], id: 501, status: 'PENDING_PAYMENT' },
      ],
    });

    expect(
      await screen.findByText('Chưa kiểm tra được trạng thái thanh toán.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tiếp tục thanh toán' })).not.toBeInTheDocument();
  });

  it('Huấn luyện viên: lọc lịch theo chính mình, không gọi API học viên', async () => {
    const { calls, urls } = renderAs(UserRole.COACH, 20);

    expect(await within(panel('Buổi bạn dạy hôm nay')).findByText('Zumba')).toBeInTheDocument();
    expect(screen.getByText('Chưa xem được danh sách học viên')).toBeInTheDocument();
    expect(urls()).toEqual(['/api/v1/class-sessions/weekly']);
    expect(calls()[0][1]).toEqual({ weekStart: MONDAY, coachId: 20 });
  });

  it('Lễ tân: tìm thành viên đang hoạt động, không gọi API báo cáo của Quản lý', async () => {
    const user = userEvent.setup();
    const { calls, urls } = renderAs(UserRole.RECEPTIONIST, 2);
    expect(await screen.findByText('Trần Thu Hà')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Tìm thành viên'), '  hv@example.test ');
    await user.click(screen.getByRole('button', { name: 'Tìm' }));

    expect(await screen.findByText('Phạm Văn Học Viên')).toBeInTheDocument();
    expect(await screen.findByText(/còn 5 buổi/)).toBeInTheDocument();
    expect(calls()).toContainEqual([
      '/api/v1/users',
      { role: 'MEMBER', status: 'ACTIVE', keyword: 'hv@example.test', page: 0, size: 5 },
    ]);
    expect(urls().filter((url) => url.includes('/reports/'))).toEqual([]);
  });
});
