import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X } from 'lucide-react';
import { ClassSessionStatus } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { formatLocalTime, toDateKeyVN } from '@/shared/utils/format';
import {
  ensureTimeWithSeconds,
  getSessionEditability,
  SESSION_STATUS_OPTIONS,
} from '@/features/schedule/constants';
import {
  useCreateClassSession,
  useScheduleCoaches,
  useScheduleRooms,
  useScheduleSportClasses,
  useUpdateClassSession,
} from '@/features/schedule/hooks/useSchedule';
import type { ClassSession, ClassSessionRequest } from '@/features/schedule/types';

const sessionFormSchema = z
  .object({
    sportClassId: z.string().min(1, 'Vui lòng chọn lớp học'),
    coachId: z.string().min(1, 'Vui lòng chọn huấn luyện viên chính'),
    substituteCoachId: z.string(),
    roomId: z.string().min(1, 'Vui lòng chọn phòng tập'),
    sessionDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Vui lòng chọn ngày học hợp lệ'),
    startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Vui lòng nhập giờ bắt đầu'),
    endTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Vui lòng nhập giờ kết thúc'),
    capacity: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập sức chứa')
      .refine((v) => /^\d+$/.test(v) && Number(v) >= 1, 'Sức chứa phải là số nguyên dương'),
    status: z.enum([
      ClassSessionStatus.SCHEDULED,
      ClassSessionStatus.COMPLETED,
      ClassSessionStatus.CANCELLED,
    ]),
  })
  .superRefine((data, ctx) => {
    if (
      data.startTime &&
      data.endTime &&
      ensureTimeWithSeconds(data.startTime) >= ensureTimeWithSeconds(data.endTime)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: 'Giờ kết thúc phải sau giờ bắt đầu',
      });
    }
    if (data.substituteCoachId && data.substituteCoachId === data.coachId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['substituteCoachId'],
        message: 'HLV dạy thay phải khác HLV chính',
      });
    }
  });

type SessionFormValues = z.infer<typeof sessionFormSchema>;
type SessionFieldName = keyof SessionFormValues;

const MAPPABLE_FIELDS: readonly SessionFieldName[] = [
  'sportClassId',
  'coachId',
  'substituteCoachId',
  'roomId',
  'sessionDate',
  'startTime',
  'endTime',
  'capacity',
  'status',
];

const inputClass =
  'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15';

interface ClassSessionFormModalProps {
  open: boolean;
  editingSession: ClassSession | null;
  onClose: () => void;
  onSaved?: (saved: ClassSession, mode: 'create' | 'update') => void;
}

export function ClassSessionFormModal({
  open,
  editingSession,
  onClose,
  onSaved,
}: ClassSessionFormModalProps) {
  const createSession = useCreateClassSession();
  const updateSession = useUpdateClassSession();
  const { data: sportClasses = [] } = useScheduleSportClasses();
  const { data: rooms = [] } = useScheduleRooms();
  const { data: coaches = [] } = useScheduleCoaches(open);

  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    setError,
    setValue,
    formState: { errors, dirtyFields },
  } = useForm<SessionFormValues>({
    resolver: zodResolver(sessionFormSchema),
    defaultValues: {
      sportClassId: '',
      coachId: '',
      substituteCoachId: '',
      roomId: '',
      sessionDate: toDateKeyVN(),
      startTime: '07:00',
      endTime: '08:00',
      capacity: '20',
      status: ClassSessionStatus.SCHEDULED,
    },
  });

  // Chỉ reset form khi mở modal hoặc đổi buổi học đang sửa (không reset khi danh sách lookup tải xong).
  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (editingSession) {
      reset({
        sportClassId: String(editingSession.sportClassId),
        coachId: String(editingSession.coachId),
        substituteCoachId:
          editingSession.substituteCoachId !== null
            ? String(editingSession.substituteCoachId)
            : '',
        roomId: String(editingSession.roomId),
        sessionDate: editingSession.sessionDate,
        startTime: formatLocalTime(editingSession.startTime),
        endTime: formatLocalTime(editingSession.endTime),
        capacity: String(editingSession.capacity),
        status: editingSession.status,
      });
    } else {
      reset({
        sportClassId: '',
        coachId: '',
        substituteCoachId: '',
        roomId: '',
        sessionDate: toDateKeyVN(),
        startTime: '07:00',
        endTime: '08:00',
        capacity: '20',
        status: ClassSessionStatus.SCHEDULED,
      });
    }
  }, [open, editingSession, reset]);

  // Điền giá trị mặc định cho select khi danh sách lớp/phòng/HLV tải xong mà không ghi đè dữ liệu người dùng đang nhập.
  useEffect(() => {
    if (!open || editingSession) return;
    if (!getValues('sportClassId') && !dirtyFields.sportClassId && sportClasses[0]) {
      setValue('sportClassId', String(sportClasses[0].id));
      if (!dirtyFields.capacity) {
        setValue('capacity', String(sportClasses[0].maxCapacity));
      }
    }
    if (!getValues('coachId') && !dirtyFields.coachId && coaches[0]) {
      setValue('coachId', String(coaches[0].id));
    }
    if (!getValues('roomId') && !dirtyFields.roomId && rooms[0]) {
      setValue('roomId', String(rooms[0].id));
    }
  }, [open, editingSession, sportClasses, coaches, rooms, getValues, setValue, dirtyFields]);

  if (!open) return null;

  const isSubmitting = createSession.isPending || updateSession.isPending;
  const editingGuard = editingSession ? getSessionEditability(editingSession) : null;
  const isLockedEdit = Boolean(editingGuard && !editingGuard.canEdit);

  const onSubmit = async (values: SessionFormValues) => {
    setServerError(null);

    if (editingGuard && !editingGuard.canEdit) {
      setServerError(editingGuard.reason ?? 'Không thể chỉnh sửa buổi học này.');
      return;
    }

    const capacityNum = Number(values.capacity);
    if (editingSession && capacityNum < editingSession.currentBookings) {
      setError('capacity', {
        message: `Sức chứa không được nhỏ hơn số học viên đã đăng ký (${editingSession.currentBookings})`,
      });
      return;
    }

    const selectedRoom = rooms.find((room) => String(room.id) === values.roomId);
    if (selectedRoom && capacityNum > selectedRoom.capacity) {
      setError('capacity', {
        message: `Sức chứa không được vượt quá sức chứa phòng tập (${selectedRoom.capacity})`,
      });
      return;
    }

    const payload: ClassSessionRequest = {
      sportClassId: Number(values.sportClassId),
      coachId: Number(values.coachId),
      substituteCoachId: values.substituteCoachId ? Number(values.substituteCoachId) : null,
      roomId: Number(values.roomId),
      sessionDate: values.sessionDate,
      startTime: ensureTimeWithSeconds(values.startTime),
      endTime: ensureTimeWithSeconds(values.endTime),
      capacity: capacityNum,
      status: values.status,
    };

    try {
      if (editingSession) {
        const updated = await updateSession.mutateAsync({ id: editingSession.id, payload });
        onSaved?.(updated, 'update');
      } else {
        const created = await createSession.mutateAsync(payload);
        onSaved?.(created, 'create');
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.errors && err.errors.length > 0) {
          let mappedAny = false;
          for (const fieldError of err.errors) {
            if (MAPPABLE_FIELDS.includes(fieldError.field as SessionFieldName)) {
              setError(fieldError.field as SessionFieldName, { message: fieldError.message });
              mappedAny = true;
            }
          }
          if (!mappedAny) {
            setServerError(err.errors.map((e) => e.message).join(' • '));
          }
        } else {
          setServerError(err.message);
        }
      } else {
        setServerError('Không thể lưu buổi học. Vui lòng thử lại.');
      }
    }
  };

  const sportClassRegister = register('sportClassId');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="class-session-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="class-session-modal-title" className="text-lg font-bold text-slate-900">
              {editingSession ? `Chỉnh sửa buổi học #${editingSession.id}` : 'Tạo buổi học mới'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {editingSession
                ? 'Cập nhật phòng tập, khung giờ, sức chứa, HLV dạy thay hoặc trạng thái buổi học.'
                : 'Thêm một buổi học đơn lẻ trực tiếp vào lịch trung tâm.'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng hộp thoại"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="session-sport-class"
                className="block text-xs font-semibold text-slate-700"
              >
                Lớp học <span className="text-rose-500">*</span>
              </label>
              <select
                id="session-sport-class"
                {...sportClassRegister}
                onChange={(e) => {
                  void sportClassRegister.onChange(e);
                  if (!editingSession) {
                    const matched = sportClasses.find((c) => String(c.id) === e.target.value);
                    if (matched) {
                      setValue('capacity', String(matched.maxCapacity));
                    }
                  }
                }}
                className={inputClass}
              >
                <option value="">-- Chọn lớp học --</option>
                {sportClasses.map((item) => (
                  <option key={item.id} value={String(item.id)}>
                    {item.name} ({item.disciplineName})
                  </option>
                ))}
              </select>
              {errors.sportClassId && (
                <p className="mt-1 text-xs text-rose-600">{errors.sportClassId.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="session-room" className="block text-xs font-semibold text-slate-700">
                Phòng tập <span className="text-rose-500">*</span>
              </label>
              <select id="session-room" {...register('roomId')} className={inputClass}>
                <option value="">-- Chọn phòng tập --</option>
                {rooms.map((room) => (
                  <option key={room.id} value={String(room.id)}>
                    {room.name} (tối đa {room.capacity})
                  </option>
                ))}
              </select>
              {errors.roomId && (
                <p className="mt-1 text-xs text-rose-600">{errors.roomId.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="session-coach" className="block text-xs font-semibold text-slate-700">
                Huấn luyện viên chính <span className="text-rose-500">*</span>
              </label>
              <select id="session-coach" {...register('coachId')} className={inputClass}>
                <option value="">-- Chọn huấn luyện viên --</option>
                {coaches.map((coach) => (
                  <option key={coach.id} value={String(coach.id)}>
                    {coach.fullName}
                  </option>
                ))}
              </select>
              {errors.coachId && (
                <p className="mt-1 text-xs text-rose-600">{errors.coachId.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="session-sub-coach"
                className="block text-xs font-semibold text-slate-700"
              >
                HLV dạy thay (tùy chọn)
              </label>
              <select
                id="session-sub-coach"
                {...register('substituteCoachId')}
                className={inputClass}
              >
                <option value="">Không có</option>
                {coaches.map((coach) => (
                  <option key={coach.id} value={String(coach.id)}>
                    {coach.fullName}
                  </option>
                ))}
              </select>
              {errors.substituteCoachId && (
                <p className="mt-1 text-xs text-rose-600">{errors.substituteCoachId.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="session-date" className="block text-xs font-semibold text-slate-700">
                Ngày học <span className="text-rose-500">*</span>
              </label>
              <input id="session-date" type="date" {...register('sessionDate')} className={inputClass} />
              {errors.sessionDate && (
                <p className="mt-1 text-xs text-rose-600">{errors.sessionDate.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="session-start-time"
                className="block text-xs font-semibold text-slate-700"
              >
                Giờ bắt đầu <span className="text-rose-500">*</span>
              </label>
              <input
                id="session-start-time"
                type="time"
                {...register('startTime')}
                className={inputClass}
              />
              {errors.startTime && (
                <p className="mt-1 text-xs text-rose-600">{errors.startTime.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="session-end-time"
                className="block text-xs font-semibold text-slate-700"
              >
                Giờ kết thúc <span className="text-rose-500">*</span>
              </label>
              <input
                id="session-end-time"
                type="time"
                {...register('endTime')}
                className={inputClass}
              />
              {errors.endTime && (
                <p className="mt-1 text-xs text-rose-600">{errors.endTime.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="session-capacity"
                className="block text-xs font-semibold text-slate-700"
              >
                Sức chứa (học viên) <span className="text-rose-500">*</span>
              </label>
              <input
                id="session-capacity"
                type="number"
                min={editingSession ? Math.max(1, editingSession.currentBookings) : 1}
                {...register('capacity')}
                className={inputClass}
              />
              {errors.capacity && (
                <p className="mt-1 text-xs text-rose-600">{errors.capacity.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="session-status"
                className="block text-xs font-semibold text-slate-700"
              >
                Trạng thái
              </label>
              <select
                id="session-status"
                disabled={!editingSession || isLockedEdit}
                {...register('status')}
                className={inputClass}
              >
                {SESSION_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {errors.status && (
                <p className="mt-1 text-xs text-rose-600">{errors.status.message}</p>
              )}
            </div>
          </div>

          {isLockedEdit && editingGuard?.reason && (
            <p
              role="alert"
              className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800"
            >
              {editingGuard.reason}
            </p>
          )}

          {serverError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600"
            >
              {serverError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isLockedEdit}
              className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting
                ? 'Đang lưu...'
                : editingSession
                  ? 'Lưu thay đổi'
                  : 'Tạo buổi học'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
