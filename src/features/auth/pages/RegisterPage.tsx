import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { ROUTES } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { authFormError } from '@/features/auth/formErrors';
import { authApi } from '@/features/auth/api/authApi';
import { AuthSplitLayout } from '@/features/auth/components/AuthSplitLayout';

const registerSchema = z.object({
  fullName: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(150, 'Họ tên tối đa 150 ký tự'),
  email: z.string().email('Email không hợp lệ').max(255, 'Email tối đa 255 ký tự'),
  phone: z
    .string()
    .trim()
    .min(9, 'Số điện thoại tối thiểu 9 ký tự')
    .max(30, 'Số điện thoại tối đa 30 ký tự'),
  // Khớp BE RegisterRequest: password 8–72 ký tự (@Size(min = 8, max = 72)).
  password: z
    .string()
    .min(8, 'Mật khẩu tối thiểu 8 ký tự')
    .max(72, 'Mật khẩu tối đa 72 ký tự')
    .refine((value) => value.trim().length > 0, 'Vui lòng nhập mật khẩu'),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const response = await authApi.register(values);
      // UC-01: không tự động đăng nhập sau khi đăng ký; thu hồi refresh token vừa cấp
      // để tránh token mồ côi khi chuyển người dùng sang trang Đăng nhập (BR27).
      if (response.refreshToken) {
        await authApi.logout(response.refreshToken).catch(() => {
          // Best-effort: lỗi thu hồi token không chặn luồng chuyển sang Đăng nhập.
        });
      }
      navigate(ROUTES.LOGIN, {
        replace: true,
        state: {
          registeredEmail: response.user.email || values.email.trim(),
          successMessage:
            'Đăng ký tài khoản thành công. Vui lòng đăng nhập bằng tài khoản vừa tạo.',
        },
      });
    } catch (error) {
      if (error instanceof ApiClientError && error.code === 409) {
        setError('email', { type: 'server', message: error.message });
      }
      setServerError(
        authFormError(
          error,
          ['fullName', 'email', 'phone', 'password'],
          setError,
          'Đăng ký thất bại. Vui lòng thử lại.',
        ),
      );
    }
  };

  return (
    <AuthSplitLayout
      activeTab="register"
      title="Đăng ký tài khoản học viên"
      subtitle="Tạo tài khoản mới để đặt lớp, quản lý gói tập và theo dõi tiến độ."
      footer={
        <p className="text-center text-sm text-slate-600">
          Đã có tài khoản?{' '}
          <Link to={ROUTES.LOGIN} className="font-semibold text-emerald-600 hover:underline">
            Đăng nhập
          </Link>
        </p>
      }
    >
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
          <label htmlFor="fullName" className="mb-1.5 block text-sm font-medium text-slate-700">
            Họ và tên
          </label>
          <input
            id="fullName"
            autoComplete="name"
            {...register('fullName')}
            placeholder="Nguyễn Văn A"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
          />
          {errors.fullName && (
            <p className="mt-1 text-xs text-rose-600">{errors.fullName.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="reg-email" className="mb-1.5 block text-sm font-medium text-slate-700">
            Email
          </label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            {...register('email')}
            placeholder="you@sportcenter.vn"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
          />
          {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
        </div>

        <div>
          <label htmlFor="phone" className="mb-1.5 block text-sm font-medium text-slate-700">
            Số điện thoại
          </label>
          <input
            id="phone"
            type="tel"
            autoComplete="tel"
            {...register('phone')}
            placeholder="0912345678"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
          />
          {errors.phone && <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>}
        </div>

        <div>
          <label htmlFor="reg-password" className="mb-1.5 block text-sm font-medium text-slate-700">
            Mật khẩu
          </label>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              {...register('password')}
              placeholder="Tối thiểu 8 ký tự"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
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

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
        >
          <UserPlus className="h-4 w-4" />
          {isSubmitting ? 'Đang xử lý...' : 'Đăng ký'}
        </button>
      </form>
    </AuthSplitLayout>
  );
}
