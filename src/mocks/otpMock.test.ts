import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { OtpPurpose, UserRole } from '@/shared/constants/enums';
import { DEMO_USERS } from './authMock';
import { mockSendOtp, mockVerifyOtp, resetOtpMock, MOCK_EMAIL_OTP } from './otpMock';

const request = {
  email: DEMO_USERS[UserRole.MEMBER].email,
  purpose: OtpPurpose.EMAIL_VERIFICATION,
};
const verify = (otp = MOCK_EMAIL_OTP) => mockVerifyOtp({ ...request, otp });
beforeEach(() => {
  vi.useFakeTimers();
  resetOtpMock();
});
afterEach(() => {
  vi.useRealTimers();
});

it('gửi im lặng cho địa chỉ không tồn tại, không tạo mã', () => {
  const unknown = { ...request, email: 'unknown@example.test' };
  expect(mockSendOtp(unknown)).toEqual(mockSendOtp(request));
  expect(() => mockVerifyOtp({ ...unknown, otp: MOCK_EMAIL_OTP })).toThrow(
    expect.objectContaining({ code: 400 }),
  );
});
it('phân biệt mục đích, chuẩn hóa email, dùng một lần', () => {
  mockSendOtp({ ...request, email: request.email.toUpperCase() });
  expect(() =>
    mockVerifyOtp({ ...request, purpose: OtpPurpose.LOGIN_VERIFICATION, otp: MOCK_EMAIL_OTP }),
  ).toThrow();
  expect(verify().data).toEqual({
    ...request,
    verified: true,
    verifiedAt: new Date().toISOString(),
  });
  expect(() => verify()).toThrow();
});
it('lần sai thứ năm trả 400, mã bị vô hiệu và cooldown không cấp lại', () => {
  mockSendOtp(request);
  for (let i = 0; i < 5; i++)
    expect(() => verify('000000')).toThrow(expect.objectContaining({ code: 400 }));
  vi.advanceTimersByTime(59999);
  expect(mockSendOtp(request).code).toBe(200);
  expect(() => verify()).toThrow();
  vi.advanceTimersByTime(2);
  mockSendOtp(request);
  expect(verify().data.verified).toBe(true);
});
it('gửi trong cooldown không kéo dài hạn mã', () => {
  mockSendOtp(request);
  vi.advanceTimersByTime(30000);
  mockSendOtp(request);
  vi.advanceTimersByTime(270000);
  expect(() => verify()).toThrow();
});
it('tối đa 5 lần cấp mã trong cửa sổ một giờ', () => {
  for (let i = 0; i < 5; i++) {
    mockSendOtp(request);
    verify();
    vi.advanceTimersByTime(61000);
  }
  expect(mockSendOtp(request).code).toBe(200);
  expect(() => verify()).toThrow();
  vi.advanceTimersByTime(3600000);
  mockSendOtp(request);
  expect(verify().data.verified).toBe(true);
});
