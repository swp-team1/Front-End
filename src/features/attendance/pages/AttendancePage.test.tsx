import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AttendanceStatus, BookingStatus, UserRole } from '@/shared/constants/enums';
import { attendanceApi } from '@/features/attendance/api/attendanceApi';
import { useAuthStore } from '@/features/auth/store/authStore';
import { resetAttendanceMock } from '@/mocks/attendanceMock';
import { AttendancePage } from '@/features/attendance/pages/AttendancePage';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

function renderAs(role: UserRole) {
  useAuthStore.getState().switchDemoRole(role);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AttendancePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AttendancePage', () => {
  beforeEach(resetAttendanceMock);
  afterEach(() => vi.restoreAllMocks());

  it('hiện bản ghi vắng theo API và không cộng vào số có mặt', async () => {
    vi.spyOn(attendanceApi, 'listStudents').mockResolvedValue([
      {
        bookingId: 9,
        memberId: 123,
        memberName: 'Hội viên có bản ghi vắng',
        memberEmail: null,
        memberPhone: null,
        bookingStatus: BookingStatus.CONFIRMED,
        bookedAt: '2026-12-10T01:00:00Z',
        attendanceStatus: AttendanceStatus.ABSENT,
        checkedAt: null,
      },
    ]);
    renderAs(UserRole.COACH);
    expect(await screen.findByText('Vắng')).toBeVisible();
    expect(await screen.findByText('0/1 có mặt')).toBeVisible();
    expect(screen.queryByRole('button', { name: /vắng/ })).not.toBeInTheDocument();
  });

  it('Lễ tân thấy cả lớp và ghi một người có mặt', async () => {
    renderAs(UserRole.RECEPTIONIST);
    await userEvent.click(await screen.findByRole('button', { name: /Yoga phục hồi/ }));
    await userEvent.click(
      await screen.findByRole('button', { name: 'Ghi Trần Minh Khang có mặt' }),
    );
    expect(await screen.findByText('Đã ghi Trần Minh Khang có mặt.')).toBeInTheDocument();
    expect(await screen.findByText('1/4 có mặt')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ghi Trần Minh Khang có mặt' }),
    ).not.toBeInTheDocument();
  });

  it('Coach chỉ thấy buổi mình dạy, thấy danh sách học viên và ghi vắng sau khi xác nhận', async () => {
    renderAs(UserRole.COACH);
    expect(await screen.findByRole('button', { name: /Functional Strength/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Yoga phục hồi/ })).not.toBeInTheDocument();
    expect(await screen.findByText('Nguyễn Thảo Linh')).toBeInTheDocument();
    // FR-27: số điện thoại và mục tiêu tập luyện hiện cùng tên học viên.
    expect(screen.getByText(/0901000101/)).toBeInTheDocument();
    expect(screen.getByText(/Mục tiêu: Cải thiện độ dẻo dai cột sống/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Ghi Nguyễn Thảo Linh vắng' }));
    // Chưa gọi API cho tới khi xác nhận; "Thôi" quay lại hai nút.
    await userEvent.click(screen.getByRole('button', { name: 'Thôi' }));
    expect(screen.getByRole('button', { name: 'Ghi Nguyễn Thảo Linh vắng' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Ghi Nguyễn Thảo Linh vắng' }));
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận vắng' }));
    expect(await screen.findByText('Đã ghi Nguyễn Thảo Linh vắng.')).toBeInTheDocument();
    expect(await screen.findByText('0/4 có mặt')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ghi Nguyễn Thảo Linh có mặt' }),
    ).not.toBeInTheDocument();
  });

  it('Manager xem được mọi buổi trong ngày', async () => {
    renderAs(UserRole.MANAGER);
    expect(await screen.findByRole('button', { name: /Functional Strength/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Yoga phục hồi/ })).toBeInTheDocument();
  });

  it('Học viên chỉ xem lịch sử của mình', async () => {
    renderAs(UserRole.MEMBER);
    expect(await screen.findByText('Các buổi đã qua')).toBeInTheDocument();
    expect(screen.getAllByText('Có mặt').length).toBe(10);
    expect(screen.getByText('Chưa ghi nhận')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /có mặt/ })).not.toBeInTheDocument();
  });
});
