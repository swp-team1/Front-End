import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft } from 'lucide-react';
import { ROUTES } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { authFormError } from '@/features/auth/formErrors';
import { authApi } from '@/features/auth/api/authApi';
import { Button } from '@/shared/components/Button';
import { buttonClass } from '@/shared/components/buttonClass';
import { Notice } from '@/shared/components/Notice';
import { TextField } from '@/shared/components/TextField';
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
      if (
        error instanceof ApiClientError &&
        error.message === 'Invalid or expired password reset token'
      ) {
        const message =
          'Mã đặt lại mật khẩu không đúng hoặc đã hết hạn. Vui lòng yêu cầu mã mới.';
        setError('token', { type: 'server', message });
        setServerError(message);
        return;
      }
      setServerError(
        authFormError(
          error,
          ['token', 'newPassword'],
          setError,
          'Đặt lại mật khẩu thất bại. Vui lòng thử lại.',
          {
            token: 'Mã xác thực không hợp lệ.',
            newPassword: 'Mật khẩu mới phải có từ 8 đến 72 ký tự.',
          },
        ),
      );
    }
  };

  return (
    <AuthSplitLayout
      title="Đặt lại mật khẩu"
      subtitle="Nhập mã xác thực và thiết lập mật khẩu mới cho tài khoản của bạn."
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
      {done ? (
        <div className="space-y-4.5">
          <Notice tone="success" title="Cập nhật mật khẩu thành công">
            Mật khẩu đã được cập nhật thành công. Bạn có thể đăng nhập lại ngay bây giờ.
          </Notice>
          <Link to={ROUTES.LOGIN} className={buttonClass('primary', 'lg', 'w-full')}>
            Đăng nhập ngay
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4.5" noValidate>
          {serverError && <Notice tone="danger">{serverError}</Notice>}
          <TextField
            id="rp-token"
            label="Mã xác thực (Token)"
            placeholder="Nhập mã xác thực từ email"
            error={errors.token?.message}
            {...register('token')}
          />
          <TextField
            id="rp-pass"
            label="Mật khẩu mới"
            type="password"
            passwordName="mật khẩu mới"
            autoComplete="new-password"
            placeholder="Tối thiểu 8 ký tự"
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />
          <TextField
            id="rp-confirm"
            label="Xác nhận mật khẩu mới"
            type="password"
            passwordName="xác nhận mật khẩu"
            autoComplete="new-password"
            placeholder="Nhập lại mật khẩu mới"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
          <Button type="submit" size="lg" disabled={isSubmitting} className="w-full">
            {isSubmitting ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
          </Button>
        </form>
      )}
    </AuthSplitLayout>
  );
}
