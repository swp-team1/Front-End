import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { USER_ROLE_LABELS, UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { authFormError } from '@/features/auth/formErrors';
import { ApiClientError } from '@/shared/types/api';
import { authApi } from '@/features/auth/api/authApi';
import { useAuthStore } from '@/features/auth/store/authStore';
import { Button } from '@/shared/components/Button';
import { Notice } from '@/shared/components/Notice';
import { TextField } from '@/shared/components/TextField';
import { AuthSplitLayout } from '@/features/auth/components/AuthSplitLayout';

const REMEMBER_EMAIL_KEY = 'sportcore_remember_email';

const loginSchema = z.object({
  email: z.string().email('Email không hợp lệ'),
  password: z.string().refine((value) => value.trim().length > 0, 'Vui lòng nhập mật khẩu'),
  rememberMe: z.boolean().optional(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

interface LoginLocationState {
  registeredEmail?: string;
  successMessage?: string;
}

function parseLoginLocationState(state: unknown): LoginLocationState {
  if (!state || typeof state !== 'object') return {};
  const record = state as Record<string, unknown>;
  const registeredEmail =
    typeof record.registeredEmail === 'string' && record.registeredEmail.trim().length > 0
      ? record.registeredEmail.trim()
      : undefined;
  const successMessage =
    typeof record.successMessage === 'string' && record.successMessage.trim().length > 0
      ? record.successMessage.trim()
      : undefined;
  return { registeredEmail, successMessage };
}

function getSavedEmail(): string {
  try {
    return window.localStorage.getItem(REMEMBER_EMAIL_KEY) ?? '';
  } catch {
    return '';
  }
}

export function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const authenticate = useAuthStore((s) => s.authenticate);
  const switchDemoRole = useAuthStore((s) => s.switchDemoRole);
  const navState = parseLoginLocationState(location.state);
  const [successMessage, setSuccessMessage] = useState<string | null>(
    navState.successMessage ?? null,
  );
  const [serverError, setServerError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

  const savedEmail = getSavedEmail();
  const initialEmail = navState.registeredEmail ?? savedEmail;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: initialEmail,
      password: '',
      rememberMe: savedEmail.length > 0 && !navState.registeredEmail,
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    setSuccessMessage(null);
    setUnverifiedEmail(null);
    try {
      const ok = await authenticate(() =>
        authApi.login({ email: values.email, password: values.password }),
      );
      if (ok) {
        try {
          if (values.rememberMe) {
            window.localStorage.setItem(REMEMBER_EMAIL_KEY, values.email);
          } else {
            window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
          }
        } catch {
          // Ignore storage quota / privacy mode errors
        }
        navigate(ROUTES.DASHBOARD, { replace: true });
      }
    } catch (error) {
      const code = error instanceof ApiClientError ? error.code : 0;
      if (
        error instanceof ApiClientError &&
        code === 403 &&
        /email is not verified/i.test(error.message)
      ) {
        setUnverifiedEmail(values.email.trim().toLowerCase());
        setServerError(
          'Email chưa được xác thực. Vui lòng xác thực mã OTP trong email trước khi đăng nhập.',
        );
        return;
      }
      setServerError(
        authFormError(
          error,
          ['email', 'password'],
          setError,
          code === 400
            ? 'Thông tin đăng nhập không hợp lệ.'
            : code === 401
              ? 'Email hoặc mật khẩu không đúng.'
              : code === 403
                ? 'Tài khoản không được phép đăng nhập.'
                : code === 429
                  ? 'Bạn đã thử quá nhiều lần. Vui lòng chờ rồi thử lại.'
                  : 'Không thể đăng nhập. Kiểm tra kết nối rồi thử lại.',
          { email: 'Email không hợp lệ.', password: 'Mật khẩu không hợp lệ.' },
        ),
      );
    }
  };

  const handleQuickDemo = (role: UserRole) => {
    switchDemoRole(role);
    navigate(ROUTES.DASHBOARD, { replace: true });
  };

  return (
    <AuthSplitLayout
      title="Trở lại tập thôi"
      subtitle="Đăng nhập để xem lịch, đặt buổi và kiểm tra số buổi còn lại."
      footer={
        <p>
          Chưa có tài khoản?{' '}
          <Link
            to={ROUTES.REGISTER}
            className="inline-flex min-h-11 items-center font-semibold text-brand-ink underline-offset-4 hover:underline"
          >
            Đăng ký học viên
          </Link>
          <Link
            to={ROUTES.VERIFY_OTP}
            className="flex min-h-11 w-fit items-center font-semibold text-brand-ink hover:underline"
          >
            Xác thực email
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4.5" noValidate>
        {successMessage && <Notice tone="success">{successMessage}</Notice>}
        {serverError && (
          <Notice tone="danger">
            <p>{serverError}</p>
            {unverifiedEmail && (
              <p className="mt-1.5">
                <Link
                  to={ROUTES.VERIFY_OTP}
                  state={{ email: unverifiedEmail }}
                  className="font-semibold underline underline-offset-4"
                >
                  Chuyển sang trang xác thực OTP
                </Link>
              </p>
            )}
          </Notice>
        )}

        <TextField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="ban@example.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          id="password"
          label="Mật khẩu"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />

        <div className="flex items-center justify-between gap-3">
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 select-none">
            {/* Chỉ nhớ email trên máy này, không giữ phiên đăng nhập. */}
            <input type="checkbox" {...register('rememberMe')} className="h-5 w-5 accent-brand" />
            <span>Ghi nhớ email</span>
          </label>
          <Link
            to={ROUTES.FORGOT_PASSWORD}
            className="inline-flex min-h-11 items-center font-semibold text-brand-ink underline-offset-4 hover:underline"
          >
            Quên mật khẩu?
          </Link>
        </div>

        <Button type="submit" size="lg" disabled={isSubmitting} className="w-full">
          {isSubmitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </Button>
      </form>

      {USE_MOCK_API && (
        <div className="mt-5 border-t border-line pt-4 text-sm text-muted">
          <p>Chế độ Mock: vào nhanh theo vai trò</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {Object.values(UserRole).map((role) => (
              <Button
                key={role}
                variant="secondary"
                size="sm"
                onClick={() => handleQuickDemo(role)}
              >
                {USER_ROLE_LABELS[role]}
              </Button>
            ))}
          </div>
        </div>
      )}
    </AuthSplitLayout>
  );
}
