import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { NotificationType, UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { useAuthStore } from '@/features/auth/store/authStore';
import { notificationsApi } from '@/features/notifications/api/notificationsApi';
import { NotificationBell } from '@/features/notifications/components/NotificationBell';
import { notificationView, translateNotification } from '@/features/notifications/notificationView';
import { NotificationsPage } from '@/features/notifications/pages/NotificationsPage';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

afterEach(() => vi.restoreAllMocks());

describe('dịch và điều hướng', () => {
  it('dịch câu của BE, câu lạ giữ nguyên', () => {
    expect(
      translateNotification(
        'Class session rescheduled',
        'Yoga has been updated to 2026-12-20 18:00-19:30 in Studio 1.',
      ),
    ).toEqual({
      title: 'Buổi học đổi lịch',
      message: 'Yoga chuyển sang 18:00–19:30 ngày 20/12/2026 tại Studio 1.',
    });
    expect(
      translateNotification(
        'Payment confirmed',
        'Payment 7 has been confirmed. Your subscription starts on 2027-01-02.',
      ).message,
    ).toBe('Giao dịch #7 đã được xác nhận. Gói tập bắt đầu từ 02/01/2027.');
    expect(
      translateNotification(
        'Late online payment received',
        'A late SePay payment for subscription 12 was received after the payment was closed.',
      ),
    ).toEqual({
      title: 'Nhận tiền sau khi giao dịch đã đóng',
      message: expect.stringContaining('đăng ký #12'),
    });
    expect(
      translateNotification(
        'Legacy online payment requires reconciliation',
        'Payment 8 was pending when its gateway was replaced. Verify settlement before closing it.',
      ),
    ).toEqual({
      title: 'Cần đối soát giao dịch cổng cũ',
      message: expect.stringContaining('Giao dịch #8'),
    });
    expect(
      translateNotification(
        'Online payment requires reconciliation',
        'Payment 9 has no supported gateway. Verify its settlement before closing it.',
      ).message,
    ).toContain('Giao dịch #9');
    expect(translateNotification('New title', 'Something new')).toEqual({
      title: 'New title',
      message: 'Something new',
    });
  });

  it('không dẫn Coach tới trang Coach không có quyền', () => {
    expect(notificationView(NotificationType.PAYMENT_FAILED, UserRole.MEMBER).to).toBe(
      ROUTES.PAYMENTS,
    );
    expect(notificationView(NotificationType.PAYMENT_FAILED, UserRole.COACH).to).toBeNull();
    expect(notificationView(NotificationType.CLASS_CANCELLED, UserRole.COACH).to).toBe(
      ROUTES.SCHEDULE,
    );
  });
});

it('chuông đếm số chưa đọc và về 0 sau khi đọc hết', async () => {
  useAuthStore.getState().switchDemoRole(UserRole.MEMBER);
  const userId = useAuthStore.getState().user!.id;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <NotificationBell userId={userId} />
        <NotificationsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(await screen.findByRole('link', { name: 'Thông báo, 2 chưa đọc' })).toBeInTheDocument();

  await userEvent.click((await screen.findAllByRole('button', { name: 'Đánh dấu đã đọc' }))[0]);
  expect(await screen.findByRole('link', { name: 'Thông báo, 1 chưa đọc' })).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: 'Đọc tất cả' }));
  expect(await screen.findByRole('link', { name: 'Thông báo' })).toBeInTheDocument();

  await userEvent.click(screen.getByRole('tab', { name: /Chưa đọc/ }));
  expect(await screen.findByText('Bạn đã đọc hết thông báo')).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Đọc tất cả' })).toBeDisabled());
});

it('hiện lỗi tại thông báo khi đánh dấu đã đọc thất bại trước khi mở lịch', async () => {
  useAuthStore.getState().switchDemoRole(UserRole.COACH);
  const item = {
    id: 3,
    type: NotificationType.CLASS_RESCHEDULED,
    title: 'Buổi học đổi lịch',
    message: 'Yoga chuyển sang 18:00.',
    read: false,
    createdAt: '2026-12-11T02:00:00Z',
    readAt: null,
  };
  vi.spyOn(notificationsApi, 'list').mockResolvedValue([item]);
  vi.spyOn(notificationsApi, 'unreadCount').mockResolvedValue(1);
  const markRead = vi
    .spyOn(notificationsApi, 'markRead')
    .mockRejectedValueOnce(new ApiClientError(500, 'Không cập nhật được thông báo.'))
    .mockResolvedValueOnce({ ...item, read: true, readAt: '2026-12-11T03:00:00Z' });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[ROUTES.NOTIFICATIONS]}>
        <Routes>
          <Route path={ROUTES.NOTIFICATIONS} element={<NotificationsPage />} />
          <Route path={ROUTES.SCHEDULE} element={<h1>Lịch lớp</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  const schedule = await screen.findByRole('link', { name: 'Xem lịch học' });
  await userEvent.click(schedule);
  expect(await screen.findByRole('alert')).toHaveTextContent('Không cập nhật được thông báo.');
  expect(screen.queryByRole('heading', { name: 'Lịch lớp' })).not.toBeInTheDocument();
  await userEvent.click(schedule);
  expect(await screen.findByRole('heading', { name: 'Lịch lớp' })).toBeInTheDocument();
  expect(markRead).toHaveBeenCalledTimes(2);
});
