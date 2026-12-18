import { z } from 'zod';
import { ApiClientError } from '@/shared/types/api';
import { OtpPurpose } from '@/shared/constants/enums';
import { authApi } from './api/authApi';

const key = 'sportcore_pending_email_otp';
export const pendingSchema = z.object({
  email: z.string().trim().email().max(255).toLowerCase(),
  resendAt: z.number().finite().nonnegative(),
});
export type PendingOtp = z.infer<typeof pendingSchema>;
export const otpEmail = pendingSchema.shape.email;

export function readPendingOtp(): PendingOtp | null {
  try {
    const parsed = pendingSchema.safeParse(JSON.parse(sessionStorage.getItem(key) ?? 'null'));
    if (!parsed.success || parsed.data.resendAt > Date.now() + 60000) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function savePendingOtp(value: PendingOtp | null) {
  try {
    if (value)
      sessionStorage.setItem(key, JSON.stringify({ email: value.email, resendAt: value.resendAt }));
    else sessionStorage.removeItem(key);
  } catch {
    // Vẫn có thể tiếp tục bằng state của trang khi trình duyệt chặn Web Storage.
  }
}

export function otpError(code: number, action: 'send' | 'verify') {
  if (code === 429)
    return action === 'verify'
      ? 'Bạn đã thử quá nhiều lần. Hãy yêu cầu mã mới.'
      : 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng chờ rồi thử lại.';
  if (code === 400)
    return action === 'verify'
      ? 'Mã không đúng hoặc đã hết hạn. Kiểm tra lại hoặc yêu cầu mã mới.'
      : 'Email không hợp lệ. Vui lòng kiểm tra lại.';
  return action === 'verify'
    ? 'Chưa thể xác thực. Kiểm tra kết nối rồi thử lại.'
    : 'Chưa thể gửi mã. Kiểm tra kết nối rồi gửi lại.';
}

export async function requestEmailOtp(email: string) {
  const previous = readPendingOtp();
  if (previous?.email === email && previous.resendAt > Date.now()) {
    return { pending: previous, errorCode: undefined };
  }
  let errorCode: number | undefined;
  try {
    await authApi.sendOtp({ email, purpose: OtpPurpose.EMAIL_VERIFICATION });
  } catch (cause) {
    errorCode = cause instanceof ApiClientError ? cause.code : 0;
  }
  const wait = errorCode === undefined || errorCode === 429;
  const pending = { email, resendAt: wait ? Date.now() + 60000 : 0 };
  savePendingOtp(pending);
  return { pending, errorCode };
}
