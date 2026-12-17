import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import type { SendOtpRequest, VerifyOtpRequest, VerifyOtpResponse } from '@/features/auth/types';
import { isActiveMockEmail } from './authMock';

export const MOCK_EMAIL_OTP = '123456';
interface Mailbox {
  sent: number[];
  active?: { expiresAt: number; attempts: number };
}
const mailboxes = new Map<string, Mailbox>();
export function resetOtpMock() {
  mailboxes.clear();
}

export function mockSendOtp({ email, purpose }: SendOtpRequest): ApiResponse<null> {
  const response = {
    code: 200,
    message: 'Nếu tài khoản đang hoạt động, bạn sẽ nhận được mã qua email.',
    data: null,
  };
  const address = email.trim().toLowerCase();
  if (!isActiveMockEmail(address)) return response;
  const key = purpose + ':' + address;
  const box: Mailbox = mailboxes.get(key) ?? { sent: [] };
  const now = Date.now();
  box.sent = box.sent.filter((time) => time >= now - 3600000);
  if (box.sent.length >= 5 || box.sent.some((time) => time >= now - 60000)) return response;
  box.sent.push(now);
  box.active = { expiresAt: now + 300000, attempts: 0 };
  mailboxes.set(key, box);
  return response;
}

export function mockVerifyOtp(payload: VerifyOtpRequest): ApiResponse<VerifyOtpResponse> {
  const email = payload.email.trim().toLowerCase();
  const { purpose, otp } = payload;
  const box = mailboxes.get(purpose + ':' + email);
  const now = Date.now();
  const invalid = new ApiClientError(400, 'Mã không đúng hoặc đã hết hạn.');
  if (!box?.active) throw invalid;
  if (box.active.expiresAt <= now) {
    delete box.active;
    throw invalid;
  }
  if (!/^\d{6}$/.test(otp)) throw invalid;
  if (otp !== MOCK_EMAIL_OTP) {
    // BE đánh dấu đã dùng ngay ở lần sai thứ năm, vẫn trả 400.
    if (++box.active.attempts >= 5) delete box.active;
    throw invalid;
  }
  delete box.active;
  return {
    code: 200,
    message: 'Đã xác thực mã.',
    data: { email, purpose, verified: true, verifiedAt: new Date(now).toISOString() },
  };
}
