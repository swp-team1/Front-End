import { expect, it, vi } from 'vitest';
import { OtpPurpose } from '@/shared/constants/enums';
import { httpClient } from '@/shared/api/httpClient';
import { authApi, EMAIL_DELIVERY_TIMEOUT_MS } from './authApi';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

it('gửi đúng DTO qua HTTP cả khi mã có số 0 đầu, đặt timeout 30000ms cho sendOtp và không dùng mock', async () => {
  const request = { email: 'test@example.test', purpose: OtpPurpose.EMAIL_VERIFICATION };
  const verified = { ...request, verified: true, verifiedAt: new Date().toISOString() };
  const post = vi
    .spyOn(httpClient, 'post')
    .mockResolvedValueOnce({ data: { code: 200, data: null } })
    .mockResolvedValueOnce({ data: { code: 200, data: verified } });
  await authApi.sendOtp(request);
  const result = await authApi.verifyOtp({ ...request, otp: '001234' });
  expect(EMAIL_DELIVERY_TIMEOUT_MS).toBe(30_000);
  expect(post.mock.calls).toEqual([
    ['/api/v1/auth/otp/send', request, { timeout: 30_000 }],
    ['/api/v1/auth/otp/verify', { ...request, otp: '001234' }],
  ]);
  expect(result).toEqual(verified);
  post.mockRestore();
});

it('đặt timeout 30000ms riêng cho forgotPassword ở chế độ API thật', async () => {
  const post = vi
    .spyOn(httpClient, 'post')
    .mockResolvedValueOnce({ data: { code: 200, data: null } });
  await authApi.forgotPassword('member@sportcenter.vn');
  expect(post.mock.calls).toEqual([
    ['/api/v1/auth/forgot-password', { email: 'member@sportcenter.vn' }, { timeout: 30_000 }],
  ]);
  post.mockRestore();
});
