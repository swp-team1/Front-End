import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserRole } from '@/shared/constants/enums';
import { useAuthStore } from '@/features/auth/store/authStore';
import { resetMockScheduleData } from '@/mocks/scheduleMock';
import { SchedulePage } from '@/features/schedule/pages/SchedulePage';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

function renderSchedulePage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SchedulePage />
    </QueryClientProvider>,
  );
}

describe('SchedulePage (role-based weekly schedule, sessions CRUD & rules)', () => {
  beforeEach(() => {
    resetMockScheduleData();
    useAuthStore.getState().switchDemoRole(UserRole.MANAGER);
  });

  it('MANAGER xem lịch tuần, mở modal tạo buổi học mới và chuyển sang tab Quy tắc lặp lịch học', async () => {
    const user = userEvent.setup();
    renderSchedulePage();

    expect(await screen.findByRole('heading', { name: 'Lịch học & Buổi học' })).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Morning Vinyasa Yoga' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Quy tắc lặp lịch học/i })).toBeInTheDocument();

    // Tạo buổi học đơn lẻ
    await user.click(screen.getByRole('button', { name: /Tạo buổi học/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Tạo buổi học' }));

    expect(await screen.findByText(/Đã tạo buổi học #/i)).toBeInTheDocument();

    // Chuyển sang tab Quy tắc lặp lịch học và sinh buổi học
    await user.click(screen.getByRole('tab', { name: /Quy tắc lặp lịch học/i }));
    expect(await screen.findByText('Quy tắc #5')).toBeInTheDocument();

    const generateButtons = screen.getAllByRole('button', { name: /Sinh buổi học/i });
    await user.click(generateButtons[0]);
    expect(
      await screen.findByRole('heading', { name: 'Sinh buổi học hàng loạt' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Xác nhận sinh buổi học/i }));

    expect(await screen.findByText(/Đã sinh \d+ buổi học cho lớp/i)).toBeInTheDocument();
  });

  it.each([UserRole.MEMBER, UserRole.COACH, UserRole.RECEPTIONIST])(
    'vai trò %s xem được lịch học tuần nhưng không thấy tab Quy tắc và nút CRUD của Manager',
    async (role) => {
      useAuthStore.getState().switchDemoRole(role);
      renderSchedulePage();

      expect(
        await screen.findByRole('heading', { name: 'Morning Vinyasa Yoga' }),
      ).toBeInTheDocument();

      expect(screen.queryByRole('tab', { name: /Quy tắc lặp lịch học/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /Tạo buổi học/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /Chỉnh sửa buổi học/i })).toBeNull();
    },
  );
});
