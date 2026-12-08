import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SupportRequestStatus, UserRole } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { useAuthStore } from '@/features/auth/store/authStore';
import {
  mockCreateSupportTicket,
  mockUpdateSupportTicket,
  resetMockSupportTickets,
} from '@/mocks/supportMock';
import { supportApi } from '@/features/support/api/supportApi';
import { SupportRequestsPage } from '@/features/support/pages/SupportRequestsPage';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <SupportRequestsPage />
    </QueryClientProvider>,
  );
}

describe('SupportRequestsPage (BR30, UC-25, AC-62 & role separation)', () => {
  beforeEach(() => {
    resetMockSupportTickets();
    useAuthStore.getState().switchDemoRole(UserRole.RECEPTIONIST);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('hiển thị danh sách yêu cầu hỗ trợ và mặc định chọn phiếu #TK-2047', async () => {
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('#TK-2047')).toBeInTheDocument();
    });

    expect(screen.getByText('6 yêu cầu')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Phiếu #TK-2047' })).toBeInTheDocument();
    expect(screen.getByLabelText('Tra cứu thành viên')).toHaveValue('Trần Thị Minh - #MB1089');
  });

  it('lọc theo trạng thái (gồm cả Đã đóng) và tìm kiếm theo mã phiếu hoặc tên thành viên', async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('#TK-2048')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Đã giải quyết' }));
    await waitFor(() => {
      expect(screen.getByText('2 yêu cầu')).toBeInTheDocument();
      expect(screen.getByText('#TK-2044')).toBeInTheDocument();
      expect(screen.queryByText('#TK-2048')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Đã đóng' }));
    await waitFor(() => {
      expect(screen.getByText('0 yêu cầu')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Tất cả' }));
    await user.type(screen.getByLabelText('Tìm mã phiếu hoặc thành viên'), 'Phạm Quốc Bảo');
    await waitFor(() => {
      expect(screen.getByText('1 yêu cầu')).toBeInTheDocument();
      expect(screen.getByText('#TK-2045')).toBeInTheDocument();
    });
  });

  it('AC-62 & BR30: chặn chuyển IN_PROGRESS → RESOLVED khi thiếu kết quả xử lý, cho phép khi nhập đầy đủ và khóa sau khi Đã đóng', async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Phiếu #TK-2047' })).toBeInTheDocument();
    });

    const statusGroup = screen.getByRole('group', { name: 'Trạng thái phiếu hỗ trợ' });
    // Phiếu đang IN_PROGRESS: không được lùi về Mới hoặc nhảy thẳng sang Đã đóng
    expect(within(statusGroup).getByRole('button', { name: 'Mới' })).toBeDisabled();
    expect(within(statusGroup).getByRole('button', { name: 'Đang xử lý' })).toBeEnabled();
    expect(within(statusGroup).getByRole('button', { name: 'Đã giải quyết' })).toBeEnabled();
    expect(within(statusGroup).getByRole('button', { name: 'Đã đóng' })).toBeDisabled();

    // Chuyển sang RESOLVED khi chưa có kết quả xử lý → báo lỗi AC-62
    await user.click(within(statusGroup).getByRole('button', { name: 'Đã giải quyết' }));
    await user.click(screen.getByRole('button', { name: /Lưu & Cập nhật/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Vui lòng nhập kết quả xử lý trước khi chuyển sang trạng thái Đã giải quyết.',
    );

    // Nhập kết quả xử lý → lưu thành công sang RESOLVED
    await user.type(
      screen.getByLabelText('Kết quả xử lý'),
      'Đã thay pin khóa tủ #B-14 và kiểm tra hoạt động ổn định.',
    );
    await user.click(screen.getByRole('button', { name: /Lưu & Cập nhật/i }));

    expect(await screen.findByText('Đã lưu cập nhật cho phiếu #TK-2047.')).toBeInTheDocument();

    // Đã ở RESOLVED → chỉ cho giữ RESOLVED hoặc chuyển sang CLOSED (không lùi)
    const updatedGroup = screen.getByRole('group', { name: 'Trạng thái phiếu hỗ trợ' });
    expect(within(updatedGroup).getByRole('button', { name: 'Mới' })).toBeDisabled();
    expect(within(updatedGroup).getByRole('button', { name: 'Đang xử lý' })).toBeDisabled();
    expect(within(updatedGroup).getByRole('button', { name: 'Đã giải quyết' })).toBeEnabled();
    expect(within(updatedGroup).getByRole('button', { name: 'Đã đóng' })).toBeEnabled();

    await user.click(within(updatedGroup).getByRole('button', { name: 'Đã đóng' }));
    await user.click(screen.getByRole('button', { name: /Lưu & Cập nhật/i }));

    expect(await screen.findByText('Đã lưu cập nhật cho phiếu #TK-2047.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Phiếu đã đóng/i })).toBeDisabled();
    expect(screen.getByLabelText('Kết quả xử lý')).toBeDisabled();
  });

  it('UC-25: tạo phiếu mới luôn khóa trạng thái khởi tạo ở Mới (OPEN)', async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('#TK-2048')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Tạo yêu cầu mới/i }));
    expect(screen.getByRole('heading', { name: 'Tạo yêu cầu hỗ trợ mới' })).toBeInTheDocument();

    const statusGroup = screen.getByRole('group', { name: 'Trạng thái phiếu hỗ trợ' });
    expect(within(statusGroup).getByRole('button', { name: 'Mới' })).toBeEnabled();
    expect(within(statusGroup).getByRole('button', { name: 'Đang xử lý' })).toBeDisabled();
    expect(within(statusGroup).getByRole('button', { name: 'Đã giải quyết' })).toBeDisabled();
    expect(within(statusGroup).getByRole('button', { name: 'Đã đóng' })).toBeDisabled();

    await user.type(screen.getByLabelText('Tra cứu thành viên'), 'Nguyễn Thảo Linh - #MB1120');
    await user.type(
      screen.getByLabelText('Mô tả chi tiết'),
      'Thành viên cần hỗ trợ kiểm tra lịch tập lớp Boxing thứ Sáu.',
    );
    await user.click(screen.getByRole('button', { name: 'Tạo yêu cầu' }));

    expect(await screen.findByText('Đã tạo phiếu #TK-2049 thành công.')).toBeInTheDocument();
    expect(screen.getByText('#TK-2049')).toBeInTheDocument();
    expect(screen.getByText('7 yêu cầu')).toBeInTheDocument();
  });

  it('không gắn nhầm thông báo vào phiếu khác khi đổi trạng thái làm phiếu rời khỏi tab lọc hiện tại', async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('#TK-2048')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Mới' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Phiếu #TK-2048' })).toBeInTheDocument();
    });

    const statusGroup = screen.getByRole('group', { name: 'Trạng thái phiếu hỗ trợ' });
    expect(within(statusGroup).getByRole('button', { name: 'Đã giải quyết' })).toBeDisabled();
    await user.click(within(statusGroup).getByRole('button', { name: 'Đang xử lý' }));
    await user.click(screen.getByRole('button', { name: /Lưu & Cập nhật/i }));

    // Thông báo hiện ở cấp trang, không bám vào panel của #TK-2046
    expect(
      await screen.findByText('Đã lưu cập nhật cho phiếu #TK-2048 (chuyển sang Đang xử lý).'),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Phiếu #TK-2046' })).toBeInTheDocument();
    });
    const detailAside = screen.getByRole('complementary', { name: 'Chi tiết yêu cầu hỗ trợ' });
    expect(within(detailAside).queryByRole('status')).toBeNull();
  });

  it('hiển thị lỗi mutation khi tầng API từ chối cập nhật phiếu', async () => {
    const user = userEvent.setup();
    vi.spyOn(supportApi, 'update').mockRejectedValue(
      new ApiClientError(400, 'Lỗi kiểm tra nghiệp vụ từ máy chủ'),
    );
    renderPage();

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Phiếu #TK-2047' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Lưu & Cập nhật/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Lỗi kiểm tra nghiệp vụ từ máy chủ');
  });

  it('tầng mock từ chối trực tiếp mọi chuyển trạng thái sai thứ tự hoặc thiếu kết quả xử lý (400)', async () => {
    await expect(
      mockCreateSupportTicket({
        memberCode: '#MB1024',
        memberName: 'Nguyễn Văn A',
        category: 'OTHER',
        priority: 'LOW',
        assignedStaff: 'Thu Linh (Lễ tân)',
        description: 'Thử tạo trạng thái sai',
        status: SupportRequestStatus.RESOLVED,
      }),
    ).rejects.toMatchObject({ code: 400 });

    // OPEN (#2048) không thể nhảy thẳng sang RESOLVED
    await expect(
      mockUpdateSupportTicket({
        id: 2048,
        memberCode: '#MB1024',
        memberName: 'Nguyễn Văn A',
        category: 'FREEZE_PLAN',
        priority: 'HIGH',
        assignedStaff: 'Thu Linh (Lễ tân)',
        description: 'Mô tả',
        resolutionNote: 'Có kết quả nhưng nhảy cóc',
        status: SupportRequestStatus.RESOLVED,
      }),
    ).rejects.toMatchObject({ code: 400 });

    // IN_PROGRESS (#2047) không thể sang RESOLVED nếu thiếu resolutionNote
    await expect(
      mockUpdateSupportTicket({
        id: 2047,
        memberCode: '#MB1089',
        memberName: 'Trần Thị Minh',
        category: 'LOCKER_ISSUE',
        priority: 'MEDIUM',
        assignedStaff: 'Minh Quân (Kỹ thuật cơ sở)',
        description: 'Mô tả',
        resolutionNote: '   ',
        status: SupportRequestStatus.RESOLVED,
      }),
    ).rejects.toMatchObject({ code: 400 });

    // RESOLVED (#2044) không thể lùi ngược về IN_PROGRESS
    await expect(
      mockUpdateSupportTicket({
        id: 2044,
        memberCode: '#MB0871',
        memberName: 'Võ Ngọc Hân',
        category: 'FREEZE_PLAN',
        priority: 'LOW',
        assignedStaff: 'Thu Linh (Lễ tân)',
        description: 'Mô tả',
        resolutionNote: 'Đã xử lý',
        status: SupportRequestStatus.IN_PROGRESS,
      }),
    ).rejects.toMatchObject({ code: 400 });
  });

  it('hiển thị placeholder phù hợp cho Manager và Member và không cấp nút chỉnh sửa của lễ tân', () => {
    useAuthStore.getState().switchDemoRole(UserRole.MANAGER);
    const { unmount } = renderPage();
    expect(screen.getByRole('heading', { name: 'Quản lý yêu cầu hỗ trợ' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo yêu cầu mới/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Lưu & Cập nhật/i })).toBeNull();
    unmount();

    useAuthStore.getState().switchDemoRole(UserRole.MEMBER);
    renderPage();
    expect(screen.getByRole('heading', { name: 'Yêu cầu hỗ trợ của tôi' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo yêu cầu mới/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Lưu & Cập nhật/i })).toBeNull();
  });
});
