import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiClientError } from '@/shared/types/api';
import { OtpPurpose } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { Button } from '@/shared/components/Button';
import { Notice } from '@/shared/components/Notice';
import { TextField } from '@/shared/components/TextField';
import { authApi } from '../api/authApi';
import { AuthSplitLayout } from '../components/AuthSplitLayout';
import { OtpDigitsInput } from '../components/OtpDigitsInput';
import {
  pendingSchema,
  otpEmail,
  otpError,
  readPendingOtp,
  requestEmailOtp,
  savePendingOtp,
  type PendingOtp,
} from '../pendingOtp';
import { useAuthStore } from '../store/authStore';

const emptyDigits = ['', '', '', '', '', ''];
const purpose = OtpPurpose.EMAIL_VERIFICATION;

export function VerifyOtpPage() {
  const user = useAuthStore((s) => s.user);
  const restoring = useAuthStore((s) => s.restoreStatus);
  if (restoring !== 'idle')
    return (
      <p role="status">
        {restoring === 'failed' ? (
          <Link to={ROUTES.PROFILE}>Quay lại hồ sơ để khôi phục phiên</Link>
        ) : (
          'Đang khôi phục phiên…'
        )}
      </p>
    );
  return <VerificationForm key={user?.id ?? 'guest'} account={user?.email.toLowerCase()} />;
}

function VerificationForm({ account }: { account?: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const registration = account
    ? undefined
    : pendingSchema.safeParse(location.state?.registration).data;
  const [pending, setPending] = useState<PendingOtp | null>(() => {
    const saved = readPendingOtp();
    if (account) return saved?.email === account ? saved : null;
    return saved ?? registration ?? null;
  });
  const prefillEmail =
    !account && typeof location.state?.email === 'string'
      ? location.state.email.trim().toLowerCase()
      : '';
  const [email, setEmail] = useState(account ?? pending?.email ?? prefillEmail);
  const [digits, setDigits] = useState(emptyDigits);
  const [error, setError] = useState(() =>
    registration &&
    registration.email === pending?.email &&
    registration.resendAt === pending.resendAt &&
    typeof location.state.errorCode === 'number'
      ? otpError(location.state.errorCode, 'send')
      : '',
  );
  const [busy, setBusy] = useState<'verify' | 'send' | null>(null);
  const [verified, setVerified] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [attempt, setAttempt] = useState(0);
  const locked = useRef(false);
  const remaining = Math.max(0, Math.ceil(((pending?.resendAt ?? 0) - now) / 1000));
  const counting = remaining > 0;
  useEffect(() => {
    if (!counting) return;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [counting]);

  async function send() {
    if (locked.current || counting) return;
    const address = otpEmail.safeParse(email);
    if (!address.success) {
      setError('Vui lòng nhập email hợp lệ.');
      return;
    }
    locked.current = true;
    setBusy('send');
    setError('');
    try {
      const result = await requestEmailOtp(address.data);
      setNow(Date.now());
      setPending(result.pending);
      setError(result.errorCode === undefined ? '' : otpError(result.errorCode, 'send'));
      if (result.errorCode === undefined) setDigits(emptyDigits);
      setAttempt((n) => n + 1);
    } finally {
      locked.current = false;
      setBusy(null);
    }
  }

  async function verify() {
    const otp = digits.join('');
    if (!pending || locked.current || otp.length !== 6) return;
    locked.current = true;
    setBusy('verify');
    setError('');
    try {
      const result = await authApi.verifyOtp({ email: pending.email, purpose, otp });
      if (
        result.verified !== true ||
        result.purpose !== purpose ||
        result.email.toLowerCase() !== pending.email
      ) {
        setError('Không thể xác nhận kết quả. Vui lòng thử lại.');
        return;
      }
      savePendingOtp(null);
      if (account) setVerified(true);
      else
        navigate(ROUTES.LOGIN, {
          replace: true,
          state: {
            registeredEmail: pending.email,
            successMessage: 'Xác thực email thành công. Vui lòng đăng nhập.',
          },
        });
    } catch (cause) {
      setError(otpError(cause instanceof ApiClientError ? cause.code : 0, 'verify'));
      setDigits(emptyDigits);
      setAttempt((n) => n + 1);
    } finally {
      locked.current = false;
      setBusy(null);
    }
  }

  return (
    <AuthSplitLayout
      title="Xác thực email"
      photo="curl"
      subtitle={
        verified
          ? 'Bạn đã hoàn tất xác thực.'
          : pending
            ? 'Nhập mã gồm 6 chữ số trong email. Mã có hiệu lực trong 5 phút.'
            : 'Yêu cầu mã xác thực cho email đã đăng ký.'
      }
      footer={
        <Link
          className="inline-flex min-h-11 items-center font-semibold text-brand-ink hover:underline"
          to={account ? ROUTES.PROFILE : ROUTES.LOGIN}
        >
          {account ? 'Quay lại hồ sơ' : 'Quay lại đăng nhập'}
        </Link>
      }
    >
      {verified ? (
        <Notice tone="success">Xác thực email thành công.</Notice>
      ) : (
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void (pending ? verify() : send());
          }}
        >
          {pending && (
            <div className="space-y-1">
              {registration?.email === pending.email && (
                <p className="font-semibold">Đăng ký tài khoản thành công.</p>
              )}
              <p className="break-all font-semibold">{pending.email}</p>
              <p className="text-sm text-muted">
                Nếu tài khoản đang hoạt động và chưa vượt giới hạn gửi, hãy kiểm tra hộp thư và thư
                rác.
              </p>
            </div>
          )}
          {error && <Notice tone="danger">{error}</Notice>}
          {pending ? (
            <>
              <OtpDigitsInput
                key={attempt}
                digits={digits}
                disabled={!!busy}
                onChange={(value) => {
                  setDigits(value);
                  setError('');
                }}
              />
              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={!!busy || digits.includes('')}
              >
                {busy === 'verify' ? 'Đang xác thực…' : 'Xác thực'}
              </Button>
              <Button
                variant="secondary"
                className="w-full"
                disabled={!!busy || counting}
                onClick={send}
              >
                {busy === 'send'
                  ? 'Đang gửi…'
                  : remaining
                    ? 'Gửi lại sau ' + remaining + ' giây'
                    : 'Gửi lại mã'}
              </Button>
              {!account && (
                <Button
                  variant="ghost"
                  className="w-full"
                  disabled={!!busy}
                  onClick={() => {
                    setPending(null);
                    setDigits(emptyDigits);
                    setError('');
                    setEmail('');
                  }}
                >
                  Dùng email khác
                </Button>
              )}
            </>
          ) : (
            <>
              <TextField
                id="email"
                label="Email"
                type="email"
                autoComplete="email"
                autoFocus={!account}
                value={email}
                readOnly={!!account}
                disabled={!!busy}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
              />
              <Button type="submit" size="lg" className="w-full" disabled={!!busy}>
                {busy ? 'Đang gửi…' : 'Gửi mã xác thực'}
              </Button>
            </>
          )}
        </form>
      )}
    </AuthSplitLayout>
  );
}
