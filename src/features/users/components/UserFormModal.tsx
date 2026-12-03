import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import {
  AccountStatus,
  SubscriptionStatus,
  USER_ROLE_LABELS,
  UserRole,
} from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { useCreateUser, useUpdateUser } from '@/features/users/hooks/useUsers';
import type { UserItem } from '@/features/users/types';

const userFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Họ và tên phải có ít nhất 2 ký tự'),
  email: z.string().trim().email('Email không hợp lệ'),
  phone: z
    .string()
    .trim()
    .min(9, 'Số điện thoại phải có ít nhất 9 ký tự')
    .max(20, 'Số điện thoại quá dài'),
  role: z.nativeEnum(UserRole),
  accountStatus: z.nativeEnum(AccountStatus),
  membershipStatus: z.nativeEnum(SubscriptionStatus).nullable(),
});

type UserFormValues = z.infer<typeof userFormSchema>;

interface UserFormModalProps {
  open: boolean;
  editingUser: UserItem | null;
  defaultRole: UserRole;
  onClose: () => void;
}

export function UserFormModal({
  open,
  editingUser,
  defaultRole,
  onClose,
}: UserFormModalProps) {
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<UserFormValues>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      role: defaultRole,
      accountStatus: AccountStatus.ACTIVE,
      membershipStatus: SubscriptionStatus.ACTIVE,
    },
  });

  const watchedRole = watch('role');

  useEffect(() => {
    if (!open) return;
    if (editingUser) {
      reset({
        fullName: editingUser.fullName,
        email: editingUser.email,
        phone: editingUser.phone,
        role: editingUser.role,
        accountStatus: editingUser.accountStatus,
        membershipStatus: editingUser.membershipStatus ?? SubscriptionStatus.ACTIVE,
      });
    } else {
      reset({
        fullName: '',
        email: '',
        phone: '',
        role: defaultRole,
        accountStatus: AccountStatus.ACTIVE,
        membershipStatus: defaultRole === UserRole.MEMBER ? SubscriptionStatus.ACTIVE : null,
      });
    }
  }, [open, editingUser, defaultRole, reset]);

  if (!open) return null;

  const onSubmit = async (values: UserFormValues) => {
    const payload = {
      ...values,
      membershipStatus:
        values.role === UserRole.MEMBER
          ? (values.membershipStatus ?? SubscriptionStatus.ACTIVE)
          : null,
    };

    try {
      if (editingUser) {
        await updateUser.mutateAsync({ id: editingUser.id, ...payload });
      } else {
        await createUser.mutateAsync(payload);
      }
      onClose();
    } catch (error) {
      if (error instanceof ApiClientError && error.errors?.length) {
        for (const fieldError of error.errors) {
          if (
            fieldError.field === 'fullName' ||
            fieldError.field === 'email' ||
            fieldError.field === 'phone' ||
            fieldError.field === 'role' ||
            fieldError.field === 'accountStatus' ||
            fieldError.field === 'membershipStatus'
          ) {
            setError(fieldError.field, { message: fieldError.message });
          }
        }
        return;
      }
      setError('root', {
        message: error instanceof Error ? error.message : 'Không thể lưu thông tin người dùng',
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 id="user-modal-title" className="text-lg font-semibold text-slate-900">
              {editingUser ? 'Chỉnh sửa người dùng' : 'Thêm người dùng mới'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {editingUser
                ? `Cập nhật hồ sơ cho mã ${editingUser.code}`
                : 'Tạo tài khoản mới cho thành viên, huấn luyện viên hoặc nhân viên.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Đóng hộp thoại"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
          {errors.root?.message && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {errors.root.message}
            </div>
          )}

          <div>
            <label htmlFor="user-fullName" className="block text-xs font-medium text-slate-700">
              Họ và tên
            </label>
            <input
              id="user-fullName"
              type="text"
              placeholder="Nguyễn Văn A"
              {...register('fullName')}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
            />
            {errors.fullName && (
              <p className="mt-1 text-xs text-rose-600">{errors.fullName.message}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="user-email" className="block text-xs font-medium text-slate-700">
                Email
              </label>
              <input
                id="user-email"
                type="email"
                placeholder="email@sportcore.vn"
                {...register('email')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              />
              {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
            </div>

            <div>
              <label htmlFor="user-phone" className="block text-xs font-medium text-slate-700">
                Số điện thoại
              </label>
              <input
                id="user-phone"
                type="text"
                placeholder="0912 345 678"
                {...register('phone')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              />
              {errors.phone && <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="user-role" className="block text-xs font-medium text-slate-700">
                Vai trò
              </label>
              <select
                id="user-role"
                {...register('role')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              >
                {Object.values(UserRole).map((role) => (
                  <option key={role} value={role}>
                    {USER_ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="user-accountStatus"
                className="block text-xs font-medium text-slate-700"
              >
                Trạng thái tài khoản
              </label>
              <select
                id="user-accountStatus"
                {...register('accountStatus')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              >
                <option value={AccountStatus.ACTIVE}>Đang hoạt động</option>
                <option value={AccountStatus.INACTIVE}>Ngừng hoạt động</option>
                <option value={AccountStatus.LOCKED}>Đã khóa</option>
              </select>
            </div>
          </div>

          {watchedRole === UserRole.MEMBER && (
            <div>
              <label
                htmlFor="user-membershipStatus"
                className="block text-xs font-medium text-slate-700"
              >
                Trạng thái gói tập
              </label>
              <select
                id="user-membershipStatus"
                {...register('membershipStatus')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              >
                <option value={SubscriptionStatus.ACTIVE}>Đang hoạt động</option>
                <option value={SubscriptionStatus.EXPIRED}>Hết hạn</option>
                <option value={SubscriptionStatus.PENDING_PAYMENT}>Chờ thanh toán</option>
                <option value={SubscriptionStatus.CANCELLED}>Đã hủy</option>
              </select>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {isSubmitting
                ? 'Đang lưu...'
                : editingUser
                  ? 'Lưu thay đổi'
                  : 'Tạo người dùng'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
