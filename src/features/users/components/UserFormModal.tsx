import { useEffect, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Modal } from '@/shared/components/Modal';
import { AccountStatus, USER_ROLE_LABELS, UserRole } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { localizeValidationMessage, serverMessage } from '@/shared/utils/serverMessage';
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
  // FR-07: Lễ tân chỉ được tạo tài khoản MEMBER với trạng thái ACTIVE
  memberOnly?: boolean;
  onClose: () => void;
}

const inputClass = 'field mt-1 w-full';

export function UserFormModal({
  open,
  editingUser,
  defaultRole,
  memberOnly = false,
  onClose,
}: UserFormModalProps) {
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
        role: memberOnly ? UserRole.MEMBER : defaultRole,
        accountStatus: AccountStatus.ACTIVE,
      });
    }
  }, [open, editingUser, defaultRole, memberOnly, reset, resetRoleForm]);

  if (!open) return null;

  // Nút "Tạo người dùng" / "Tạo thành viên" → POST /api/v1/users
  const onCreate = async (values: CreateUserValues) => {
    try {
      await createUser.mutateAsync({
        ...values,
        phone: values.phone || undefined,
        role: memberOnly ? UserRole.MEMBER : values.role,
        accountStatus: memberOnly ? AccountStatus.ACTIVE : values.accountStatus,
      });
      onClose();
    } catch (error) {
      if (error instanceof ApiClientError && error.errors?.length) {
        let mappedFieldError = false;
        for (const fieldError of error.errors) {
          if (FORM_FIELDS.includes(fieldError.field as FormField)) {
            setError(fieldError.field as FormField, {
              message: localizeValidationMessage(fieldError.message, fieldError.field),
            });
            mappedFieldError = true;
          }
        }
        if (mappedFieldError) return;
      }
      if (error instanceof ApiClientError && error.code === 409) {
        if (/phone|số điện thoại/i.test(error.message)) {
          const message = 'Số điện thoại đã được đăng ký. Vui lòng dùng số điện thoại khác.';
          setError('phone', { message });
          setError('root', { message });
          return;
        }
        if (/email/i.test(error.message)) {
          const message = 'Email đã được đăng ký. Vui lòng dùng email khác.';
          setError('email', { message });
          setError('root', { message });
          return;
        }
      }
      setError('root', {
        message: serverMessage(error, {}, 'Không thể tạo người dùng. Vui lòng thử lại.'),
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
        message: serverMessage(error, {}, 'Không thể đổi vai trò. Vui lòng thử lại.'),
      });
    }
  };

  return (
    <Modal
      title={
        editingUser ? 'Đổi vai trò' : memberOnly ? 'Thêm thành viên mới' : 'Thêm người dùng mới'
      }
      description={
        <>
          {editingUser
            ? `${editingUser.fullName} · ${editingUser.email}`
            : memberOnly
              ? 'Tạo tài khoản hội viên mới tại quầy lễ tân.'
              : 'Tạo tài khoản cho thành viên, huấn luyện viên hoặc nhân viên.'}
        </>
      }
      onClose={onClose}
      busy={editingUser ? roleForm.formState.isSubmitting : isSubmitting}
    >
      {editingUser ? (
        <form onSubmit={roleForm.handleSubmit(onChangeRole)} className="space-y-4">
          {roleForm.formState.errors.root?.message && (
            <div className="rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-xs text-danger">
              {roleForm.formState.errors.root.message}
            </div>
          )}
          <div>
            <label htmlFor="user-new-role" className="block text-xs font-medium text-content">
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
            <div className="rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-xs text-danger">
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

          {!memberOnly && (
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
          )}

          <ModalActions
            onClose={onClose}
            submitting={isSubmitting}
            label={memberOnly ? 'Tạo thành viên' : 'Tạo người dùng'}
          />
        </form>
      )}
    </Modal>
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
      <label htmlFor={id} className="block text-xs font-medium text-content">
        {label}
      </label>
      {children}
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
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
    <div className="flex items-center justify-end gap-2.5 border-t border-line pt-4">
      <button type="button" onClick={onClose} className="btn btn-secondary">
        Hủy
      </button>
      <button type="submit" disabled={submitting} className="btn btn-primary">
        {submitting ? 'Đang lưu...' : label}
      </button>
    </div>
  );
}
