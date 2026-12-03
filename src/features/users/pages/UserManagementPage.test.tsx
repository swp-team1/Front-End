import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserManagementPage } from '@/features/users/pages/UserManagementPage';

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <UserManagementPage />
    </QueryClientProvider>,
  );
}

describe('UserManagementPage', () => {
  it('renders users table, roles & permissions matrix, and recent audit logs', async () => {
    renderPage();

    expect(screen.getByRole('navigation', { name: /Danh mục quản lý người dùng/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Nguyễn Thảo Linh')).toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { name: /Vai trò & Phân quyền/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Nhật ký hoạt động gần đây/i })).toBeInTheDocument();
  });

  it('filters members by search query and switches to Coaches tab', async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('Nguyễn Thảo Linh')).toBeInTheDocument();
    });

    const searchInput = screen.getByLabelText('Tìm kiếm người dùng');
    await user.type(searchInput, 'Ngọc Anh');

    await waitFor(() => {
      expect(screen.getByText('Lê Ngọc Anh')).toBeInTheDocument();
      expect(screen.queryByText('Nguyễn Thảo Linh')).not.toBeInTheDocument();
    });

    await user.clear(searchInput);
    await user.click(screen.getByRole('button', { name: /Huấn luyện viên/i }));

    await waitFor(() => {
      expect(screen.getByText('Trần Hoàng Huấn')).toBeInTheDocument();
    });
  });

  it('opens the Add User modal when clicking Thêm người dùng', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /Thêm người dùng/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Thêm người dùng mới')).toBeInTheDocument();
  });
});
