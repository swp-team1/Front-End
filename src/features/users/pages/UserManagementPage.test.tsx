import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserRole } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { useAuthStore } from '@/features/auth/store/authStore';
import { usersApi } from '@/features/users/api/usersApi';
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

    const searchInput = screen.getByPlaceholderText('Tìm theo tên, email hoặc số điện thoại');
    await user.type(searchInput, '0912555129');
    await waitFor(() => {
      expect(screen.getByText('Lê Ngọc Anh')).toBeInTheDocument();
      expect(screen.queryByText('Nguyễn Thảo Linh')).not.toBeInTheDocument();
    });

    await user.clear(searchInput);
    await user.click(screen.getByRole('tab', { name: 'Huấn luyện viên' }));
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

  it('Lễ tân xem danh sách và tạo được tài khoản thành viên (FR-06, FR-07), không sửa/khóa (BR17)', async () => {
    const user = userEvent.setup();
    useAuthStore.getState().switchDemoRole(UserRole.RECEPTIONIST);
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('Nguyễn Thảo Linh')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'Đổi vai trò' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Vô hiệu hóa' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Huấn luyện viên' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Nhật ký hoạt động/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Thêm thành viên/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByLabelText('Vai trò')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Trạng thái tài khoản')).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('Họ và tên'), 'Phạm Hội Viên Mới');
    await user.type(screen.getByLabelText('Email'), 'hoivien.moi@sportcore.vn');
    await user.type(screen.getByLabelText('Số điện thoại'), '0988777666');
    await user.type(screen.getByLabelText('Mật khẩu ban đầu'), 'Member1234');
    await user.click(screen.getByRole('button', { name: 'Tạo thành viên' }));

    await waitFor(() => {
      expect(screen.getByText('Phạm Hội Viên Mới')).toBeInTheDocument();
    });
  });

  it('Manager xem và lọc nhật ký hoạt động theo hành động (FR-15)', async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('Nguyễn Thảo Linh')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Nhật ký hoạt động' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Nhật ký hoạt động hệ thống/i })).toBeInTheDocument();
    });

    const actionSelect = screen.getByLabelText('Lọc theo hành động');
    await user.selectOptions(actionSelect, 'ROLE_CHANGE');

    await waitFor(() => {
      expect(screen.getByText('Thay đổi vai trò người dùng')).toBeInTheDocument();
      expect(screen.queryByText('Tạo tài khoản người dùng')).not.toBeInTheDocument();
    });
  });

  it('Manager khóa và mở khóa tài khoản người dùng qua Modal (không dùng window.confirm)', async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, 'confirm');
    try {
      renderPage();

      await waitFor(() => {
        expect(screen.getByText('Trần Minh Khang')).toBeInTheDocument();
      });

      const row = screen.getByText('Trần Minh Khang').closest('tr');
      expect(row).not.toBeNull();
      await user.click(within(row!).getByRole('button', { name: 'Khóa' }));
      expect(confirmSpy).not.toHaveBeenCalled();

      const lockDialog = screen.getByRole('dialog', { name: 'Khóa tài khoản' });
      await user.click(within(lockDialog).getByRole('button', { name: 'Xác nhận' }));

      await waitFor(() => {
        expect(within(row!).getByRole('button', { name: 'Mở khóa' })).toBeInTheDocument();
      });

      await user.click(within(row!).getByRole('button', { name: 'Mở khóa' }));
      const unlockDialog = screen.getByRole('dialog', { name: 'Mở khóa tài khoản' });
      await user.click(within(unlockDialog).getByRole('button', { name: 'Xác nhận' }));

      await waitFor(() => {
        expect(within(row!).getByRole('button', { name: 'Khóa' })).toBeInTheDocument();
      });
    } finally {
      confirmSpy.mockRestore();
    }
  });

  it('hiển thị thông báo lỗi và nút thử lại khi API danh sách thất bại', async () => {
    const listSpy = vi
      .spyOn(usersApi, 'list')
      .mockRejectedValueOnce(new Error('Không thể kết nối máy chủ'));
    try {
      renderPage();

      expect(await screen.findByText('Không thể kết nối máy chủ')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Thử lại/i })).toBeInTheDocument();
    } finally {
      listSpy.mockRestore();
    }
  });

  it('Việt hóa lỗi trùng email, trùng số điện thoại và validation tiếng Anh khi tạo người dùng', async () => {
    const user = userEvent.setup();
    const createSpy = vi
      .spyOn(usersApi, 'create')
      .mockRejectedValueOnce(new ApiClientError(409, 'Email is already registered'))
      .mockRejectedValueOnce(new ApiClientError(409, 'Phone number is already registered'))
      .mockRejectedValueOnce(
        new ApiClientError(400, 'Validation failed', [
          { field: 'phone', message: 'Phone must not exceed 30 characters' },
        ]),
      );

    try {
      renderPage();
      await user.click(screen.getByRole('button', { name: /Thêm người dùng/i }));
      await user.type(screen.getByLabelText('Họ và tên'), 'Hội Viên Test');
      await user.type(screen.getByLabelText('Email'), 'dup@sportcore.vn');
      await user.type(screen.getByLabelText('Số điện thoại'), '0912345678');
      await user.type(screen.getByLabelText('Mật khẩu ban đầu'), 'Member1234!');

      await user.click(screen.getByRole('button', { name: 'Tạo người dùng' }));
      expect(
        (await screen.findAllByText('Email đã được đăng ký. Vui lòng dùng email khác.')).length,
      ).toBeGreaterThan(0);

      await user.click(screen.getByRole('button', { name: 'Tạo người dùng' }));
      expect(
        (await screen.findAllByText('Số điện thoại đã được đăng ký. Vui lòng dùng số điện thoại khác.'))
          .length,
      ).toBeGreaterThan(0);

      await user.click(screen.getByRole('button', { name: 'Tạo người dùng' }));
      expect(
        await screen.findByText('Số điện thoại không được vượt quá 30 ký tự.'),
      ).toBeInTheDocument();
    } finally {
      createSpy.mockRestore();
    }
  });
});
