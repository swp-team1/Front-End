import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { Modal } from '@/shared/components/Modal';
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
    <Modal
      title={isEditMode ? 'Chỉnh sửa phòng tập' : 'Thêm phòng tập / sân mới'}
      description={
        isEditMode
          ? 'Cập nhật thông tin phòng, sức chứa tối đa hoặc trạng thái sử dụng.'
          : 'Khai báo phòng tập hoặc sân mới để bố trí lịch học tại trung tâm.'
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
          <label htmlFor="room-name" className="mb-1.5 block text-sm font-medium text-content">
            Tên phòng tập / sân <span className="text-danger">*</span>
          </label>
          <input
            id="room-name"
            type="text"
            maxLength={100}
            placeholder="Ví dụ: Studio A — Tầng 2, Sân Cầu lông 01..."
            {...register('name')}
            className="field w-full"
          />
          {errors.name && (
            <p className="mt-1 text-xs font-medium text-danger">{errors.name.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="room-capacity" className="mb-1.5 block text-sm font-medium text-content">
            Sức chứa tối đa (người) <span className="text-danger">*</span>
          </label>
          <input
            id="room-capacity"
            type="number"
            min={1}
            step={1}
            placeholder="Ví dụ: 25"
            {...register('capacity')}
            className="field w-full"
          />
          {errors.capacity && (
            <p className="mt-1 text-xs font-medium text-danger">{errors.capacity.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="room-description"
            className="mb-1.5 block text-sm font-medium text-content"
          >
            Mô tả trang thiết bị & vị trí
          </label>
          <textarea
            id="room-description"
            rows={3}
            placeholder="Ví dụ: Sàn gỗ chống trượt, trang bị gương toàn tường, máy lạnh, âm thanh..."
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
            <span className="block font-medium text-content">Sẵn sàng sử dụng</span>
            <span className="block text-xs text-muted">
              Bỏ chọn nếu phòng đang bảo trì hoặc tạm ngừng xếp lịch buổi tập.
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
            {isEditMode ? 'Lưu thay đổi' : 'Tạo phòng tập'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
