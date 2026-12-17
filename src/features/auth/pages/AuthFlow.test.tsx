import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AccountStatus, USER_ROLE_LABELS, UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { DEMO_USERS, resetAuthMock } from '@/mocks/authMock';
import { authApi } from '@/features/auth/api/authApi';
import { GuestOnlyRoute, ProtectedRoute } from '@/features/auth/components/RouteGuards';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { VerifyOtpPage } from './VerifyOtpPage';
import { MOCK_EMAIL_OTP, resetOtpMock } from '@/mocks/otpMock';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { useAuthStore } from '@/features/auth/store/authStore';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

function LocationProbe() {
  const { pathname } = useLocation();
  return <div data-testid="current-path">{pathname}</div>;
}

function DashboardStub() {
  const user = useAuthStore((s) => s.user);
  return <h1>Dashboard: {user?.email}</h1>;
}

function renderAuthApp(initialEntry: string | { pathname: string; state?: unknown }) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LocationProbe />
      <Routes>
        <Route path={ROUTES.VERIFY_OTP} element={<VerifyOtpPage />} />
        <Route element={<GuestOnlyRoute />}>
          <Route path={ROUTES.LOGIN} element={<LoginPage />} />
          <Route path={ROUTES.REGISTER} element={<RegisterPage />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route path={ROUTES.DASHBOARD} element={<DashboardStub />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('Auth UC-01 Register → Login flow', () => {
  beforeEach(() => {
    resetAuthMock();
    resetOtpMock();
    useAuthStore.getState().clearSession();
    sessionStorage.clear();
    window.localStorage?.clear?.();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('đăng ký xong không tự đăng nhập, thu hồi refresh token, chuyển về /login kèm thông báo và đăng nhập thủ công thành công', async () => {
    const user = userEvent.setup();
    const logoutSpy = vi.spyOn(authApi, 'logout');

    renderAuthApp(ROUTES.REGISTER);

    await user.type(screen.getByLabelText('Họ và tên'), 'Nguyễn Văn Mới');
    await user.type(screen.getByLabelText('Email'), 'New.Member@SportCenter.VN');
    await user.type(screen.getByLabelText('Số điện thoại'), '0912345678');
    await user.type(screen.getByLabelText('Mật khẩu'), 'SecretPass123!');
    await user.click(screen.getByRole('button', { name: 'Đăng ký' }));

    const first = await screen.findByLabelText('Chữ số 1 trên 6');
    expect(screen.getByTestId('current-path')).toHaveTextContent(ROUTES.VERIFY_OTP);
    expect(screen.getByText('Đăng ký tài khoản thành công.')).toBeInTheDocument();
    expect(useAuthStore.getState().tokens).toBeNull();
    expect(first).toHaveFocus();
    await user.paste(MOCK_EMAIL_OTP);
    await user.click(screen.getByRole('button', { name: 'Xác thực' }));
    // Chuyển về /login kèm thông báo thành công và email chuẩn hóa điền sẵn
    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent(ROUTES.LOGIN);
    });
    expect(screen.getByRole('status')).toHaveTextContent('Xác thực email thành công');
    expect(screen.getByLabelText('Email')).toHaveValue('new.member@sportcenter.vn');
    expect(screen.getByLabelText('Mật khẩu')).toHaveValue('');

    // Không tự động đăng nhập và không lưu mật khẩu plaintext vào Web Storage
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().tokens).toBeNull();
    expect(logoutSpy).toHaveBeenCalledTimes(1);
    expect(logoutSpy.mock.calls[0]?.[0]).toMatch(/^mock-jwt-refresh-/);
    expect(JSON.stringify(sessionStorage)).not.toContain('SecretPass123!');

    // Sai mật khẩu → ẩn banner thành công, hiện lỗi 401 và giữ nguyên ở /login
    await user.type(screen.getByLabelText('Mật khẩu'), 'WrongPass999!');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByTestId('current-path')).toHaveTextContent(ROUTES.LOGIN);
    expect(useAuthStore.getState().user).toBeNull();

    // Nhập đúng mật khẩu → đăng nhập thành công với đúng tài khoản vừa đăng ký
    const passwordInput = screen.getByLabelText('Mật khẩu');
    await user.clear(passwordInput);
    await user.type(passwordInput, 'SecretPass123!');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(
      await screen.findByRole('heading', { name: 'Dashboard: new.member@sportcenter.vn' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('current-path')).toHaveTextContent(ROUTES.DASHBOARD);
    expect(useAuthStore.getState().user?.id).not.toBe(DEMO_USERS[UserRole.MEMBER].id);
    expect(useAuthStore.getState().user?.role).toBe(UserRole.MEMBER);
  });

  it('báo lỗi 409 tại trường email khi đăng ký trùng email và giữ nguyên ở /register', async () => {
    const user = userEvent.setup();
    renderAuthApp(ROUTES.REGISTER);

    await user.type(screen.getByLabelText('Họ và tên'), 'Trùng Demo');
    await user.type(screen.getByLabelText('Email'), 'MEMBER@sportcenter.vn');
    await user.type(screen.getByLabelText('Số điện thoại'), '0912345678');
    await user.type(screen.getByLabelText('Mật khẩu'), 'SecretPass123!');
    await user.click(screen.getByRole('button', { name: 'Đăng ký' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Email đã được đăng ký');
    expect(screen.getByTestId('current-path')).toHaveTextContent(ROUTES.REGISTER);
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('vẫn xác thực được khi thu hồi token và gửi mã lần đầu lỗi mạng, không đăng ký lại', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'sendOtp')
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValue(undefined);
    vi.spyOn(authApi, 'verifyOtp').mockImplementation(async ({ email, purpose }) => ({
      email,
      purpose,
      verified: true,
      verifiedAt: new Date().toISOString(),
    }));
    const registerSpy = vi.spyOn(authApi, 'register').mockResolvedValue({
      accessToken: 'real-access-token',
      refreshToken: 'real-refresh-token',
      tokenType: 'Bearer',
      expiresInSeconds: 900,
      user: {
        id: 42,
        email: 'api.member@sportcenter.vn',
        fullName: 'API Member',
        phone: '0909888777',
        role: UserRole.MEMBER,
        accountStatus: AccountStatus.ACTIVE,
        lastLoginAt: '2026-04-12T10:00:00Z',
      },
    });
    const logoutSpy = vi.spyOn(authApi, 'logout').mockRejectedValue(new Error('Network offline'));

    renderAuthApp(ROUTES.REGISTER);

    await user.type(screen.getByLabelText('Họ và tên'), 'API Member');
    await user.type(screen.getByLabelText('Email'), 'api.member@sportcenter.vn');
    await user.type(screen.getByLabelText('Số điện thoại'), '0909888777');
    await user.type(screen.getByLabelText('Mật khẩu'), 'ApiPass123!');
    await user.click(screen.getByRole('button', { name: 'Đăng ký' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa thể gửi mã');
    await user.click(screen.getByRole('button', { name: 'Gửi lại mã' }));
    expect(authApi.sendOtp).toHaveBeenCalledTimes(2);
    expect(registerSpy).toHaveBeenCalledTimes(1);
    await user.click(screen.getByLabelText('Chữ số 1 trên 6'));
    await user.paste(MOCK_EMAIL_OTP);
    await user.click(screen.getByRole('button', { name: 'Xác thực' }));
    await waitFor(() => {
      expect(screen.getByTestId('current-path')).toHaveTextContent(ROUTES.LOGIN);
    });
    expect(logoutSpy).toHaveBeenCalledExactlyOnceWith('real-refresh-token');
    expect(screen.getByRole('status')).toHaveTextContent('Xác thực email thành công');
    expect(screen.getByLabelText('Email')).toHaveValue('api.member@sportcenter.vn');
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('ưu tiên email vừa đăng ký thay vì email ghi nhớ cũ và bỏ qua location.state sai định dạng', () => {
    const store = new Map<string, string>([
      ['sportcore_remember_email', 'old.saved@sportcenter.vn'],
    ]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
    });

    const { unmount } = renderAuthApp({
      pathname: ROUTES.LOGIN,
      state: {
        registeredEmail: 'fresh@sportcenter.vn',
        successMessage: 'Đăng ký thành công.',
      },
    });
    expect(screen.getByLabelText('Email')).toHaveValue('fresh@sportcenter.vn');
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(screen.getByRole('status')).toHaveTextContent('Đăng ký thành công.');
    unmount();

    renderAuthApp({ pathname: ROUTES.LOGIN, state: 'unexpected-state' });
    expect(screen.getByLabelText('Email')).toHaveValue('old.saved@sportcenter.vn');
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('giữ nguyên 4 nút đăng nhập nhanh ở chế độ mock', async () => {
    const user = userEvent.setup();
    renderAuthApp(ROUTES.LOGIN);

    for (const role of Object.values(UserRole)) {
      expect(screen.getByRole('button', { name: USER_ROLE_LABELS[role] })).toBeInTheDocument();
    }

    await user.click(screen.getByRole('button', { name: USER_ROLE_LABELS[UserRole.MEMBER] }));
    expect(
      await screen.findByRole('heading', {
        name: `Dashboard: ${DEMO_USERS[UserRole.MEMBER].email}`,
      }),
    ).toBeInTheDocument();
  });
});
