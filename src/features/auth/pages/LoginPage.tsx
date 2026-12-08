import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Eye, EyeOff, LogIn } from 'lucide-react';
import { USER_ROLE_LABELS, UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { authFormError } from '@/features/auth/formErrors';
import { authApi } from '@/features/auth/api/authApi';
import { useAuthStore } from '@/features/auth/store/authStore';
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
  const [showPassword, setShowPassword] = useState(false);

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
      setServerError(
        authFormError(
          error,
          ['email', 'password'],
          setError,
          'Không thể đăng nhập. Vui lòng thử lại.',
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
      activeTab="login"
      title="Chào mừng trở lại"
      subtitle="Đăng nhập để quản lý lịch tập, gói hội viên và hoạt động trung tâm."
      footer={
        <p className="text-center text-sm text-slate-600">
          Chưa có tài khoản?{' '}
          <Link to={ROUTES.REGISTER} className="font-semibold text-emerald-600 hover:underline">
            Đăng ký học viên
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {successMessage && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>{successMessage}</span>
          </div>
        )}

        {serverError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {serverError}
          </div>
        )}

        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            {...register('email')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
            placeholder="you@sportcenter.vn"
          />
          {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">
            Mật khẩu
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              {...register('password')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              placeholder="••••••••"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 transition hover:text-slate-600"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && (
            <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-600 select-none">
            <input
              type="checkbox"
              {...register('rememberMe')}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 accent-emerald-600 focus:ring-emerald-500"
            />
            <span>Ghi nhớ đăng nhập</span>
          </label>
          <Link
            to={ROUTES.FORGOT_PASSWORD}
            className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 hover:underline"
          >
            Quên mật khẩu?
          </Link>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
        >
          <LogIn className="h-4 w-4" />
          {isSubmitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </button>
      </form>

      {USE_MOCK_API && (
        <div className="mt-6 border-t border-slate-200 pt-5">
          <p className="mb-2.5 text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Đăng nhập nhanh (Chế độ Mock)
          </p>
          <div className="grid grid-cols-2 gap-2">
            {Object.values(UserRole).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => handleQuickDemo(role)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
              >
                {USER_ROLE_LABELS[role]}
              </button>
            ))}
          </div>
        </div>
      )}
    </AuthSplitLayout>
  );
}
