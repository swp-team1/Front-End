import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AttendanceStatus, UserRole } from '@/shared/constants/enums';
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
    vi.spyOn(attendanceApi, 'listForSession').mockResolvedValue([
      {
        id: 123,
        classSessionId: 1,
        sessionDate: '2026-12-12',
        startTime: '09:00:00',
        memberId: 123,
        memberName: 'Hội viên có bản ghi vắng',
        status: AttendanceStatus.ABSENT,
        checkedAt: null,
      },
    ]);
    renderAs(UserRole.COACH);
    expect(await screen.findByText('Vắng')).toBeVisible();
    expect(await screen.findByText(/^0\/\d+ có mặt$/)).toBeVisible();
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

  it('Coach chỉ thấy buổi mình dạy và điểm danh bằng mã hội viên', async () => {
    renderAs(UserRole.COACH);
    expect(await screen.findByRole('button', { name: /Functional Strength/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Yoga phục hồi/ })).not.toBeInTheDocument();

    const code = await screen.findByLabelText('Mã hội viên');
    const submit = screen.getByRole('button', { name: 'Điểm danh' });
    await userEvent.type(code, 'abc');
    await userEvent.click(submit);
    expect(await screen.findByText('Mã hội viên chỉ gồm chữ số.')).toBeInTheDocument();

    await userEvent.clear(code);
    await userEvent.type(code, '999');
    await userEvent.click(submit);
    expect(await screen.findByText('Hội viên này chưa đặt chỗ buổi học.')).toBeInTheDocument();

    await userEvent.clear(code);
    await userEvent.type(code, '101');
    await userEvent.click(submit);
    expect(await screen.findByText('Đã ghi Nguyễn Thảo Linh có mặt.')).toBeInTheDocument();
  });

  it('Học viên chỉ xem lịch sử của mình', async () => {
    renderAs(UserRole.MEMBER);
    expect(await screen.findByText('Các buổi đã qua')).toBeInTheDocument();
    expect(screen.getAllByText('Có mặt').length).toBe(10);
    expect(screen.getByText('Chưa ghi nhận')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /có mặt/ })).not.toBeInTheDocument();
  });
});
