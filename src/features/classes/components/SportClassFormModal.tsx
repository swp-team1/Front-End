import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle, Info, Loader2 } from 'lucide-react';
import { Modal } from '@/shared/components/Modal';
import { ApiClientError } from '@/shared/types/api';
import { localizeValidationMessage } from '@/shared/utils/serverMessage';
import { localizeClassError } from '@/features/classes/classErrors';
import { useFutureScheduledSessions } from '@/features/classes/hooks/useClasses';
import type { Discipline, SportClass, SportClassPayload } from '@/features/classes/types';

const sportClassFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tên lớp học.')
    .max(150, 'Tên lớp học không được vượt quá 150 ký tự.'),
  disciplineId: z
    .string()
    .trim()
    .min(1, 'Vui lòng chọn một bộ môn đang hoạt động.')
    .refine((value) => /^[1-9]\d*$/.test(value), {
      message: 'Bộ môn được chọn không hợp lệ.',
    }),
  maxCapacity: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập sĩ số tối đa của lớp.')
    .refine((value) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 10000, {
      message: 'Sĩ số tối đa phải là số nguyên từ 1 đến 10.000.',
    }),
  description: z.string().max(1000, 'Mô tả không được vượt quá 1000 ký tự.').optional(),
  isActive: z.boolean(),
});

type SportClassFormValues = z.infer<typeof sportClassFormSchema>;

interface SportClassFormModalProps {
  open: boolean;
  editingClass: SportClass | null;
  activeDisciplines: Discipline[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: SportClassPayload) => Promise<void>;
}

const VALID_FORM_FIELDS = new Set<keyof SportClassFormValues>([
  'name',
  'disciplineId',
  'maxCapacity',
  'description',
  'isActive',
]);

export function SportClassFormModal({
  open,
  editingClass,
  activeDisciplines,
  isSubmitting,
  onClose,
  onSubmit,
}: SportClassFormModalProps) {
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setError,
    formState: { errors },
  } = useForm<SportClassFormValues>({
    resolver: zodResolver(sportClassFormSchema),
    defaultValues: {
      name: '',
      disciplineId: '',
      maxCapacity: '20',
      description: '',
      isActive: true,
    },
  });

  const watchedIsActive = useWatch({ control, name: 'isActive' });

  const currentDisciplineIsActive =
    editingClass !== null && activeDisciplines.some((d) => d.id === editingClass.disciplineId);

  const futureSessionsQuery = useFutureScheduledSessions(
    open && editingClass ? editingClass.id : null,
  );
  const futureSessions = useMemo(() => futureSessionsQuery.data ?? [], [futureSessionsQuery.data]);
  const maxFutureBookedCount = useMemo(
    () =>
      futureSessions.reduce((highest, session) => Math.max(highest, session.currentBookings), 0),
    [futureSessions],
  );
  const isCheckingFutureBookings = open && editingClass !== null && futureSessionsQuery.isLoading;

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (editingClass) {
      reset({
        name: editingClass.name,
        disciplineId: currentDisciplineIsActive ? String(editingClass.disciplineId) : '',
        maxCapacity: String(editingClass.maxCapacity),
        description: editingClass.description ?? '',
        isActive: editingClass.isActive,
      });
    } else {
      reset({
        name: '',
        disciplineId: activeDisciplines[0] ? String(activeDisciplines[0].id) : '',
        maxCapacity: '20',
        description: '',
        isActive: true,
      });
    }
  }, [open, editingClass, activeDisciplines, currentDisciplineIsActive, reset]);

  if (!open) return null;

  const isEditMode = editingClass !== null;
  const noActiveDisciplines = activeDisciplines.length === 0;

  const handleFormSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const parsedCapacity = Number(values.maxCapacity);
    if (isEditMode && maxFutureBookedCount > 0 && parsedCapacity < maxFutureBookedCount) {
      setError('maxCapacity', {
        type: 'manual',
        message: `Sĩ số tối đa không được thấp hơn ${maxFutureBookedCount} (số học viên đã đặt ở buổi học sắp tới).`,
      });
      return;
    }

    try {
      await onSubmit({
        name: values.name.trim(),
        disciplineId: Number(values.disciplineId),
        maxCapacity: parsedCapacity,
        description: values.description?.trim() ? values.description.trim() : null,
        isActive: values.isActive,
      });
    } catch (error) {
      if (error instanceof ApiClientError) {
        let mappedField = false;
        if (error.errors && error.errors.length > 0) {
          for (const detail of error.errors) {
            if (VALID_FORM_FIELDS.has(detail.field as keyof SportClassFormValues)) {
              setError(detail.field as keyof SportClassFormValues, {
                type: 'server',
                message: localizeValidationMessage(detail.message, detail.field),
              });
              mappedField = true;
            }
          }
        }
        const localized = localizeClassError(
          error,
          'Không thể lưu thông tin lớp học. Vui lòng thử lại.',
        );
        const normalizedMsg = error.message.toLowerCase();
        if (!mappedField && error.code === 400 && normalizedMsg.includes('discipline')) {
          setError('disciplineId', {
            type: 'server',
            message: 'Bộ môn được chọn không tồn tại hoặc đang tạm ngưng hoạt động.',
          });
          mappedField = true;
        }
        if (
          !mappedField &&
          (error.code === 400 || error.code === 409) &&
          (normalizedMsg.includes('capacity') ||
            normalizedMsg.includes('booking') ||
            normalizedMsg.includes('sĩ số') ||
            normalizedMsg.includes('đặt chỗ'))
        ) {
          setError('maxCapacity', {
            type: 'server',
            message: localized,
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
      title={isEditMode ? 'Chỉnh sửa lớp học' : 'Thêm lớp học mới'}
      description={
        isEditMode
          ? 'Cập nhật tên lớp, bộ môn, sĩ số tối đa hoặc trạng thái mở lớp.'
          : 'Tạo mẫu lớp học theo bộ môn để lập lịch học và phân công HLV.'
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

        {noActiveDisciplines && (
          <div className="flex items-start gap-2.5 rounded-md border border-warn/40 bg-warn-soft px-3.5 py-2.5 text-xs text-warn">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
            <span>
              Chưa có bộ môn nào đang hoạt động. Vui lòng tạo hoặc kích hoạt ít nhất một bộ môn ở
              tab <strong>Bộ môn</strong> trước khi lưu lớp học.
            </span>
          </div>
        )}

        <div>
          <label
            htmlFor="sport-class-name"
            className="mb-1.5 block text-sm font-medium text-content"
          >
            Tên lớp học <span className="text-danger">*</span>
          </label>
          <input
            id="sport-class-name"
            type="text"
            maxLength={150}
            placeholder="Ví dụ: Hatha Yoga Cơ Bản, HIIT Đốt Mỡ Toàn Thân..."
            {...register('name')}
            className="field w-full"
          />
          {errors.name && (
            <p className="mt-1 text-xs font-medium text-danger">{errors.name.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="sport-class-discipline"
              className="mb-1.5 block text-sm font-medium text-content"
            >
              Bộ môn <span className="text-danger">*</span>
            </label>
            <select
              id="sport-class-discipline"
              disabled={noActiveDisciplines}
              {...register('disciplineId')}
              className="field w-full"
            >
              <option value="">-- Chọn bộ môn --</option>
              {activeDisciplines.map((discipline) => (
                <option key={discipline.id} value={discipline.id}>
                  {discipline.name}
                </option>
              ))}
            </select>
            {errors.disciplineId && (
              <p className="mt-1 text-xs font-medium text-danger">{errors.disciplineId.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="sport-class-capacity"
              className="mb-1.5 block text-sm font-medium text-content"
            >
              Sĩ số tối đa (học viên) <span className="text-danger">*</span>
            </label>
            <input
              id="sport-class-capacity"
              type="number"
              min={isEditMode ? Math.max(1, maxFutureBookedCount) : 1}
              step={1}
              placeholder="Ví dụ: 20"
              {...register('maxCapacity')}
              className="field w-full"
            />
            {errors.maxCapacity && (
              <p className="mt-1 text-xs font-medium text-danger">{errors.maxCapacity.message}</p>
            )}
          </div>
        </div>

        {isEditMode && isCheckingFutureBookings && (
          <div className="flex items-center gap-2 rounded-md border border-line bg-raised px-3.5 py-2.5 text-xs text-muted">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-ink" />
            <span>Đang kiểm tra số học viên đã đặt ở các buổi học tương lai...</span>
          </div>
        )}

        {isEditMode && !isCheckingFutureBookings && maxFutureBookedCount > 0 && (
          <div
            role="note"
            className="flex items-start gap-2.5 rounded-md border border-info/40 bg-info-soft px-3.5 py-2.5 text-xs text-info"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />
            <span>
              Lớp hiện có <strong>{futureSessions.length}</strong> buổi học sắp tới (nhiều nhất{' '}
              <strong>{maxFutureBookedCount}</strong> học viên đã đặt chỗ). Sĩ số tối đa không thể
              thấp hơn <strong>{maxFutureBookedCount}</strong> để giữ tính nhất quán với booking
              hiện có.
            </span>
          </div>
        )}

        {isEditMode && !currentDisciplineIsActive && (
          <div className="flex items-start gap-2.5 rounded-md border border-warn/40 bg-warn-soft px-3.5 py-2.5 text-xs text-warn">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
            <span>
              Bộ môn cũ của lớp (<strong>{editingClass.disciplineName}</strong>) hiện đang tạm ngưng
              hoặc đã bị xóa. Vui lòng chọn một bộ môn đang hoạt động để lưu thay đổi.
            </span>
          </div>
        )}

        <div>
          <label
            htmlFor="sport-class-description"
            className="mb-1.5 block text-sm font-medium text-content"
          >
            Mô tả lớp học
          </label>
          <textarea
            id="sport-class-description"
            rows={3}
            placeholder="Mô tả trình độ phù hợp, nội dung buổi tập hoặc yêu cầu chuẩn bị..."
            {...register('description')}
            className="field w-full"
          />
          {errors.description && (
            <p className="mt-1 text-xs font-medium text-danger">{errors.description.message}</p>
          )}
        </div>

        {isEditMode && !isCheckingFutureBookings && !watchedIsActive && futureSessions.length > 0 && (
          <div className="flex items-start gap-2.5 rounded-md border border-warn/40 bg-warn-soft px-3.5 py-2.5 text-xs text-warn">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
            <span>
              Lớp này đang có <strong>{futureSessions.length}</strong> buổi học sắp tới. Tạm ngưng
              lớp sẽ chặn đặt thêm chỗ mới nhưng không tự hủy các buổi đã xếp; cần vào{' '}
              <strong>Lịch học</strong> để hủy buổi và hoàn lượt cho học viên nếu ngừng dạy.
            </span>
          </div>
        )}

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-raised p-3.5">
          <input
            type="checkbox"
            {...register('isActive')}
            className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
          />
          <span className="text-sm">
            <span className="block font-medium text-content">Đang mở lớp</span>
            <span className="block text-xs text-muted">
              Lớp đang mở sẽ xuất hiện trong danh sách xếp lịch định kỳ và tạo buổi học.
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
          <button
            type="submit"
            disabled={isSubmitting || noActiveDisciplines || isCheckingFutureBookings}
            className="btn btn-primary"
          >
            {(isSubmitting || isCheckingFutureBookings) && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            {isCheckingFutureBookings
              ? 'Đang kiểm tra...'
              : isEditMode
                ? 'Lưu thay đổi'
                : 'Tạo lớp học'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
