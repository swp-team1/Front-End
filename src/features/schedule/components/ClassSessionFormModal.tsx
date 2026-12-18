import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '@/shared/components/Modal';
import { ClassSessionStatus } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { formatLocalTime, toDateKeyVN } from '@/shared/utils/format';
import { localizeValidationMessage, serverMessage } from '@/shared/utils/serverMessage';
import {
  ensureTimeWithSeconds,
  getDefaultFutureSessionSlotVN,
  getSessionEditability,
  isSessionInPast,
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
    sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Vui lòng chọn ngày học hợp lệ'),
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

const inputClass = 'field mt-1 w-full';

interface ClassSessionFormModalProps {
  open: boolean;
  editingSession: ClassSession | null;
  onClose: () => void;
  onSaved?: (saved: ClassSession, mode: 'create' | 'update') => void;
}

const SCHEDULE_SESSION_ERRORS: Record<string, string> = {
  'Class sessions cannot be created in the past': 'Không thể tạo buổi học trong quá khứ.',
  'Past or started class sessions cannot be updated':
    'Buổi học đã bắt đầu hoặc đã qua, không thể chỉnh sửa.',
  'Class sessions cannot be moved to the past': 'Không thể dời buổi học về thời điểm trong quá khứ.',
  'Cancelled class sessions cannot be reopened': 'Buổi học đã hủy không thể mở lại.',
  'A session for this class at the same date and start time already exists':
    'Lớp này đã có buổi học trùng ngày và giờ bắt đầu.',
  'A class session with recorded attendance cannot be rescheduled':
    'Buổi học đã có dữ liệu điểm danh nên không thể đổi lịch.',
  'The new session date is outside a confirmed member\'s subscription period':
    'Ngày học mới nằm ngoài thời hạn gói tập của học viên đã đặt chỗ.',
  'A member booked in this session has another overlapping class booking':
    'Một học viên đã đặt buổi này bị trùng giờ với lớp học khác.',
  'Room has an overlapping class session': 'Phòng tập đã có buổi học khác trùng khung giờ này.',
  'Primary coach has an overlapping class session':
    'HLV chính đã có lịch dạy lớp khác trong khung giờ này.',
  'Primary coach has an overlapping PT session': 'HLV chính đã có lịch PT 1-1 trùng khung giờ này.',
  'Substitute coach has an overlapping class session':
    'HLV dạy thay đã có lịch dạy lớp khác trong khung giờ này.',
  'Substitute coach has an overlapping PT session':
    'HLV dạy thay đã có lịch PT 1-1 trùng khung giờ này.',
  'Substitute coach must differ from primary coach': 'HLV dạy thay phải khác HLV chính.',
  'Active sport class not found': 'Lớp học không tồn tại hoặc đang tạm ngưng.',
  'Active room not found': 'Phòng tập không tồn tại hoặc đang tạm ngưng.',
};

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
      ...getDefaultFutureSessionSlotVN(),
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
          editingSession.substituteCoachId !== null ? String(editingSession.substituteCoachId) : '',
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
        ...getDefaultFutureSessionSlotVN(),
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

    const todayKey = toDateKeyVN();
    if (values.sessionDate < todayKey) {
      setError('sessionDate', {
        message: 'Không thể chọn ngày học trong quá khứ.',
      });
      return;
    }
    if (isSessionInPast(values.sessionDate, values.startTime)) {
      setError('startTime', {
        message: 'Giờ bắt đầu phải sau thời điểm hiện tại.',
      });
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
              setError(fieldError.field as SessionFieldName, {
                message: localizeValidationMessage(fieldError.message, fieldError.field),
              });
              mappedAny = true;
            }
          }
          if (!mappedAny) {
            setServerError(
              err.errors
                .map((e) => localizeValidationMessage(e.message, e.field))
                .join(' • '),
            );
          }
        } else {
          setServerError(
            serverMessage(err, SCHEDULE_SESSION_ERRORS, 'Không thể lưu buổi học. Vui lòng thử lại.'),
          );
        }
      } else {
        setServerError('Không thể lưu buổi học. Vui lòng thử lại.');
      }
    }
  };

  const sportClassRegister = register('sportClassId');

  return (
    <Modal
      title={
        <>{editingSession ? `Chỉnh sửa buổi học #${editingSession.id}` : 'Tạo buổi học mới'}</>
      }
      description={
        editingSession
          ? 'Cập nhật phòng tập, khung giờ, sức chứa, HLV dạy thay hoặc trạng thái buổi học.'
          : 'Thêm một buổi học đơn lẻ trực tiếp vào lịch trung tâm.'
      }
      onClose={onClose}
      busy={isSubmitting}
      className="max-w-xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="session-sport-class"
              className="block text-xs font-semibold text-content"
            >
              Lớp học <span className="text-danger">*</span>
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
              <p className="mt-1 text-xs text-danger">{errors.sportClassId.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="session-room" className="block text-xs font-semibold text-content">
              Phòng tập <span className="text-danger">*</span>
            </label>
            <select id="session-room" {...register('roomId')} className={inputClass}>
              <option value="">-- Chọn phòng tập --</option>
              {rooms.map((room) => (
                <option key={room.id} value={String(room.id)}>
                  {room.name} (tối đa {room.capacity})
                </option>
              ))}
            </select>
            {errors.roomId && <p className="mt-1 text-xs text-danger">{errors.roomId.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="session-coach" className="block text-xs font-semibold text-content">
              Huấn luyện viên chính <span className="text-danger">*</span>
            </label>
            <select id="session-coach" {...register('coachId')} className={inputClass}>
              <option value="">-- Chọn huấn luyện viên --</option>
              {coaches.map((coach) => (
                <option key={coach.id} value={String(coach.id)}>
                  {coach.fullName}
                </option>
              ))}
            </select>
            {errors.coachId && <p className="mt-1 text-xs text-danger">{errors.coachId.message}</p>}
          </div>

          <div>
            <label htmlFor="session-sub-coach" className="block text-xs font-semibold text-content">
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
              <p className="mt-1 text-xs text-danger">{errors.substituteCoachId.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="session-date" className="block text-xs font-semibold text-content">
              Ngày học <span className="text-danger">*</span>
            </label>
            <input
              id="session-date"
              type="date"
              min={isLockedEdit ? undefined : toDateKeyVN()}
              {...register('sessionDate')}
              className={inputClass}
            />
            {errors.sessionDate && (
              <p className="mt-1 text-xs text-danger">{errors.sessionDate.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="session-start-time"
              className="block text-xs font-semibold text-content"
            >
              Giờ bắt đầu <span className="text-danger">*</span>
            </label>
            <input
              id="session-start-time"
              type="time"
              {...register('startTime')}
              className={inputClass}
            />
            {errors.startTime && (
              <p className="mt-1 text-xs text-danger">{errors.startTime.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="session-end-time" className="block text-xs font-semibold text-content">
              Giờ kết thúc <span className="text-danger">*</span>
            </label>
            <input
              id="session-end-time"
              type="time"
              {...register('endTime')}
              className={inputClass}
            />
            {errors.endTime && <p className="mt-1 text-xs text-danger">{errors.endTime.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="session-capacity" className="block text-xs font-semibold text-content">
              Sức chứa (học viên) <span className="text-danger">*</span>
            </label>
            <input
              id="session-capacity"
              type="number"
              min={editingSession ? Math.max(1, editingSession.currentBookings) : 1}
              {...register('capacity')}
              className={inputClass}
            />
            {errors.capacity && (
              <p className="mt-1 text-xs text-danger">{errors.capacity.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="session-status" className="block text-xs font-semibold text-content">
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
            {errors.status && <p className="mt-1 text-xs text-danger">{errors.status.message}</p>}
          </div>
        </div>

        {isLockedEdit && editingGuard?.reason && (
          <p
            role="alert"
            className="rounded-md border border-warn/40 bg-warn-soft px-3.5 py-2.5 text-xs font-medium text-warn"
          >
            {editingGuard.reason}
          </p>
        )}

        {serverError && (
          <p
            role="alert"
            className="rounded-md border border-danger/40 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger"
          >
            {serverError}
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5 border-t border-line pt-4">
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Hủy
          </button>
          <button type="submit" disabled={isSubmitting || isLockedEdit} className="btn btn-primary">
            {isSubmitting ? 'Đang lưu...' : editingSession ? 'Lưu thay đổi' : 'Tạo buổi học'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
