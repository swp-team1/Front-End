import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserRole } from '@/shared/constants/enums';
import { useAuthStore } from '@/features/auth/store/authStore';
import { resetMockSupportTickets } from '@/mocks/supportMock';
import { SupportRequestsPage } from '@/features/support/pages/SupportRequestsPage';

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <SupportRequestsPage />
    </QueryClientProvider>,
  );
}

describe('SupportRequestsPage', () => {
  beforeEach(() => {
    resetMockSupportTickets();
    useAuthStore.getState().switchDemoRole(UserRole.RECEPTIONIST);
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

  it('lọc theo trạng thái và tìm kiếm theo mã phiếu hoặc tên thành viên', async () => {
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

    await user.click(screen.getByRole('tab', { name: 'Tất cả' }));
    await user.type(screen.getByLabelText('Tìm mã phiếu hoặc thành viên'), 'Phạm Quốc Bảo');
    await waitFor(() => {
      expect(screen.getByText('1 yêu cầu')).toBeInTheDocument();
      expect(screen.getByText('#TK-2045')).toBeInTheDocument();
    });
  });

  it('cập nhật trạng thái phiếu đang chọn và lưu thành công', async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Phiếu #TK-2047' })).toBeInTheDocument();
    });

    const statusGroup = screen.getByRole('group', { name: 'Trạng thái phiếu hỗ trợ' });
    const resolvedBtn = statusGroup.querySelectorAll('button')[2];
    await user.click(resolvedBtn);
    await user.click(screen.getByRole('button', { name: /Lưu & Cập nhật/i }));

    expect(await screen.findByText('Đã lưu cập nhật cho phiếu #TK-2047.')).toBeInTheDocument();
  });

  it('cho phép lễ tân tạo yêu cầu hỗ trợ mới', async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('#TK-2048')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Tạo yêu cầu mới/i }));
    expect(screen.getByRole('heading', { name: 'Tạo yêu cầu hỗ trợ mới' })).toBeInTheDocument();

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
});
