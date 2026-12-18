import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle, Info, Loader2 } from 'lucide-react';
import { Modal } from '@/shared/components/Modal';
import { ApiClientError } from '@/shared/types/api';
import { localizeValidationMessage } from '@/shared/utils/serverMessage';
import { localizeClassError } from '@/features/classes/classErrors';
import { useFutureScheduledSessionsByRoom } from '@/features/classes/hooks/useClasses';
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
    control,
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

  const watchedIsActive = useWatch({ control, name: 'isActive' });
  const futureSessionsQuery = useFutureScheduledSessionsByRoom(
    open && editingRoom ? editingRoom.id : null,
  );
  const futureSessions = useMemo(() => futureSessionsQuery.data ?? [], [futureSessionsQuery.data]);
  const maxFutureBookedCount = useMemo(
    () =>
      futureSessions.reduce((highest, session) => Math.max(highest, session.currentBookings), 0),
    [futureSessions],
  );
  const minCapacity = futureSessions.reduce(
    (highest, session) => Math.max(highest, session.capacity),
    maxFutureBookedCount,
  );
  const isCheckingFutureBookings = open && editingRoom !== null && futureSessionsQuery.isFetching;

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
    const parsedCapacity = Number(values.capacity);
    if (editingRoom && parsedCapacity < editingRoom.capacity) {
      const latest = await futureSessionsQuery.refetch();
      if (!latest.isSuccess) {
        setServerError(
          'Chưa kiểm tra được lịch sắp tới. Vui lòng thử lại trước khi giảm sức chứa.',
        );
        return;
      }
      const booked = latest.data.reduce((max, s) => Math.max(max, s.currentBookings), 0);
      const required = latest.data.reduce((max, s) => Math.max(max, s.capacity), booked);
      if (parsedCapacity < required) {
        setError('capacity', {
          type: 'manual',
          message:
            parsedCapacity < booked
              ? `Sức chứa phòng không được thấp hơn ${booked} (số học viên đã đặt ở buổi học sắp tới).`
              : `Sức chứa phòng không được thấp hơn ${required} (sức chứa buổi học sắp tới). Hãy cập nhật lịch trước.`,
        });
        return;
      }
    }

    try {
      await onSubmit({
        name: values.name.trim(),
        description: values.description?.trim() ? values.description.trim() : null,
        capacity: parsedCapacity,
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
                message: localizeValidationMessage(detail.message, detail.field),
              });
              mappedField = true;
            }
          }
        }
        const localized = localizeClassError(
          error,
          'Không thể lưu thông tin phòng tập. Vui lòng thử lại.',
        );
        const normalizedMsg = error.message.toLowerCase();
        if (
          !mappedField &&
          (error.code === 400 || error.code === 409) &&
          (normalizedMsg.includes('capacity') ||
            normalizedMsg.includes('booking') ||
            normalizedMsg.includes('sức chứa') ||
            normalizedMsg.includes('đặt chỗ'))
        ) {
          setError('capacity', {
            type: 'server',
            message: localized,
          });
          mappedField = true;
        }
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
            message: 'Tên phòng tập đã tồn tại trong hệ thống.',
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
            min={isEditMode ? Math.max(1, minCapacity) : 1}
            step={1}
            placeholder="Ví dụ: 25"
            {...register('capacity')}
            className="field w-full"
          />
          {errors.capacity && (
            <p className="mt-1 text-xs font-medium text-danger">{errors.capacity.message}</p>
          )}
        </div>

        {isEditMode && isCheckingFutureBookings && (
          <div className="flex items-center gap-2 rounded-md border border-line bg-raised px-3.5 py-2.5 text-xs text-muted">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-ink" />
            <span>Đang kiểm tra các buổi học sắp tới tại phòng này...</span>
          </div>
        )}

        {isEditMode && !isCheckingFutureBookings && minCapacity > 0 && (
          <div
            role="note"
            className="flex items-start gap-2.5 rounded-md border border-info/40 bg-info-soft px-3.5 py-2.5 text-xs text-info"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />
            <span>
              Phòng hiện có <strong>{futureSessions.length}</strong> buổi học sắp tới (nhiều nhất{' '}
              <strong>{maxFutureBookedCount}</strong> học viên đã đặt chỗ). Sức chứa phòng không thể
              thấp hơn <strong>{minCapacity}</strong>.
            </span>
          </div>
        )}

        {isEditMode &&
          !isCheckingFutureBookings &&
          !watchedIsActive &&
          futureSessions.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-md border border-warn/40 bg-warn-soft px-3.5 py-2.5 text-xs text-warn">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
              <span>
                Phòng này vẫn còn <strong>{futureSessions.length}</strong> buổi học sắp tới đã xếp
                lịch. Tạm ngưng phòng sẽ chặn đặt thêm chỗ mới; hãy chuyển phòng hoặc hủy buổi ở
                trang <strong>Lịch học</strong> nếu phòng đóng cửa bảo trì.
              </span>
            </div>
          )}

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
          <button
            type="submit"
            disabled={isSubmitting || isCheckingFutureBookings}
            className="btn btn-primary"
          >
            {(isSubmitting || isCheckingFutureBookings) && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            {isCheckingFutureBookings
              ? 'Đang kiểm tra...'
              : isEditMode
                ? 'Lưu thay đổi'
                : 'Tạo phòng tập'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
