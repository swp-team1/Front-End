import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound } from 'lucide-react';
import { ROUTES } from '@/shared/constants/routes';
import { authFormError } from '@/features/auth/formErrors';
import { authApi } from '@/features/auth/api/authApi';
import { AuthSplitLayout } from '@/features/auth/components/AuthSplitLayout';

const resetSchema = z
  .object({
    token: z.string().trim().min(1, 'Vui lòng nhập mã xác thực'),
    // Khớp BE ResetPasswordRequest: newPassword 8–72 ký tự.
    newPassword: z
      .string()
      .min(8, 'Mật khẩu mới tối thiểu 8 ký tự')
      .max(72, 'Mật khẩu mới tối đa 72 ký tự')
      .refine((value) => value.trim().length > 0, 'Vui lòng nhập mật khẩu mới'),
    confirmPassword: z.string().min(1, 'Vui lòng nhập lại mật khẩu mới'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['confirmPassword'],
  });

type ResetFormValues = z.infer<typeof resetSchema>;

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const [done, setDone] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: {
      token: searchParams.get('token') ?? '',
    },
  });

  const onSubmit = async (values: ResetFormValues) => {
    setServerError(null);
    try {
      await authApi.resetPassword({ token: values.token, newPassword: values.newPassword });
      setDone(true);
    } catch (error) {
      setServerError(
        authFormError(
          error,
          ['token', 'newPassword'],
          setError,
          'Đặt lại mật khẩu thất bại. Vui lòng thử lại.',
        ),
      );
    }
  };

  return (
    <AuthSplitLayout
      title="Đặt lại mật khẩu"
      subtitle="Nhập mã xác thực và thiết lập mật khẩu mới cho tài khoản của bạn."
      footer={
        <div className="flex items-center justify-center">
          <Link
            to={ROUTES.LOGIN}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 hover:text-emerald-700 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại đăng nhập
          </Link>
        </div>
      }
    >
      {done ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="font-semibold">Cập nhật mật khẩu thành công</p>
                <p className="mt-1 text-emerald-800">
                  Mật khẩu đã được cập nhật thành công. Bạn có thể đăng nhập lại ngay bây giờ.
                </p>
              </div>
            </div>
          </div>

          <Link
            to={ROUTES.LOGIN}
            className="flex w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            Đăng nhập ngay
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
            >
              {serverError}
            </div>
          )}

          <div>
            <label htmlFor="rp-token" className="mb-1.5 block text-sm font-medium text-slate-700">
              Mã xác thực (Token)
            </label>
            <input
              id="rp-token"
              {...register('token')}
              placeholder="Nhập mã xác thực từ email"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
            />
            {errors.token && <p className="mt-1 text-xs text-rose-600">{errors.token.message}</p>}
          </div>

          <div>
            <label htmlFor="rp-pass" className="mb-1.5 block text-sm font-medium text-slate-700">
              Mật khẩu mới
            </label>
            <div className="relative">
              <input
                id="rp-pass"
                type={showNewPassword ? 'text' : 'password'}
                autoComplete="new-password"
                {...register('newPassword')}
                placeholder="Tối thiểu 8 ký tự"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 transition hover:text-slate-600"
              >
                {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.newPassword && (
              <p className="mt-1 text-xs text-rose-600">{errors.newPassword.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="rp-confirm" className="mb-1.5 block text-sm font-medium text-slate-700">
              Xác nhận mật khẩu mới
            </label>
            <div className="relative">
              <input
                id="rp-confirm"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                {...register('confirmPassword')}
                placeholder="Nhập lại mật khẩu mới"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Ẩn xác nhận mật khẩu' : 'Hiện xác nhận mật khẩu'}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 transition hover:text-slate-600"
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="mt-1 text-xs text-rose-600">{errors.confirmPassword.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" />
            {isSubmitting ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
          </button>
        </form>
      )}
    </AuthSplitLayout>
  );
}
