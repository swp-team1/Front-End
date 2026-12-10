import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, X } from 'lucide-react';
import { ApiClientError } from '@/shared/types/api';
import type { Room, RoomPayload } from '@/features/classes/types';

const roomFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tên phòng tập hoặc sân.')
    .max(100, 'Tên phòng tập không được vượt quá 100 ký tự.'),
  description: z.string().max(1000, 'Mô tả không được vượt quá 1000 ký tự.').optional(),
  capacity: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập sức chứa của phòng.')
    .refine((value) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 10000, {
      message: 'Sức chứa phải là số nguyên từ 1 đến 10.000.',
    }),
  isActive: z.boolean(),
});

type RoomFormValues = z.infer<typeof roomFormSchema>;

interface RoomFormModalProps {
  open: boolean;
  editingRoom: Room | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: RoomPayload) => Promise<void>;
}

const VALID_FORM_FIELDS = new Set<keyof RoomFormValues>([
  'name',
  'description',
  'capacity',
  'isActive',
]);

export function RoomFormModal({
  open,
  editingRoom,
  isSubmitting,
  onClose,
  onSubmit,
}: RoomFormModalProps) {
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<RoomFormValues>({
    resolver: zodResolver(roomFormSchema),
    defaultValues: {
      name: '',
      description: '',
      capacity: '20',
      isActive: true,
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (editingRoom) {
      reset({
        name: editingRoom.name,
        description: editingRoom.description ?? '',
        capacity: String(editingRoom.capacity),
        isActive: editingRoom.isActive,
      });
    } else {
      reset({
        name: '',
        description: '',
        capacity: '20',
        isActive: true,
      });
    }
  }, [open, editingRoom, reset]);

  if (!open) return null;

  const isEditMode = editingRoom !== null;

  const handleFormSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await onSubmit({
        name: values.name.trim(),
        description: values.description?.trim() ? values.description.trim() : null,
        capacity: Number(values.capacity),
        isActive: values.isActive,
      });
    } catch (error) {
      if (error instanceof ApiClientError) {
        let mappedField = false;
        if (error.errors && error.errors.length > 0) {
          for (const detail of error.errors) {
            if (VALID_FORM_FIELDS.has(detail.field as keyof RoomFormValues)) {
              setError(detail.field as keyof RoomFormValues, {
                type: 'server',
                message: detail.message,
              });
              mappedField = true;
            }
          }
        }
        if (!mappedField && error.code === 409) {
          setError('name', {
            type: 'server',
            message: 'Tên phòng tập đã tồn tại trong hệ thống.',
          });
          mappedField = true;
        }
        if (!mappedField) {
          setServerError(error.message || 'Không thể lưu thông tin phòng tập. Vui lòng thử lại.');
        }
      } else {
        setServerError('Đã có lỗi xảy ra. Vui lòng thử lại.');
      }
    }
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-form-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h3 id="room-form-modal-title" className="text-base font-semibold text-slate-900">
              {isEditMode ? 'Chỉnh sửa phòng tập' : 'Thêm phòng tập / sân mới'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {isEditMode
                ? 'Cập nhật thông tin phòng, sức chứa tối đa hoặc trạng thái sử dụng.'
                : 'Khai báo phòng tập hoặc sân mới để bố trí lịch học tại trung tâm.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Đóng hộp thoại"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-4 px-6 py-5" noValidate>
          {serverError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
            >
              {serverError}
            </div>
          )}

          <div>
            <label htmlFor="room-name" className="mb-1.5 block text-sm font-medium text-slate-700">
              Tên phòng tập / sân <span className="text-rose-500">*</span>
            </label>
            <input
              id="room-name"
              type="text"
              maxLength={100}
              placeholder="Ví dụ: Studio A — Tầng 2, Sân Cầu lông 01..."
              {...register('name')}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-100"
            />
            {errors.name && (
              <p className="mt-1 text-xs font-medium text-rose-600">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="room-capacity"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Sức chứa tối đa (người) <span className="text-rose-500">*</span>
            </label>
            <input
              id="room-capacity"
              type="number"
              min={1}
              step={1}
              placeholder="Ví dụ: 25"
              {...register('capacity')}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-100"
            />
            {errors.capacity && (
              <p className="mt-1 text-xs font-medium text-rose-600">{errors.capacity.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="room-description"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Mô tả trang thiết bị & vị trí
            </label>
            <textarea
              id="room-description"
              rows={3}
              placeholder="Ví dụ: Sàn gỗ chống trượt, trang bị gương toàn tường, máy lạnh, âm thanh..."
              {...register('description')}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-100"
            />
            {errors.description && (
              <p className="mt-1 text-xs font-medium text-rose-600">{errors.description.message}</p>
            )}
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <input
              type="checkbox"
              {...register('isActive')}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span className="text-sm">
              <span className="block font-medium text-slate-800">Sẵn sàng sử dụng</span>
              <span className="block text-xs text-slate-500">
                Bỏ chọn nếu phòng đang bảo trì hoặc tạm ngừng xếp lịch buổi tập.
              </span>
            </span>
          </label>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEditMode ? 'Lưu thay đổi' : 'Tạo phòng tập'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
