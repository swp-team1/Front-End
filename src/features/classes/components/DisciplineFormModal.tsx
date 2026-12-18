import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { Modal } from '@/shared/components/Modal';
import { ApiClientError } from '@/shared/types/api';
import { localizeValidationMessage } from '@/shared/utils/serverMessage';
import { localizeClassError } from '@/features/classes/classErrors';
import type { Discipline, DisciplinePayload } from '@/features/classes/types';

const disciplineFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tên bộ môn.')
    .max(100, 'Tên bộ môn không được vượt quá 100 ký tự.'),
  description: z.string().max(1000, 'Mô tả không được vượt quá 1000 ký tự.').optional(),
  isActive: z.boolean(),
});

type DisciplineFormValues = z.infer<typeof disciplineFormSchema>;

interface DisciplineFormModalProps {
  open: boolean;
  editingDiscipline: Discipline | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: DisciplinePayload) => Promise<void>;
}

const VALID_FORM_FIELDS = new Set<keyof DisciplineFormValues>(['name', 'description', 'isActive']);

export function DisciplineFormModal({
  open,
  editingDiscipline,
  isSubmitting,
  onClose,
  onSubmit,
}: DisciplineFormModalProps) {
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<DisciplineFormValues>({
    resolver: zodResolver(disciplineFormSchema),
    defaultValues: {
      name: '',
      description: '',
      isActive: true,
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (editingDiscipline) {
      reset({
        name: editingDiscipline.name,
        description: editingDiscipline.description ?? '',
        isActive: editingDiscipline.isActive,
      });
    } else {
      reset({
        name: '',
        description: '',
        isActive: true,
      });
    }
  }, [open, editingDiscipline, reset]);

  if (!open) return null;

  const isEditMode = editingDiscipline !== null;

  const handleFormSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await onSubmit({
        name: values.name.trim(),
        description: values.description?.trim() ? values.description.trim() : null,
        isActive: values.isActive,
      });
    } catch (error) {
      if (error instanceof ApiClientError) {
        let mappedField = false;
        if (error.errors && error.errors.length > 0) {
          for (const detail of error.errors) {
            if (VALID_FORM_FIELDS.has(detail.field as keyof DisciplineFormValues)) {
              setError(detail.field as keyof DisciplineFormValues, {
                type: 'server',
                message: localizeValidationMessage(detail.message, detail.field),
              });
              mappedField = true;
            }
          }
        }
        const localized = localizeClassError(error, 'Không thể lưu bộ môn. Vui lòng thử lại.');
        const normalizedMsg = error.message.toLowerCase();
        if (
          !mappedField &&
          error.code === 409 &&
          (normalizedMsg.includes('name') ||
            normalizedMsg.includes('exists') ||
            normalizedMsg.includes('tên') ||
            normalizedMsg.includes('tồn tại'))
        ) {
          setError('name', {
            type: 'server',
            message: 'Tên bộ môn đã tồn tại trong hệ thống.',
          });
          mappedField = true;
        }
        if (!mappedField) {
          setServerError(localized);
        }
      } else {
        setServerError('Đã có lỗi xảy ra. Vui lòng thử lại.');
      }
    }
  });

  return (
    <Modal
      title={isEditMode ? 'Chỉnh sửa bộ môn' : 'Thêm bộ môn mới'}
      description={
        isEditMode
          ? 'Cập nhật tên, mô tả hoặc trạng thái hoạt động của bộ môn.'
          : 'Tạo bộ môn thể thao mới để gắn cho các lớp học tại trung tâm.'
      }
      onClose={onClose}
      busy={isSubmitting}
    >
      <form onSubmit={handleFormSubmit} className="space-y-4" noValidate>
        {serverError && (
          <div
            role="alert"
            className="rounded-md border border-danger/40 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger"
          >
            {serverError}
          </div>
        )}

        <div>
          <label
            htmlFor="discipline-name"
            className="mb-1.5 block text-sm font-medium text-content"
          >
            Tên bộ môn <span className="text-danger">*</span>
          </label>
          <input
            id="discipline-name"
            type="text"
            maxLength={100}
            placeholder="Ví dụ: Yoga & Pilates, Boxing, Bơi lội..."
            {...register('name')}
            className="field w-full"
          />
          {errors.name && (
            <p className="mt-1 text-xs font-medium text-danger">{errors.name.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="discipline-description"
            className="mb-1.5 block text-sm font-medium text-content"
          >
            Mô tả bộ môn
          </label>
          <textarea
            id="discipline-description"
            rows={3}
            placeholder="Mô tả ngắn gọn về mục tiêu tập luyện hoặc đặc thù bộ môn..."
            {...register('description')}
            className="field w-full"
          />
          {errors.description && (
            <p className="mt-1 text-xs font-medium text-danger">{errors.description.message}</p>
          )}
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-raised p-3.5">
          <input
            type="checkbox"
            {...register('isActive')}
            className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
          />
          <span className="text-sm">
            <span className="block font-medium text-content">Đang hoạt động</span>
            <span className="block text-xs text-muted">
              Chỉ những bộ môn đang hoạt động mới có thể được chọn khi tạo hoặc cập nhật lớp học.
            </span>
          </span>
        </label>

        <div className="flex items-center justify-end gap-2.5 border-t border-line pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="btn btn-secondary"
          >
            Hủy
          </button>
          <button type="submit" disabled={isSubmitting} className="btn btn-primary">
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditMode ? 'Lưu thay đổi' : 'Tạo bộ môn'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
