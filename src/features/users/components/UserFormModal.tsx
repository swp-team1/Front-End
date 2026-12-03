import { useEffect, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { AccountStatus, USER_ROLE_LABELS, UserRole } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { useCreateUser, useUpdateUserRole } from '@/features/users/hooks/useUsers';
import type { UserItem } from '@/features/users/types';

// Validate format giống @Valid của CreateUserRequest bên BE; BE vẫn kiểm tra lại.
const createUserSchema = z.object({
  fullName: z.string().trim().min(1, 'Vui lòng nhập họ và tên').max(150, 'Tối đa 150 ký tự'),
  email: z.string().trim().email('Email không hợp lệ').max(255, 'Tối đa 255 ký tự'),
  phone: z.string().trim().max(30, 'Tối đa 30 ký tự'),
  password: z.string().min(8, 'Mật khẩu từ 8 ký tự').max(72, 'Mật khẩu tối đa 72 ký tự'),
  role: z.nativeEnum(UserRole),
  accountStatus: z.nativeEnum(AccountStatus),
});

type CreateUserValues = z.infer<typeof createUserSchema>;
type FormField = keyof CreateUserValues;
const FORM_FIELDS: FormField[] = [
  'fullName',
  'email',
  'phone',
  'password',
  'role',
  'accountStatus',
];

interface UserFormModalProps {
  open: boolean;
  // null = tạo mới; có giá trị = chỉ đổi vai trò (BE không có API sửa hồ sơ người khác)
  editingUser: UserItem | null;
  defaultRole: UserRole;
  onClose: () => void;
}

const inputClass =
  'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15';

export function UserFormModal({ open, editingUser, defaultRole, onClose }: UserFormModalProps) {
  const createUser = useCreateUser();
  const updateRole = useUpdateUserRole();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema),
  });

  // Form đổi vai trò dùng một useForm riêng cho gọn
  const roleForm = useForm<{ role: UserRole }>();
  const resetRoleForm = roleForm.reset;

  useEffect(() => {
    if (!open) return;
    if (editingUser) {
      resetRoleForm({ role: editingUser.role });
    } else {
      reset({
        fullName: '',
        email: '',
        phone: '',
        password: '',
        role: defaultRole,
        accountStatus: AccountStatus.ACTIVE,
      });
    }
  }, [open, editingUser, defaultRole, reset, resetRoleForm]);

  if (!open) return null;

  // Nút "Tạo người dùng" → POST /api/v1/users
  const onCreate = async (values: CreateUserValues) => {
    try {
      await createUser.mutateAsync({ ...values, phone: values.phone || undefined });
      onClose();
    } catch (error) {
      if (error instanceof ApiClientError && error.errors?.length) {
        for (const fieldError of error.errors) {
          if (FORM_FIELDS.includes(fieldError.field as FormField)) {
            setError(fieldError.field as FormField, { message: fieldError.message });
          }
        }
        return;
      }
      setError('root', {
        message: error instanceof Error ? error.message : 'Không thể tạo người dùng',
      });
    }
  };

  // Nút "Lưu vai trò" → PATCH /api/v1/users/{id}/role
  const onChangeRole = async ({ role }: { role: UserRole }) => {
    if (!editingUser) return;
    try {
      await updateRole.mutateAsync({ userId: editingUser.id, role });
      onClose();
    } catch (error) {
      roleForm.setError('root', {
        message: error instanceof Error ? error.message : 'Không thể đổi vai trò',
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
              {editingUser ? 'Đổi vai trò' : 'Thêm người dùng mới'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {editingUser
                ? `${editingUser.fullName} · ${editingUser.email}`
                : 'Tạo tài khoản cho thành viên, huấn luyện viên hoặc nhân viên.'}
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

        {editingUser ? (
          <form onSubmit={roleForm.handleSubmit(onChangeRole)} className="mt-4 space-y-4">
            {roleForm.formState.errors.root?.message && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {roleForm.formState.errors.root.message}
              </div>
            )}
            <div>
              <label htmlFor="user-new-role" className="block text-xs font-medium text-slate-700">
                Vai trò mới
              </label>
              <select id="user-new-role" {...roleForm.register('role')} className={inputClass}>
                {Object.values(UserRole).map((role) => (
                  <option key={role} value={role}>
                    {USER_ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
            </div>
            <ModalActions
              onClose={onClose}
              submitting={roleForm.formState.isSubmitting}
              label="Lưu vai trò"
            />
          </form>
        ) : (
          <form onSubmit={handleSubmit(onCreate)} className="mt-4 space-y-4">
            {errors.root?.message && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {errors.root.message}
              </div>
            )}

            <Field id="user-fullName" label="Họ và tên" error={errors.fullName?.message}>
              <input
                id="user-fullName"
                type="text"
                placeholder="Nguyễn Văn A"
                {...register('fullName')}
                className={inputClass}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="user-email" label="Email" error={errors.email?.message}>
                <input
                  id="user-email"
                  type="email"
                  placeholder="email@sportcore.vn"
                  {...register('email')}
                  className={inputClass}
                />
              </Field>
              <Field id="user-phone" label="Số điện thoại" error={errors.phone?.message}>
                <input
                  id="user-phone"
                  type="text"
                  placeholder="0912345678"
                  {...register('phone')}
                  className={inputClass}
                />
              </Field>
            </div>

            <Field id="user-password" label="Mật khẩu ban đầu" error={errors.password?.message}>
              <input
                id="user-password"
                type="password"
                autoComplete="new-password"
                {...register('password')}
                className={inputClass}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="user-role" label="Vai trò" error={errors.role?.message}>
                <select id="user-role" {...register('role')} className={inputClass}>
                  {Object.values(UserRole).map((role) => (
                    <option key={role} value={role}>
                      {USER_ROLE_LABELS[role]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                id="user-accountStatus"
                label="Trạng thái tài khoản"
                error={errors.accountStatus?.message}
              >
                <select
                  id="user-accountStatus"
                  {...register('accountStatus')}
                  className={inputClass}
                >
                  <option value={AccountStatus.ACTIVE}>Đang hoạt động</option>
                  <option value={AccountStatus.INACTIVE}>Ngừng hoạt động</option>
                  <option value={AccountStatus.LOCKED}>Đã khóa</option>
                </select>
              </Field>
            </div>

            <ModalActions onClose={onClose} submitting={isSubmitting} label="Tạo người dùng" />
          </form>
        )}
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-slate-700">
        {label}
      </label>
      {children}
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}

function ModalActions({
  onClose,
  submitting,
  label,
}: {
  onClose: () => void;
  submitting: boolean;
  label: string;
}) {
  return (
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
        disabled={submitting}
        className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
      >
        {submitting ? 'Đang lưu...' : label}
      </button>
    </div>
  );
}
