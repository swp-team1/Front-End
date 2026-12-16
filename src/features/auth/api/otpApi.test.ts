import { expect, it, vi } from 'vitest';
import { OtpPurpose } from '@/shared/constants/enums';
import { httpClient } from '@/shared/api/httpClient';
import { authApi } from './authApi';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

it('gửi đúng DTO qua HTTP cả khi mã có số 0 đầu, không dùng dữ liệu mock', async () => {
  const request = { email: 'test@example.test', purpose: OtpPurpose.EMAIL_VERIFICATION };
  const verified = { ...request, verified: true, verifiedAt: new Date().toISOString() };
  const post = vi
    .spyOn(httpClient, 'post')
    .mockResolvedValueOnce({ data: { code: 200, data: null } })
    .mockResolvedValueOnce({ data: { code: 200, data: verified } });
  await authApi.sendOtp(request);
  const result = await authApi.verifyOtp({ ...request, otp: '001234' });
  expect(post.mock.calls).toEqual([
    ['/api/v1/auth/otp/send', request],
    ['/api/v1/auth/otp/verify', { ...request, otp: '001234' }],
  ]);
  expect(result).toEqual(verified);
  post.mockRestore();
});
