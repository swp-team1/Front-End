import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ROUTES } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { authFormError } from '@/features/auth/formErrors';
import { authApi } from '@/features/auth/api/authApi';
import { Button } from '@/shared/components/Button';
import { Notice } from '@/shared/components/Notice';
import { TextField } from '@/shared/components/TextField';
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
      title="Bắt đầu tập"
      subtitle="Tạo tài khoản học viên để mua gói và đặt buổi."
      photo="curl"
      footer={
        <p>
          Đã có tài khoản?{' '}
          <Link
            to={ROUTES.LOGIN}
            className="inline-flex min-h-11 items-center font-semibold text-brand-ink underline-offset-4 hover:underline"
          >
            Đăng nhập
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4.5" noValidate>
        {serverError && <Notice tone="danger">{serverError}</Notice>}

        <TextField
          id="fullName"
          label="Họ và tên"
          autoComplete="name"
          placeholder="Nguyễn Văn A"
          error={errors.fullName?.message}
          {...register('fullName')}
        />
        <TextField
          id="reg-email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="ban@example.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          id="phone"
          label="Số điện thoại"
          type="tel"
          autoComplete="tel"
          placeholder="0912345678"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <TextField
          id="reg-password"
          label="Mật khẩu"
          type="password"
          autoComplete="new-password"
          placeholder="Tối thiểu 8 ký tự"
          error={errors.password?.message}
          {...register('password')}
        />

        <Button type="submit" size="lg" disabled={isSubmitting} className="w-full">
          {isSubmitting ? 'Đang xử lý...' : 'Đăng ký'}
        </Button>
      </form>
    </AuthSplitLayout>
  );
}
