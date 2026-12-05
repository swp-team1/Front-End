import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ROUTES } from '@/shared/constants/routes';
import { authFormError } from '@/features/auth/formErrors';
import { authApi } from '@/features/auth/api/authApi';

const forgotSchema = z.object({
  email: z.string().email('Email không hợp lệ'),
});

type ForgotFormValues = z.infer<typeof forgotSchema>;

export function ForgotPasswordPage() {
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
  });

  const onSubmit = async (values: ForgotFormValues) => {
    setServerError(null);
    try {
      // BE trả data: null với cả email có và không có tài khoản.
      await authApi.forgotPassword(values.email);
      setSubmittedEmail(values.email);
    } catch (error) {
      setServerError(
        authFormError(error, ['email'], setError, 'Không gửi được yêu cầu. Vui lòng thử lại.'),
      );
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Quên mật khẩu</h1>
        <p className="mt-1 text-sm text-slate-500">
          Nhập email đăng ký để nhận hướng dẫn đặt lại mật khẩu.
        </p>

        {submittedEmail ? (
          <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            Yêu cầu đặt lại mật khẩu cho <strong>{submittedEmail}</strong> đã được ghi nhận.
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
              <label htmlFor="fp-email" className="mb-1 block text-sm font-medium text-slate-700">
                Email
              </label>
              <input
                id="fp-email"
                type="email"
                {...register('email')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
              {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {isSubmitting ? 'Đang gửi...' : 'Gửi yêu cầu'}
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
