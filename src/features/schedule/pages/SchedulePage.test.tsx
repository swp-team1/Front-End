import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { toDateKeyVN } from '@/shared/utils/format';
import { useAuthStore } from '@/features/auth/store/authStore';
import { resetMockScheduleData } from '@/mocks/scheduleMock';
import { getMondayOfDateKey } from '@/features/schedule/constants';
import { SchedulePage } from '@/features/schedule/pages/SchedulePage';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

function BookingTargetSpy() {
  const location = useLocation();
  return <div data-testid="booking-target">{`${location.pathname}${location.search}`}</div>;
}

function renderSchedulePage(initialEntry: string = ROUTES.SCHEDULE) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path={ROUTES.SCHEDULE} element={<SchedulePage />} />
          <Route path={ROUTES.BOOKINGS} element={<BookingTargetSpy />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('SchedulePage (role-based weekly schedule, sessions CRUD & rules)', () => {
  beforeEach(() => {
    vi.setSystemTime(new Date('2026-12-11T12:00:00+07:00'));
    resetMockScheduleData();
    useAuthStore.getState().switchDemoRole(UserRole.MANAGER);
  });
  afterEach(() => vi.useRealTimers());

  it('MANAGER xem lịch tuần, mở modal tạo buổi học mới, hủy buổi học và sinh buổi học từ quy tắc', async () => {
    const user = userEvent.setup();
    renderSchedulePage();

    expect(await screen.findByRole('heading', { name: 'Lịch học & Buổi học' })).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Morning Vinyasa Yoga' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Quy tắc lặp lịch học/i })).toBeInTheDocument();

    const weekTab = screen.getByRole('tab', { name: /Lịch học theo tuần/i });
    const rulesTab = screen.getByRole('tab', { name: /Quy tắc lặp lịch học/i });
    weekTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(rulesTab).toHaveFocus();
    expect(rulesTab).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{Home}');
    expect(weekTab).toHaveFocus();
    expect(weekTab).toHaveAttribute('aria-selected', 'true');

    // Tạo buổi học đơn lẻ
    await user.click(screen.getByRole('button', { name: /Tạo buổi học/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Tạo buổi học' }));

    expect(await screen.findByText(/Đã tạo buổi học #/i)).toBeInTheDocument();

    // Hủy buổi học vừa tạo (#200 — giờ tương lai hợp lệ) và kiểm tra không cho sửa/mở lại buổi đã hủy
    await user.click(screen.getByRole('button', { name: 'Hủy buổi' }));
    await user.click(screen.getByRole('button', { name: 'Xác nhận hủy buổi' }));
    expect(await screen.findByText(/Đã hủy buổi học #200/i)).toBeInTheDocument();
    expect(
      await screen.findByText(/Buổi học đã bị hủy, không thể chỉnh sửa hoặc mở lại/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Chỉnh sửa buổi học/i })).toBeDisabled();

    // Chuyển sang tab Quy tắc lặp lịch học, sinh buổi học và kiểm tra cảnh báo khi xóa quy tắc
    await user.click(screen.getByRole('tab', { name: /Quy tắc lặp lịch học/i }));
    expect(await screen.findByText('Quy tắc #5')).toBeInTheDocument();

    const generateButtons = screen.getAllByRole('button', { name: /Sinh buổi học/i });
    await user.click(generateButtons[0]);
    expect(
      await screen.findByRole('heading', { name: 'Sinh buổi học hàng loạt' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Xác nhận sinh buổi học/i }));

    expect(await screen.findByText(/Đã sinh \d+ buổi học cho lớp/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Xóa quy tắc Morning Vinyasa Yoga/i }));
    expect(
      await screen.findByText(/Các buổi học tương lai đã được sinh từ quy tắc này/i),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Xác nhận xóa quy tắc' }));
    expect(await screen.findByText(/Đã xóa quy tắc lịch #5/i)).toBeInTheDocument();
  });

  it('MEMBER bấm vào buổi học chỉ xem chi tiết, bấm nút đặt mới chuyển sang /bookings?week=YYYY-MM-DD&sessionId=ID', async () => {
    const user = userEvent.setup();
    useAuthStore.getState().switchDemoRole(UserRole.MEMBER);
    renderSchedulePage();

    const monday = getMondayOfDateKey(toDateKeyVN());
    expect(
      await screen.findByRole('heading', { name: 'Morning Vinyasa Yoga' }),
    ).toBeInTheDocument();

    // Chọn buổi đã hoàn thành (#103) → không chuyển hướng sang /bookings
    await user.click(screen.getByRole('button', { name: /Bơi lội nâng cao/i }));
    expect(screen.queryByTestId('booking-target')).toBeNull();
    expect(screen.getByRole('button', { name: 'Buổi học đã hoàn thành' })).toBeDisabled();

    // Chọn buổi SCHEDULED sắp tới (#101) → vẫn ở lịch, chi tiết đổi sang buổi đó
    await user.click(screen.getByRole('button', { name: /Morning Vinyasa Yoga/i }));
    expect(screen.queryByTestId('booking-target')).toBeNull();
    expect(
      await screen.findByRole('heading', { name: 'Morning Vinyasa Yoga' }),
    ).toBeInTheDocument();

    // Nút trong bảng chi tiết mới đưa sang /bookings?week=...&sessionId=101
    await user.click(screen.getByRole('button', { name: 'Đặt lịch buổi học này' }));

    expect(await screen.findByTestId('booking-target')).toHaveTextContent(
      `${ROUTES.BOOKINGS}?week=${monday}&sessionId=101`,
    );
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
      expect(screen.queryByRole('button', { name: 'Hủy buổi' })).toBeNull();
    },
  );

  it('COACH thấy buổi mình dạy nổi bật, xem được danh sách học viên buổi mình dạy và bị chặn xem buổi của HLV khác (FR-26)', async () => {
    const user = userEvent.setup();
    useAuthStore.getState().switchDemoRole(UserRole.COACH);
    renderSchedulePage();

    // Mặc định đang chọn buổi #101 (do HLV #4 dạy, không phải COACH demo #2)
    expect(
      await screen.findByRole('heading', { name: 'Morning Vinyasa Yoga' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Chỉ huấn luyện viên phụ trách buổi học này hoặc nhân viên/i),
    ).toBeInTheDocument();
    expect(screen.queryByText('Nguyễn Thảo Linh')).toBeNull();

    // Chọn buổi #102 (Boxing Cardio Buổi Tối) do COACH #2 dạy
    await user.click(screen.getByRole('button', { name: /Boxing Cardio Buổi Tối.*Tôi dạy/i }));

    expect(await screen.findByText('Lê Ngọc Anh')).toBeInTheDocument();
    expect(screen.getByText('Phạm Quốc Bảo')).toBeInTheDocument();
    expect(screen.getByText('Có mặt')).toBeInTheDocument();
    expect(screen.getByText('Chưa điểm danh')).toBeInTheDocument();

    // Lọc "Chỉ buổi tôi dạy" chỉ giữ lại buổi của HLV #2
    await user.click(screen.getByLabelText('Chỉ buổi tôi dạy'));
    expect(screen.queryByRole('button', { name: /Morning Vinyasa Yoga/i })).toBeNull();
    expect(screen.getByRole('button', { name: /Boxing Cardio Buổi Tối/i })).toBeInTheDocument();
  });

  it('MANAGER và RECEPTIONIST xem được danh sách học viên theo buổi, MEMBER không thấy (FR-26)', async () => {
    // MANAGER mặc định
    const { unmount } = renderSchedulePage();
    expect(await screen.findByText('Nguyễn Thảo Linh')).toBeInTheDocument();
    expect(screen.getByText('Trần Minh Khang')).toBeInTheDocument();
    unmount();

    // RECEPTIONIST
    useAuthStore.getState().switchDemoRole(UserRole.RECEPTIONIST);
    const { unmount: unmountReception } = renderSchedulePage();
    expect(await screen.findByText('Nguyễn Thảo Linh')).toBeInTheDocument();
    unmountReception();

    // MEMBER không thấy section danh sách học viên
    useAuthStore.getState().switchDemoRole(UserRole.MEMBER);
    renderSchedulePage();
    expect(
      await screen.findByRole('heading', { name: 'Morning Vinyasa Yoga' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Danh sách học viên' })).toBeNull();
  });

  it('chặn tạo buổi học trong quá khứ (ngày/giờ VN), chặn sinh buổi từ ngày quá khứ và khóa xóa buổi đã hoàn thành', async () => {
    const user = userEvent.setup();
    renderSchedulePage();

    expect(
      await screen.findByRole('heading', { name: 'Morning Vinyasa Yoga' }),
    ).toBeInTheDocument();

    // Buổi #103 đã hoàn thành → khóa cả Chỉnh sửa lẫn Xóa
    await user.click(screen.getByRole('button', { name: /Bơi lội nâng cao/i }));
    expect(screen.getByRole('button', { name: /Chỉnh sửa buổi học/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^Xóa$/ })).toBeDisabled();

    // Form tạo buổi học chặn giờ bắt đầu <= hiện tại (12:00+07:00) và ngày quá khứ
    await user.click(screen.getByRole('button', { name: /Tạo buổi học/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Ngày học/i), {
      target: { value: '2026-12-10' },
    });
    await user.click(within(dialog).getByRole('button', { name: 'Tạo buổi học' }));
    expect(
      await within(dialog).findByText('Không thể chọn ngày học trong quá khứ.'),
    ).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/Ngày học/i), {
      target: { value: '2026-12-11' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Giờ bắt đầu/i), {
      target: { value: '11:00' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Giờ kết thúc/i), {
      target: { value: '12:00' },
    });
    await user.click(within(dialog).getByRole('button', { name: 'Tạo buổi học' }));
    expect(
      await within(dialog).findByText('Giờ bắt đầu phải sau thời điểm hiện tại.'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Hủy' }));

    // Tab Quy tắc: mặc định Từ ngày >= hôm nay (2026-12-11, không phải Thứ 2 2026-12-07) và chặn ngày quá khứ
    await user.click(screen.getByRole('tab', { name: /Quy tắc lặp lịch học/i }));
    const generateButtons = await screen.findAllByRole('button', { name: /Sinh buổi học/i });
    await user.click(generateButtons[0]);
    const genDialog = await screen.findByRole('dialog');
    const fromInput = within(genDialog).getByLabelText('Từ ngày');
    expect((fromInput as HTMLInputElement).value >= '2026-12-11').toBe(true);

    fireEvent.change(fromInput, { target: { value: '2026-12-08' } });
    await user.click(within(genDialog).getByRole('button', { name: /Xác nhận sinh buổi học/i }));
    expect(
      await within(genDialog).findByText('Ngày bắt đầu sinh buổi không được nằm trong quá khứ.'),
    ).toBeInTheDocument();
  });
});
