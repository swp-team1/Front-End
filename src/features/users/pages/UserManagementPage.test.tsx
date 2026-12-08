import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserRole } from '@/shared/constants/enums';
import { useAuthStore } from '@/features/auth/store/authStore';
import { UserManagementPage } from '@/features/users/pages/UserManagementPage';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <UserManagementPage />
    </QueryClientProvider>,
  );
}

describe('UserManagementPage', () => {
  beforeEach(() => {
    useAuthStore.getState().switchDemoRole(UserRole.MANAGER);
  });

  it('Manager thấy danh sách thành viên và nhật ký hoạt động gần đây', async () => {
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('Nguyễn Thảo Linh')).toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: /Nhật ký hoạt động gần đây/i })).toBeInTheDocument();
    expect(screen.queryByText(/Phân quyền/i)).not.toBeInTheDocument();
  });

  it('tìm kiếm theo từ khóa và chuyển sang tab Huấn luyện viên', async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('Nguyễn Thảo Linh')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText('Tìm theo tên hoặc email');
    await user.type(searchInput, 'Ngọc Anh');
    await waitFor(() => {
      expect(screen.getByText('Lê Ngọc Anh')).toBeInTheDocument();
      expect(screen.queryByText('Nguyễn Thảo Linh')).not.toBeInTheDocument();
    });

    await user.clear(searchInput);
    await user.click(screen.getByRole('button', { name: 'Huấn luyện viên' }));
    await waitFor(() => {
      expect(screen.getByText('Trần Hoàng Huấn')).toBeInTheDocument();
    });
  });

  it('form tạo người dùng bắt buộc nhập mật khẩu từ 8 ký tự', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /Thêm người dùng/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Họ và tên'), 'Người Mới');
    await user.type(screen.getByLabelText('Email'), 'nguoimoi@sportcore.vn');
    await user.type(screen.getByLabelText('Mật khẩu ban đầu'), '123');
    await user.click(screen.getByRole('button', { name: 'Tạo người dùng' }));

    expect(await screen.findByText('Mật khẩu từ 8 ký tự')).toBeInTheDocument();
  });

  it('Lễ tân chỉ xem thành viên, không thấy nút thêm/sửa/vô hiệu hóa (BR17)', async () => {
    useAuthStore.getState().switchDemoRole(UserRole.RECEPTIONIST);
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('Nguyễn Thảo Linh')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /Thêm người dùng/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Vô hiệu hóa' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Huấn luyện viên' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Nhật ký hoạt động/i)).not.toBeInTheDocument();
  });
});
