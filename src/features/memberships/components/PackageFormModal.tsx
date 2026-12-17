import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '@/shared/components/Modal';
import { PackageType } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { localizeValidationMessage, serverMessage } from '@/shared/utils/serverMessage';
import {
  DEFAULT_PT_SESSION_DURATION_MINUTES,
  PT_SESSION_DURATION_OPTIONS,
  resolvePackageType,
} from '@/features/memberships/constants';
import { useCreatePackage, useUpdatePackage } from '@/features/memberships/hooks/useMemberships';
import type { MembershipPackage, MembershipPackagePayload } from '@/features/memberships/types';

const VALID_PT_DURATIONS = new Set<number>(PT_SESSION_DURATION_OPTIONS);

// Khớp @Valid của MembershipPackageRequest bên BE
const packageFormSchema = z
  .object({
    packageType: z.enum([PackageType.GROUP_CLASS, PackageType.PERSONAL_TRAINING]),
    name: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập tên gói thành viên')
      .max(120, 'Tên gói tối đa 120 ký tự'),
    description: z.string().max(1000, 'Mô tả tối đa 1000 ký tự'),
    price: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập giá gói')
      .refine((v) => /^\d+$/.test(v) && Number(v) >= 1, 'Giá gói phải là số nguyên dương (VND)')
      .refine((v) => Number(v) <= 9_999_999_999, 'Giá gói vượt quá giới hạn cho phép'),
    durationDays: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập thời hạn gói')
      .refine(
        (v) => /^\d+$/.test(v) && Number(v) >= 1,
        'Thời hạn gói phải là số nguyên dương (ngày)',
      ),
    unlimitedSessions: z.boolean(),
    sessionLimit: z.string().trim(),
    sessionDurationMinutes: z.string().trim(),
    isActive: z.boolean(),
  })
  .superRefine((data, ctx) => {
    const isPt = data.packageType === PackageType.PERSONAL_TRAINING;
    if (isPt) {
      if (!data.sessionLimit) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['sessionLimit'],
          message: 'Gói PT 1-1 bắt buộc nhập số buổi tập',
        });
      } else if (!/^\d+$/.test(data.sessionLimit) || Number(data.sessionLimit) < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['sessionLimit'],
          message: 'Số buổi phải là số nguyên dương',
        });
      }
      const parsedDuration = Number(data.sessionDurationMinutes);
      if (!/^\d+$/.test(data.sessionDurationMinutes) || !VALID_PT_DURATIONS.has(parsedDuration)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['sessionDurationMinutes'],
          message: 'Thời lượng mỗi buổi PT phải là 30, 45, 60 hoặc 90 phút',
        });
      }
    } else if (!data.unlimitedSessions) {
      if (!data.sessionLimit) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['sessionLimit'],
          message: 'Vui lòng nhập số buổi hoặc chọn không giới hạn',
        });
      } else if (!/^\d+$/.test(data.sessionLimit) || Number(data.sessionLimit) < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['sessionLimit'],
          message: 'Số buổi phải là số nguyên dương',
        });
      }
    }
  });

type PackageFormValues = z.infer<typeof packageFormSchema>;
type FormFieldName = keyof PackageFormValues;

const MAPPABLE_FIELDS: readonly FormFieldName[] = [
  'packageType',
  'name',
  'description',
  'price',
  'durationDays',
  'sessionLimit',
  'sessionDurationMinutes',
  'isActive',
];

const inputClass = 'field mt-1 w-full';

interface PackageFormModalProps {
  open: boolean;
  editingPackage: MembershipPackage | null;
  onClose: () => void;
  onSaved?: (saved: MembershipPackage, mode: 'create' | 'update') => void;
}

export function PackageFormModal({
  open,
  editingPackage,
  onClose,
  onSaved,
}: PackageFormModalProps) {
  const createPackage = useCreatePackage();
  const updatePackage = useUpdatePackage();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PackageFormValues>({
    resolver: zodResolver(packageFormSchema),
    defaultValues: {
      packageType: PackageType.GROUP_CLASS,
      name: '',
      description: '',
      price: '',
      durationDays: '30',
      unlimitedSessions: true,
      sessionLimit: '',
      sessionDurationMinutes: String(DEFAULT_PT_SESSION_DURATION_MINUTES),
      isActive: true,
    },
  });

  const packageType = useWatch({ control, name: 'packageType' });
  const unlimitedSessions = useWatch({ control, name: 'unlimitedSessions' });
  const isPt = packageType === PackageType.PERSONAL_TRAINING;

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (editingPackage) {
      const resolvedType = resolvePackageType(editingPackage.packageType);
      const editingIsPt = resolvedType === PackageType.PERSONAL_TRAINING;
      reset({
        packageType: resolvedType,
        name: editingPackage.name,
        description: editingPackage.description ?? '',
        price: String(editingPackage.price),
        durationDays: String(editingPackage.durationDays),
        unlimitedSessions: editingIsPt ? false : editingPackage.sessionLimit === null,
        sessionLimit:
          editingPackage.sessionLimit !== null ? String(editingPackage.sessionLimit) : '',
        sessionDurationMinutes: String(
          editingPackage.sessionDurationMinutes ?? DEFAULT_PT_SESSION_DURATION_MINUTES,
        ),
        isActive: editingPackage.isActive,
      });
    } else {
      reset({
        packageType: PackageType.GROUP_CLASS,
        name: '',
        description: '',
        price: '',
        durationDays: '30',
        unlimitedSessions: true,
        sessionLimit: '',
        sessionDurationMinutes: String(DEFAULT_PT_SESSION_DURATION_MINUTES),
        isActive: true,
      });
    }
  }, [open, editingPackage, reset]);

  if (!open) return null;

  const isEdit = editingPackage !== null;
  const isPending = isSubmitting || createPackage.isPending || updatePackage.isPending;

  const onSubmit = async (values: PackageFormValues) => {
    setServerError(null);
    const submittingPt = values.packageType === PackageType.PERSONAL_TRAINING;
    const payload: MembershipPackagePayload = {
      packageType: values.packageType,
      name: values.name.trim(),
      description: values.description.trim() || null,
      price: Number(values.price),
      durationDays: Number(values.durationDays),
      sessionLimit: submittingPt
        ? Number(values.sessionLimit)
        : values.unlimitedSessions
          ? null
          : Number(values.sessionLimit),
      sessionDurationMinutes: submittingPt ? Number(values.sessionDurationMinutes) : null,
      isActive: values.isActive,
    };

    try {
      const saved = isEdit
        ? await updatePackage.mutateAsync({ id: editingPackage.id, payload })
        : await createPackage.mutateAsync(payload);
      onSaved?.(saved, isEdit ? 'update' : 'create');
      onClose();
    } catch (error) {
      if (error instanceof ApiClientError) {
        for (const detail of error.errors ?? []) {
          const matchedField = MAPPABLE_FIELDS.find((field) => field === detail.field);
          if (matchedField) {
            setError(matchedField, {
              type: 'server',
              message: localizeValidationMessage(detail.message, detail.field),
            });
          }
        }
        const localized = serverMessage(error, {}, 'Không thể lưu gói thành viên. Vui lòng thử lại.');
        if (error.code === 409) {
          setError('name', { type: 'server', message: localized });
        }
        setServerError(localized);
      } else {
        setServerError('Không thể lưu gói thành viên. Vui lòng thử lại.');
      }
    }
  };

  return (
    <Modal
      title={isEdit ? 'Chỉnh sửa gói thành viên' : 'Tạo gói thành viên mới'}
      description={
        isEdit
          ? 'Thay đổi giá, thời hạn hoặc thời lượng buổi chỉ áp dụng cho lượt đăng ký mới.'
          : 'Thiết lập loại gói (Lớp nhóm hoặc PT 1-1), thời hạn và giới hạn buổi sử dụng.'
      }
      onClose={onClose}
      busy={isPending}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div
            role="alert"
            className="rounded-md border border-danger/40 bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
          >
            {serverError}
          </div>
        )}

        <div>
          <label htmlFor="pkg-type" className="block text-sm font-medium text-content">
            Loại gói tập <span className="text-danger">*</span>
          </label>
          <select
            id="pkg-type"
            {...register('packageType', {
              onChange: (event: React.ChangeEvent<HTMLSelectElement>) => {
                if (event.target.value === PackageType.PERSONAL_TRAINING) {
                  setValue('unlimitedSessions', false, { shouldValidate: true });
                }
              },
            })}
            className={inputClass}
          >
            <option value={PackageType.GROUP_CLASS}>Gói lớp nhóm (Group Class)</option>
            <option value={PackageType.PERSONAL_TRAINING}>Gói PT 1-1 (Personal Training)</option>
          </select>
          <p className="mt-1 text-xs text-muted">
            {isPt
              ? 'Gói PT 1-1 dùng riêng để đặt lịch 1-1 với huấn luyện viên, không dùng chung lượt với gói lớp nhóm.'
              : 'Gói lớp nhóm dùng để đặt chỗ các buổi học theo lịch trung tâm.'}
          </p>
          {errors.packageType && (
            <p className="mt-1 text-xs text-danger">{errors.packageType.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="pkg-name" className="block text-sm font-medium text-content">
            Tên gói thành viên <span className="text-danger">*</span>
          </label>
          <input
            id="pkg-name"
            type="text"
            placeholder="Ví dụ: Gói Quý Pro (90 ngày)"
            {...register('name')}
            className={inputClass}
          />
          {errors.name && <p className="mt-1 text-xs text-danger">{errors.name.message}</p>}
        </div>

        <div>
          <label htmlFor="pkg-description" className="block text-sm font-medium text-content">
            Mô tả quyền lợi
          </label>
          <textarea
            id="pkg-description"
            rows={3}
            placeholder="Mô tả ngắn quyền lợi đi kèm của gói tập..."
            {...register('description')}
            className={inputClass}
          />
          {errors.description && (
            <p className="mt-1 text-xs text-danger">{errors.description.message}</p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pkg-price" className="block text-sm font-medium text-content">
              Giá gói (VND) <span className="text-danger">*</span>
            </label>
            <input
              id="pkg-price"
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              placeholder="650000"
              {...register('price')}
              className={inputClass}
            />
            {errors.price && <p className="mt-1 text-xs text-danger">{errors.price.message}</p>}
          </div>

          <div>
            <label htmlFor="pkg-duration" className="block text-sm font-medium text-content">
              Thời hạn (ngày) <span className="text-danger">*</span>
            </label>
            <input
              id="pkg-duration"
              type="number"
              min="1"
              step="1"
              placeholder="30"
              {...register('durationDays')}
              className={inputClass}
            />
            {errors.durationDays && (
              <p className="mt-1 text-xs text-danger">{errors.durationDays.message}</p>
            )}
          </div>
        </div>

        <div className="space-y-3 rounded-lg border border-line bg-raised p-3.5">
          {!isPt && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-content select-none">
              <input
                type="checkbox"
                {...register('unlimitedSessions')}
                className="h-5 w-5 shrink-0 accent-brand"
              />
              <span>Không giới hạn số buổi tập</span>
            </label>
          )}

          {(isPt || !unlimitedSessions) && (
            <div className={isPt ? 'grid gap-4 sm:grid-cols-2' : ''}>
              <div>
                <label htmlFor="pkg-session-limit" className="block text-xs font-medium text-muted">
                  {isPt ? 'Số buổi PT' : 'Số buổi tập tối đa'}{' '}
                  <span className="text-danger">*</span>
                </label>
                <input
                  id="pkg-session-limit"
                  type="number"
                  min="1"
                  step="1"
                  placeholder={isPt ? 'Ví dụ: 10' : 'Ví dụ: 12'}
                  {...register('sessionLimit')}
                  className={inputClass}
                />
                {errors.sessionLimit && (
                  <p className="mt-1 text-xs text-danger">{errors.sessionLimit.message}</p>
                )}
              </div>

              {isPt && (
                <div>
                  <label
                    htmlFor="pkg-session-duration"
                    className="block text-xs font-medium text-muted"
                  >
                    Thời lượng mỗi buổi PT <span className="text-danger">*</span>
                  </label>
                  <select
                    id="pkg-session-duration"
                    {...register('sessionDurationMinutes')}
                    className={inputClass}
                  >
                    {PT_SESSION_DURATION_OPTIONS.map((minutes) => (
                      <option key={minutes} value={String(minutes)}>
                        {minutes} phút
                      </option>
                    ))}
                  </select>
                  {errors.sessionDurationMinutes && (
                    <p className="mt-1 text-xs text-danger">
                      {errors.sessionDurationMinutes.message}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {isPt && (
            <p className="text-xs text-muted">
              Thời lượng mỗi buổi được lưu cố định vào gói đăng ký tại thời điểm mua, không ảnh
              hưởng quyền lợi học viên đã mua trước đó.
            </p>
          )}
        </div>

        <div className="flex items-center justify-between rounded-md border border-line px-3.5 py-2.5">
          <div>
            <p className="text-sm font-medium text-content">Trạng thái mở bán</p>
            <p className="text-xs text-muted">
              Tắt để tạm ẩn gói khỏi danh sách mua mới của học viên.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-content select-none">
            <input
              type="checkbox"
              {...register('isActive')}
              className="h-5 w-5 shrink-0 accent-brand"
            />
            <span>Đang mở bán</span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-line pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="btn btn-secondary"
          >
            Hủy
          </button>
          <button type="submit" disabled={isPending} className="btn btn-primary">
            {isPending ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Tạo gói tập'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
