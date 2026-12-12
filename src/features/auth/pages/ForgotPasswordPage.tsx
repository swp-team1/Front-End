import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft } from 'lucide-react';
import { ROUTES } from '@/shared/constants/routes';
import { authFormError } from '@/features/auth/formErrors';
import { authApi } from '@/features/auth/api/authApi';
import { Button } from '@/shared/components/Button';
import { buttonClass } from '@/shared/components/buttonClass';
import { Notice } from '@/shared/components/Notice';
import { TextField } from '@/shared/components/TextField';
import { AuthSplitLayout } from '@/features/auth/components/AuthSplitLayout';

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
    <AuthSplitLayout
      title="Quên mật khẩu"
      subtitle="Nhập email đăng ký để nhận hướng dẫn và mã đặt lại mật khẩu."
      footer={
        <Link
          to={ROUTES.LOGIN}
          className="inline-flex min-h-11 items-center font-semibold text-brand-ink underline-offset-4 hover:underline gap-1.5"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay lại đăng nhập
        </Link>
      }
    >
      {submittedEmail ? (
        <div className="space-y-4.5">
          <Notice tone="success" title="Đã ghi nhận yêu cầu">
            Yêu cầu đặt lại mật khẩu cho <strong>{submittedEmail}</strong> đã được ghi nhận. Vui
            lòng kiểm tra hộp thư để lấy mã xác thực.
          </Notice>
          <Link to={ROUTES.RESET_PASSWORD} className={buttonClass('primary', 'lg', 'w-full')}>
            Nhập mã đặt lại mật khẩu
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4.5" noValidate>
          {serverError && <Notice tone="danger">{serverError}</Notice>}
          <TextField
            id="fp-email"
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="ban@example.com"
            error={errors.email?.message}
            {...register('email')}
          />
          <Button type="submit" size="lg" disabled={isSubmitting} className="w-full">
            {isSubmitting ? 'Đang gửi...' : 'Gửi yêu cầu'}
          </Button>
        </form>
      )}
    </AuthSplitLayout>
  );
}
