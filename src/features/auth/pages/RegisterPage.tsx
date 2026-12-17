import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ROUTES } from '@/shared/constants/routes';
import { authFormError } from '@/features/auth/formErrors';
import { ApiClientError } from '@/shared/types/api';
import { requestEmailOtp, savePendingOtp } from '@/features/auth/pendingOtp';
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
      const email = (response.user.email || values.email).trim().toLowerCase();
      // Một yêu cầu trước khi tạo tài khoản có thể đã được BE bỏ qua.
      savePendingOtp({ email, resendAt: 0 });
      // Không đưa token đăng ký vào phiên. Thu hồi refresh token theo BR27.
      const [delivery] = await Promise.all([
        requestEmailOtp(email),
        response.refreshToken
          ? authApi.logout(response.refreshToken).catch(() => undefined)
          : undefined,
      ]);
      navigate(ROUTES.VERIFY_OTP, {
        replace: true,
        state: { registration: delivery.pending, errorCode: delivery.errorCode },
      });
    } catch (error) {
      const code = error instanceof ApiClientError ? error.code : 0;
      if (code === 409 && error instanceof ApiClientError) {
        const hasPhoneFieldError = error.errors?.some((item) => item.field === 'phone') ?? false;
        const hasEmailFieldError = error.errors?.some((item) => item.field === 'email') ?? false;
        const isPhoneConflict =
          hasPhoneFieldError || /phone|số điện thoại/i.test(error.message);
        const isEmailConflict =
          !isPhoneConflict && (hasEmailFieldError || /email/i.test(error.message));

        if (isPhoneConflict) {
          const message = 'Số điện thoại đã được đăng ký. Vui lòng dùng số điện thoại khác.';
          setError('phone', { type: 'server', message });
          setServerError(message);
          return;
        }
        if (isEmailConflict) {
          const message = 'Email đã được đăng ký. Hãy đăng nhập hoặc xác thực email.';
          setError('email', { type: 'server', message });
          setServerError(message);
          return;
        }
        setServerError('Email hoặc số điện thoại đã được đăng ký. Vui lòng kiểm tra lại.');
        return;
      }
      setServerError(
        authFormError(
          error,
          ['email', 'password', 'phone', 'fullName'],
          setError,
          code === 400
            ? 'Thông tin đăng ký không hợp lệ. Vui lòng kiểm tra lại.'
            : code === 429
              ? 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.'
              : 'Chưa thể đăng ký. Kiểm tra kết nối rồi thử lại.',
          {
            email: 'Email không hợp lệ.',
            password: 'Mật khẩu phải có từ 8 đến 72 ký tự.',
            fullName: 'Họ và tên không hợp lệ.',
            phone: 'Số điện thoại không hợp lệ.',
          },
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
