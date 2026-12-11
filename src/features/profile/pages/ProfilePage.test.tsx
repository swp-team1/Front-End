import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { useAuthStore } from '@/features/auth/store/authStore';
import { profileApi } from '@/features/profile/api/profileApi';
import { ProfilePage } from '@/features/profile/pages/ProfilePage';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

afterEach(() => vi.restoreAllMocks());

function renderAs(role: UserRole) {
  useAuthStore.getState().switchDemoRole(role);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[ROUTES.PROFILE]}>
        <Routes>
          <Route path={ROUTES.PROFILE} element={<ProfilePage />} />
          <Route path={ROUTES.LOGIN} element={<LoginPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ProfilePage', () => {
  it('lưu hồ sơ học viên và cập nhật tên trên header', async () => {
    renderAs(UserRole.MEMBER);
    const name = await screen.findByLabelText('Họ và tên');
    expect(screen.getByLabelText('Mục tiêu tập luyện')).toBeInTheDocument();
    expect(screen.queryByLabelText('Chuyên môn')).not.toBeInTheDocument();
    const save = screen.getByRole('button', { name: 'Lưu thay đổi' });
    expect(save).toBeDisabled();

    await userEvent.clear(name);
    await userEvent.click(save);
    expect(await screen.findByText('Vui lòng nhập họ tên')).toBeInTheDocument();

    await userEvent.type(name, 'Phạm Văn Mới');
    await userEvent.click(save);
    expect(await screen.findByText('Đã lưu hồ sơ.')).toBeInTheDocument();
    expect(useAuthStore.getState().user?.fullName).toBe('Phạm Văn Mới');
    await waitFor(() => expect(save).toBeDisabled());
  });

  it('Coach sửa chuyên môn, Lễ tân chỉ có thông tin chung', async () => {
    renderAs(UserRole.COACH);
    expect(await screen.findByLabelText('Chuyên môn')).toBeInTheDocument();
    expect(screen.queryByLabelText('Mục tiêu tập luyện')).not.toBeInTheDocument();
  });

  it('lưu tên mà không ghi đè số điện thoại vừa đổi từ thiết bị khác', async () => {
    useAuthStore.getState().switchDemoRole(UserRole.MANAGER);
    const { user } = useAuthStore.getState();
    await profileApi.updateMine(user!.id, { phone: '1234' });
    renderAs(UserRole.MANAGER);
    const name = await screen.findByLabelText('Họ và tên');
    const phone = screen.getByLabelText('Số điện thoại');
    expect(phone).toHaveValue('1234');
    await profileApi.updateMine(user!.id, { phone: '5678' });

    await userEvent.clear(name);
    await userEvent.type(name, 'Quản lý mới');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByText('Đã lưu hồ sơ.')).toBeInTheDocument();
    expect(phone).toHaveValue('5678');
    expect((await profileApi.getMine(user!.id)).phone).toBe('5678');
  });

  it('cho gửi lại mã hết hạn và tự đưa người dùng về đăng nhập khi đổi mật khẩu', async () => {
    const resetPassword = vi
      .spyOn(profileApi, 'resetPassword')
      .mockRejectedValueOnce(new ApiClientError(400, 'Invalid or expired password reset token'));
    renderAs(UserRole.RECEPTIONIST);
    await userEvent.click(await screen.findByRole('button', { name: 'Gửi mã đổi mật khẩu' }));
    const token = await screen.findByLabelText('Mã trong email');
    expect(screen.queryByLabelText('Chuyên môn')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Mục tiêu tập luyện')).not.toBeInTheDocument();
    await userEvent.type(token, 'ma-tu-email');
    await userEvent.type(screen.getByLabelText('Mật khẩu mới'), 'mat-khau-moi');
    await userEvent.type(screen.getByLabelText('Nhập lại mật khẩu mới'), 'khac');
    await userEvent.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));
    expect(await screen.findByText('Mật khẩu nhập lại không khớp')).toBeInTheDocument();
    expect(resetPassword).not.toHaveBeenCalled();

    await userEvent.clear(screen.getByLabelText('Nhập lại mật khẩu mới'));
    await userEvent.type(screen.getByLabelText('Nhập lại mật khẩu mới'), 'mat-khau-moi');
    await userEvent.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));
    expect(await screen.findByText(/Mã không đúng hoặc đã hết hạn/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Gửi lại mã' }));
    await waitFor(() => expect(token).toHaveValue(''));
    await userEvent.type(token, 'ma-moi-tu-email');
    await userEvent.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));
    expect(
      await screen.findByText('Đã đổi mật khẩu. Hãy đăng nhập lại bằng mật khẩu mới.'),
    ).toBeInTheDocument();
    expect(useAuthStore.getState().user).toBeNull();
  });
});
