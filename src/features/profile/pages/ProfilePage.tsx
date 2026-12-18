import { Link } from 'react-router-dom';
import { ROUTES } from '@/shared/constants/routes';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AccountStatus, USER_ROLE_LABELS, UserRole } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { formatDateTimeVN, formatDateVN } from '@/shared/utils/format';
import { localizeValidationMessage, serverMessage } from '@/shared/utils/serverMessage';
import { Button } from '@/shared/components/Button';
import { Notice } from '@/shared/components/Notice';
import { PageHeader } from '@/shared/components/PageHeader';
import { Panel } from '@/shared/components/Panel';
import { ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TextAreaField } from '@/shared/components/TextAreaField';
import { TextField } from '@/shared/components/TextField';
import { useAuthStore } from '@/features/auth/store/authStore';
import {
  useMyProfile,
  useRequestPasswordReset,
  useResetPassword,
  useUpdateProfile,
} from '@/features/profile/hooks/useProfile';
import type { MyProfile } from '@/features/profile/types';

// Giới hạn độ dài khớp UpdateMyProfileRequest của BE.
const profileSchema = z.object({
  fullName: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(150, 'Họ tên tối đa 150 ký tự'),
  phone: z.string().trim().max(30, 'Số điện thoại tối đa 30 ký tự'),
  fitnessGoal: z.string().trim().max(255, 'Mục tiêu tối đa 255 ký tự'),
  experienceLevel: z.string().trim().max(50, 'Trình độ tối đa 50 ký tự'),
  specialization: z.string().trim().max(255, 'Chuyên môn tối đa 255 ký tự'),
  bio: z.string().trim(),
});
type ProfileFormValues = z.infer<typeof profileSchema>;
const FIELDS = Object.keys(profileSchema.shape) as (keyof ProfileFormValues)[];

const toFormValues = (profile: MyProfile): ProfileFormValues => ({
  fullName: profile.fullName,
  phone: profile.phone ?? '',
  fitnessGoal: profile.memberProfile?.fitnessGoal ?? '',
  experienceLevel: profile.memberProfile?.experienceLevel ?? '',
  specialization: profile.coachProfile?.specialization ?? '',
  bio: profile.coachProfile?.bio ?? '',
});

function ProfileForm({ profile }: { profile: MyProfile }) {
  const update = useUpdateProfile(profile.id);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { dirtyFields, errors, isDirty, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    values: toFormValues(profile),
    resetOptions: { keepDirtyValues: true },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      const saved = await update.mutateAsync({
        ...(dirtyFields.fullName && { fullName: values.fullName }),
        ...(dirtyFields.phone && { phone: values.phone }),
        ...(profile.role === UserRole.MEMBER && {
          ...(dirtyFields.fitnessGoal && { fitnessGoal: values.fitnessGoal }),
          ...(dirtyFields.experienceLevel && { experienceLevel: values.experienceLevel }),
        }),
        ...(profile.role === UserRole.COACH && {
          ...(dirtyFields.specialization && { specialization: values.specialization }),
          ...(dirtyFields.bio && { bio: values.bio }),
        }),
      });
      reset(toFormValues(saved));
    } catch (error) {
      if (!(error instanceof ApiClientError)) return;
      for (const detail of error.errors ?? []) {
        const field = FIELDS.find((name) => name === detail.field);
        if (field) {
          setError(field, {
            type: 'server',
            message: localizeValidationMessage(detail.message, detail.field),
          });
        }
      }
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <fieldset disabled={isSubmitting} className="space-y-4.5">
        {update.isSuccess && !isDirty && <Notice tone="success">Đã lưu hồ sơ.</Notice>}
        {update.isError && <Notice tone="danger">{serverMessage(update.error)}</Notice>}

        <div className="grid gap-4.5 sm:grid-cols-2">
          <TextField
            id="profile-name"
            label="Họ và tên"
            autoComplete="name"
            error={errors.fullName?.message}
            {...register('fullName')}
          />
          <TextField
            id="profile-phone"
            label="Số điện thoại"
            type="tel"
            autoComplete="tel"
            error={errors.phone?.message}
            {...register('phone')}
          />
        </div>

        {profile.role === UserRole.MEMBER && (
          <>
            <TextAreaField
              id="profile-goal"
              label="Mục tiêu tập luyện"
              hint="Mục tiêu và trình độ có thể được gửi đến nhà cung cấp AI khi tạo gợi ý bài tập."
              rows={2}
              placeholder="Ví dụ: tập đều 3 buổi mỗi tuần để tăng sức bền"
              error={errors.fitnessGoal?.message}
              {...register('fitnessGoal')}
            />
            <TextField
              id="profile-level"
              label="Trình độ"
              list="profile-level-options"
              placeholder="Ví dụ: mới bắt đầu"
              error={errors.experienceLevel?.message}
              {...register('experienceLevel')}
            />
            <datalist id="profile-level-options">
              <option value="Mới bắt đầu" />
              <option value="Đã tập 6 tháng đến 1 năm" />
              <option value="Đã tập trên 1 năm" />
            </datalist>
          </>
        )}

        {profile.role === UserRole.COACH && (
          <>
            <TextField
              id="profile-specialization"
              label="Chuyên môn"
              placeholder="Ví dụ: Yoga, Strength"
              error={errors.specialization?.message}
              {...register('specialization')}
            />
            <TextAreaField
              id="profile-bio"
              label="Giới thiệu"
              rows={5}
              placeholder="Kinh nghiệm dạy, chứng chỉ, phong cách lớp học"
              error={errors.bio?.message}
              {...register('bio')}
            />
          </>
        )}

        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={!isDirty || isSubmitting}>
            {isSubmitting ? 'Đang lưu…' : 'Lưu thay đổi'}
          </Button>
          {isDirty && (
            <Button variant="secondary" onClick={() => reset(toFormValues(profile))}>
              Bỏ thay đổi
            </Button>
          )}
        </div>
      </fieldset>
    </form>
  );
}

// Cùng quy tắc với ResetPasswordRequest của BE: mật khẩu 8–72 ký tự.
const passwordSchema = z
  .object({
    token: z.string().trim().min(1, 'Vui lòng nhập mã trong email'),
    newPassword: z
      .string()
      .min(8, 'Tối thiểu 8 ký tự')
      .max(72, 'Tối đa 72 ký tự')
      .refine((password) => password.trim().length > 0, 'Vui lòng nhập mật khẩu mới'),
    confirmPassword: z.string(),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu nhập lại không khớp',
  });

const PASSWORD_ERRORS: Record<string, string> = {
  'Account cannot reset password in its current state':
    'Tài khoản đang bị khóa nên không đổi được mật khẩu.',
};

/** BE chưa có API đổi bằng mật khẩu cũ, nên đổi qua mã gửi tới email (luồng quên mật khẩu). */
function PasswordPanel({ email }: { email: string }) {
  const [codeRequested, setCodeRequested] = useState(false);
  const [resetError, setResetError] = useState<string>();
  const requestCode = useRequestPasswordReset();
  const resetPassword = useResetPassword();
  const {
    register,
    handleSubmit,
    resetField,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { token: '', newPassword: '', confirmPassword: '' },
  });

  const sendCode = () => {
    requestCode.mutate(email, {
      onSuccess: () => {
        setCodeRequested(true);
        setResetError(undefined);
        resetField('token');
      },
    });
  };

  const onSubmit = handleSubmit(async ({ token, newPassword }) => {
    setResetError(undefined);
    try {
      await resetPassword({ token, newPassword });
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.message === 'Invalid or expired password reset token') {
          setError('token', {
            message: 'Mã không đúng hoặc đã hết hạn. Bạn có thể yêu cầu mã mới.',
          });
          return;
        }
        let assignedFieldError = false;
        for (const { field, message } of error.errors ?? []) {
          if (field === 'token' || field === 'newPassword') {
            setError(field, {
              type: 'server',
              message: localizeValidationMessage(message, field),
            });
            assignedFieldError = true;
          }
        }
        if (assignedFieldError) return;
      }
      setResetError(serverMessage(error, PASSWORD_ERRORS));
    }
  });

  const requestError = requestCode.isError ? serverMessage(requestCode.error) : undefined;
  const codeAction = (
    <Button variant="secondary" disabled={requestCode.isPending || isSubmitting} onClick={sendCode}>
      {requestCode.isPending ? 'Đang gửi…' : codeRequested ? 'Gửi lại mã' : 'Gửi mã đổi mật khẩu'}
    </Button>
  );

  return (
    <Panel title="Mật khẩu">
      {codeRequested ? (
        <form onSubmit={onSubmit} noValidate>
          <fieldset disabled={isSubmitting || requestCode.isPending} className="space-y-4">
            <Notice tone="success">
              Đã nhận yêu cầu. Mở hộp thư {email} và dùng mã mới nhất trước thời hạn ghi trong
              email.
            </Notice>
            <TextField
              id="password-token"
              label="Mã trong email"
              autoComplete="one-time-code"
              error={errors.token?.message}
              {...register('token')}
            />
            <TextField
              id="password-new"
              label="Mật khẩu mới"
              type="password"
              passwordName="mật khẩu mới"
              autoComplete="new-password"
              error={errors.newPassword?.message}
              {...register('newPassword')}
            />
            <TextField
              id="password-confirm"
              label="Nhập lại mật khẩu mới"
              type="password"
              passwordName="mật khẩu nhập lại"
              autoComplete="new-password"
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />
            {resetError && <Notice tone="danger">{resetError}</Notice>}
            {requestError && <Notice tone="danger">{requestError}</Notice>}
            <div className="flex flex-wrap gap-3">
              <Button type="submit">{isSubmitting ? 'Đang đổi…' : 'Đổi mật khẩu'}</Button>
              {codeAction}
            </div>
          </fieldset>
        </form>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted">
            Mã đổi mật khẩu sẽ được gửi tới {email}. Sau khi đổi mật khẩu, bạn sẽ được đưa về trang
            đăng nhập. Các thiết bị khác cần đăng nhập lại khi phiên hiện tại hết hạn.
          </p>
          {requestError && <Notice tone="danger">{requestError}</Notice>}
          {codeAction}
        </div>
      )}
    </Panel>
  );
}

export function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const query = useMyProfile(user?.id);
  if (!user) return null;

  const profile = query.data;
  const details: [string, string][] = profile
    ? [
        ['Email', profile.email],
        ['Vai trò', USER_ROLE_LABELS[profile.role]],
        ...(profile.role === UserRole.MEMBER
          ? ([['Mã hội viên', String(profile.id)]] as [string, string][])
          : []),
        ['Đăng nhập gần nhất', profile.lastLoginAt ? formatDateTimeVN(profile.lastLoginAt) : '—'],
        ['Ngày tạo tài khoản', profile.createdAt ? formatDateVN(profile.createdAt) : '—'],
      ]
    : [];

  return (
    <div className="space-y-5">
      <PageHeader title="Hồ sơ cá nhân" />
      {query.isPending && <LoadingRows rows={5} label="Đang tải hồ sơ…" />}
      {query.isError && (
        <ErrorState
          message={serverMessage(query.error, {}, 'Không tải được hồ sơ.')}
          onRetry={() => void query.refetch()}
        />
      )}
      {profile && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
          <Panel title="Thông tin cá nhân">
            <ProfileForm key={profile.id} profile={profile} />
          </Panel>
          <div className="grid gap-5">
            <Panel
              title="Tài khoản"
              action={
                <StatusBadge
                  tone={profile.accountStatus === AccountStatus.ACTIVE ? 'success' : 'warning'}
                  label={
                    profile.accountStatus === AccountStatus.ACTIVE ? 'Đang hoạt động' : 'Đã khóa'
                  }
                />
              }
            >
              <dl className="divide-y divide-line">
                {details.map(([label, value]) => (
                  <div key={label} className="flex flex-wrap justify-between gap-x-4 py-2">
                    <dt className="text-muted">{label}</dt>
                    <dd className="min-w-0 font-semibold break-words tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              {profile.accountStatus === AccountStatus.ACTIVE && profile.email && (
                <Link
                  to={ROUTES.VERIFY_OTP}
                  className="inline-flex min-h-11 items-center font-semibold text-brand-ink hover:underline"
                >
                  Xác thực email
                </Link>
              )}
              {profile.role === UserRole.MEMBER && (
                <p className="mt-3 text-sm text-muted">
                  Đọc mã hội viên cho huấn luyện viên khi điểm danh hoặc nhận giáo án riêng.
                </p>
              )}
            </Panel>
            <PasswordPanel key={profile.email} email={profile.email} />
          </div>
        </div>
      )}
    </div>
  );
}
