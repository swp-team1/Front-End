import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiClientError } from '@/shared/types/api';
import { OtpPurpose, UserRole } from '@/shared/constants/enums';
import { DEMO_USERS } from '@/mocks/authMock';
import { authApi } from '../api/authApi';
import { readPendingOtp, savePendingOtp } from '../pendingOtp';
import { useAuthStore } from '../store/authStore';
import { VerifyOtpPage } from './VerifyOtpPage';

const email = 'me@example.test';
const purpose = OtpPurpose.EMAIL_VERIFICATION;
const renderPage = () =>
  render(
    <MemoryRouter>
      <VerifyOtpPage />
    </MemoryRouter>,
  );
const digit = (index: number) => screen.getByLabelText('Chữ số ' + index + ' trên 6');
const submit = () => screen.getByRole('button', { name: 'Xác thực' });
beforeEach(() => {
  sessionStorage.clear();
  savePendingOtp({ email, resendAt: 0 });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  useAuthStore.getState().clearSession();
  sessionStorage.clear();
});

it('điều hướng, xóa, dán mã có số 0 đầu và báo lỗi Việt hóa', async () => {
  const user = userEvent.setup();
  vi.spyOn(authApi, 'verifyOtp')
    .mockRejectedValueOnce(new ApiClientError(400, 'Invalid or expired OTP code'))
    .mockRejectedValueOnce(new ApiClientError(429, 'Too many requests'));
  renderPage();
  expect(digit(1)).toHaveFocus();
  await user.keyboard('04{ArrowLeft}');
  expect(digit(2)).toHaveFocus();
  await user.keyboard('{ArrowRight}{Backspace}');
  expect(digit(2)).toHaveValue('');
  expect(submit()).toBeDisabled();
  await user.paste('012 345');
  expect(digit(6)).toHaveFocus();
  await user.click(submit());
  expect(authApi.verifyOtp).toHaveBeenCalledWith({ email, purpose, otp: '012345' });
  expect(await screen.findByRole('alert')).toHaveTextContent('Mã không đúng hoặc đã hết hạn');
  expect(digit(1)).toHaveFocus();
  await user.paste('012345');
  await user.click(submit());
  expect(await screen.findByRole('alert')).toHaveTextContent('quá nhiều lần');
  expect(readPendingOtp()?.email).toBe(email);
});
it('tải lại giữ mốc 60 giây, không tự gửi và xử lý 429 khi gửi lại', async () => {
  vi.useFakeTimers();
  const send = vi.spyOn(authApi, 'sendOtp').mockRejectedValue(new ApiClientError(429, 'Too many'));
  savePendingOtp({ email, resendAt: Date.now() + 60000 });
  renderPage().unmount();
  renderPage();
  act(() => vi.advanceTimersByTime(59000));
  expect(screen.getByText('Gửi lại sau 1 giây')).toBeDisabled();
  expect(send).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(1000));
  await act(async () => {
    fireEvent.click(screen.getByText('Gửi lại mã'));
  });
  expect(send).toHaveBeenCalledExactlyOnceWith({ email, purpose });
  expect(screen.getByRole('alert')).toHaveTextContent('quá nhiều yêu cầu');
  expect(screen.getByText('Gửi lại sau 60 giây')).toBeDisabled();
});
it('phiên hồ sơ bỏ qua email chờ khác, không thay token sau xác thực', async () => {
  const user = userEvent.setup();
  const account = DEMO_USERS[UserRole.COACH];
  useAuthStore.getState().setSession({
    user: account,
    accessToken: 'test-a',
    refreshToken: 'test-r',
    expiresInSeconds: 900,
    tokenType: 'Bearer',
  });
  const tokens = useAuthStore.getState().tokens;
  vi.spyOn(authApi, 'sendOtp').mockResolvedValue();
  vi.spyOn(authApi, 'verifyOtp').mockResolvedValue({
    email: account.email,
    purpose,
    verified: true,
    verifiedAt: new Date().toISOString(),
  });
  renderPage();
  expect(screen.getByLabelText('Email')).toHaveAttribute('readonly');
  await user.click(screen.getByText('Gửi mã xác thực'));
  expect(authApi.sendOtp).toHaveBeenCalledWith({ email: account.email, purpose });
  await user.paste('012345');
  await user.click(submit());
  expect(await screen.findByText('Xác thực email thành công.')).toBeInTheDocument();
  expect(readPendingOtp()).toBeNull();
  expect(useAuthStore.getState().tokens).toEqual(tokens);
});
it('không xác nhận nhầm địa chỉ hoặc gửi hai lần khi đang chờ', async () => {
  const user = userEvent.setup();
  let finish!: () => void;
  const wait = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const verify = vi.spyOn(authApi, 'verifyOtp').mockImplementation(async () => {
    await wait;
    return {
      email: 'other@example.test',
      purpose,
      verified: true,
      verifiedAt: new Date().toISOString(),
    };
  });
  renderPage();
  await user.paste('012345');
  await user.dblClick(submit());
  expect(verify).toHaveBeenCalledTimes(1);
  finish();
  expect(await screen.findByRole('alert')).toHaveTextContent('Không thể xác nhận');
  expect(readPendingOtp()?.email).toBe(email);
});
it('không dùng state hỏng hay tiết lộ lỗi mạng', async () => {
  sessionStorage.setItem('sportcore_pending_email_otp', '{');
  vi.spyOn(authApi, 'sendOtp').mockRejectedValue(new Error('network error'));
  const user = userEvent.setup();
  renderPage();
  await user.click(screen.getByText('Gửi mã xác thực'));
  expect(authApi.sendOtp).not.toHaveBeenCalled();
  await user.type(screen.getByLabelText('Email'), email);
  await user.click(screen.getByText('Gửi mã xác thực'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Kiểm tra kết nối');
  expect(screen.getByText('Gửi lại mã')).toBeEnabled();
});
it('đổi email rồi nhập lại cùng địa chỉ không gửi thêm trong thời gian chờ', async () => {
  const user = userEvent.setup();
  const send = vi.spyOn(authApi, 'sendOtp');
  savePendingOtp({ email, resendAt: Date.now() + 60000 });
  renderPage();
  await user.click(screen.getByText('Dùng email khác'));
  await user.type(screen.getByLabelText('Email'), email.toUpperCase());
  await user.click(screen.getByText('Gửi mã xác thực'));
  expect(send).not.toHaveBeenCalled();
  expect(screen.getByText(/Gửi lại sau/)).toBeDisabled();
});
