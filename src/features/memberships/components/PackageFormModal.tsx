import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X } from 'lucide-react';
import { ApiClientError } from '@/shared/types/api';
import { useCreatePackage, useUpdatePackage } from '@/features/memberships/hooks/useMemberships';
import type { MembershipPackage, MembershipPackagePayload } from '@/features/memberships/types';

// Khớp @Valid của MembershipPackageRequest bên BE
const packageFormSchema = z
  .object({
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
    isActive: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (!data.unlimitedSessions) {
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
  'name',
  'description',
  'price',
  'durationDays',
  'sessionLimit',
  'isActive',
];

const inputClass =
  'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15';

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
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PackageFormValues>({
    resolver: zodResolver(packageFormSchema),
    defaultValues: {
      name: '',
      description: '',
      price: '',
      durationDays: '30',
      unlimitedSessions: true,
      sessionLimit: '',
      isActive: true,
    },
  });

  const unlimitedSessions = useWatch({ control, name: 'unlimitedSessions' });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (editingPackage) {
      reset({
        name: editingPackage.name,
        description: editingPackage.description ?? '',
        price: String(editingPackage.price),
        durationDays: String(editingPackage.durationDays),
        unlimitedSessions: editingPackage.sessionLimit === null,
        sessionLimit:
          editingPackage.sessionLimit !== null ? String(editingPackage.sessionLimit) : '',
        isActive: editingPackage.isActive,
      });
    } else {
      reset({
        name: '',
        description: '',
        price: '',
        durationDays: '30',
        unlimitedSessions: true,
        sessionLimit: '',
        isActive: true,
      });
    }
  }, [open, editingPackage, reset]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isEdit = editingPackage !== null;
  const isPending = isSubmitting || createPackage.isPending || updatePackage.isPending;

  const onSubmit = async (values: PackageFormValues) => {
    setServerError(null);
    const payload: MembershipPackagePayload = {
      name: values.name.trim(),
      description: values.description.trim() || null,
      price: Number(values.price),
      durationDays: Number(values.durationDays),
      sessionLimit: values.unlimitedSessions ? null : Number(values.sessionLimit),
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
            setError(matchedField, { type: 'server', message: detail.message });
          }
        }
        if (error.code === 409) {
          setError('name', { type: 'server', message: error.message });
        }
        setServerError(error.message);
      } else {
        setServerError('Không thể lưu gói thành viên. Vui lòng thử lại.');
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="package-form-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isPending) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 id="package-form-modal-title" className="text-base font-semibold text-slate-900">
              {isEdit ? 'Chỉnh sửa gói thành viên' : 'Tạo gói thành viên mới'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {isEdit
                ? 'Thay đổi giá hoặc thời hạn chỉ áp dụng cho lượt đăng ký mới.'
                : 'Thiết lập thông tin gói tập, thời hạn và giới hạn buổi sử dụng.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            aria-label="Đóng hộp thoại"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 px-6 py-5" noValidate>
          {serverError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
            >
              {serverError}
            </div>
          )}

          <div>
            <label htmlFor="pkg-name" className="block text-sm font-medium text-slate-700">
              Tên gói thành viên <span className="text-rose-500">*</span>
            </label>
            <input
              id="pkg-name"
              type="text"
              placeholder="Ví dụ: Gói Quý Pro (90 ngày)"
              {...register('name')}
              className={inputClass}
            />
            {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
          </div>

          <div>
            <label htmlFor="pkg-description" className="block text-sm font-medium text-slate-700">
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
              <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pkg-price" className="block text-sm font-medium text-slate-700">
                Giá gói (VND) <span className="text-rose-500">*</span>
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
              {errors.price && <p className="mt-1 text-xs text-rose-600">{errors.price.message}</p>}
            </div>

            <div>
              <label htmlFor="pkg-duration" className="block text-sm font-medium text-slate-700">
                Thời hạn (ngày) <span className="text-rose-500">*</span>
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
                <p className="mt-1 text-xs text-rose-600">{errors.durationDays.message}</p>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 select-none">
              <input
                type="checkbox"
                {...register('unlimitedSessions')}
                className="h-4 w-4 rounded border-slate-300 accent-emerald-600"
              />
              <span>Không giới hạn số buổi tập</span>
            </label>

            {!unlimitedSessions && (
              <div className="mt-3">
                <label
                  htmlFor="pkg-session-limit"
                  className="block text-xs font-medium text-slate-600"
                >
                  Số buổi tập tối đa <span className="text-rose-500">*</span>
                </label>
                <input
                  id="pkg-session-limit"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="Ví dụ: 12"
                  {...register('sessionLimit')}
                  className={inputClass}
                />
                {errors.sessionLimit && (
                  <p className="mt-1 text-xs text-rose-600">{errors.sessionLimit.message}</p>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5">
            <div>
              <p className="text-sm font-medium text-slate-800">Trạng thái mở bán</p>
              <p className="text-xs text-slate-500">
                Tắt để tạm ẩn gói khỏi danh sách mua mới của học viên.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
              <input
                type="checkbox"
                {...register('isActive')}
                className="h-4 w-4 rounded border-slate-300 accent-emerald-600"
              />
              <span>Đang mở bán</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {isPending ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Tạo gói tập'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
