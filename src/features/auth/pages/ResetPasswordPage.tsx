import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ROUTES } from '@/shared/constants/routes';
import { authFormError } from '@/features/auth/formErrors';
import { authApi } from '@/features/auth/api/authApi';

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
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Đặt lại mật khẩu</h1>
        <p className="mt-1 text-sm text-slate-500">
          Nhập mã đặt lại mật khẩu và mật khẩu mới cho tài khoản của bạn.
        </p>

        {done ? (
          <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            Mật khẩu đã được cập nhật thành công. Bạn có thể đăng nhập lại ngay bây giờ.
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            {serverError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
              >
                {serverError}
              </div>
            )}

            <div>
              <label htmlFor="rp-token" className="mb-1 block text-sm font-medium text-slate-700">
                Mã xác thực (Token)
              </label>
              <input
                id="rp-token"
                {...register('token')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
              {errors.token && <p className="mt-1 text-xs text-rose-600">{errors.token.message}</p>}
            </div>

            <div>
              <label htmlFor="rp-pass" className="mb-1 block text-sm font-medium text-slate-700">
                Mật khẩu mới
              </label>
              <input
                id="rp-pass"
                type="password"
                {...register('newPassword')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
              {errors.newPassword && (
                <p className="mt-1 text-xs text-rose-600">{errors.newPassword.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="rp-confirm" className="mb-1 block text-sm font-medium text-slate-700">
                Xác nhận mật khẩu mới
              </label>
              <input
                id="rp-confirm"
                type="password"
                {...register('confirmPassword')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-xs text-rose-600">{errors.confirmPassword.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {isSubmitting ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
            </button>
          </form>
        )}

        <p className="mt-5 text-center text-sm text-slate-600">
          <Link to={ROUTES.LOGIN} className="font-medium text-emerald-600 hover:underline">
            Quay lại đăng nhập
          </Link>
        </p>
      </div>
    </div>
  );
}
