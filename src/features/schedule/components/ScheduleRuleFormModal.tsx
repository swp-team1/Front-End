import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X } from 'lucide-react';
import { ApiClientError } from '@/shared/types/api';
import { toDateKeyVN } from '@/shared/utils/format';
import {
  addDaysToDateKey,
  DAY_OF_WEEK_LABELS,
  DAY_OF_WEEK_ORDER,
  ensureTimeWithSeconds,
} from '@/features/schedule/constants';
import {
  useCreateScheduleRule,
  useScheduleCoaches,
  useScheduleRooms,
  useScheduleSportClasses,
} from '@/features/schedule/hooks/useSchedule';
import type {
  ClassScheduleRule,
  CreateScheduleRuleRequest,
  DayOfWeek,
} from '@/features/schedule/types';

const scheduleRuleSchema = z
  .object({
    sportClassId: z.string().min(1, 'Vui lòng chọn lớp học'),
    dayOfWeek: z.enum([
      'MONDAY',
      'TUESDAY',
      'WEDNESDAY',
      'THURSDAY',
      'FRIDAY',
      'SATURDAY',
      'SUNDAY',
    ]),
    startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Vui lòng nhập giờ bắt đầu'),
    endTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Vui lòng nhập giờ kết thúc'),
    effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Vui lòng chọn ngày bắt đầu hiệu lực'),
    effectiveUntil: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Vui lòng chọn ngày kết thúc hiệu lực'),
    coachId: z.string().min(1, 'Vui lòng chọn huấn luyện viên'),
    roomId: z.string().min(1, 'Vui lòng chọn phòng tập'),
    isActive: z.boolean(),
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
    if (data.effectiveFrom && data.effectiveUntil && data.effectiveFrom > data.effectiveUntil) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['effectiveUntil'],
        message: 'Ngày kết thúc hiệu lực phải sau hoặc bằng ngày bắt đầu',
      });
    }
  });

type RuleFormValues = z.infer<typeof scheduleRuleSchema>;
type RuleFieldName = keyof RuleFormValues;

const MAPPABLE_FIELDS: readonly RuleFieldName[] = [
  'sportClassId',
  'dayOfWeek',
  'startTime',
  'endTime',
  'effectiveFrom',
  'effectiveUntil',
  'coachId',
  'roomId',
  'isActive',
];

const inputClass =
  'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15';

interface ScheduleRuleFormModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (created: ClassScheduleRule) => void;
}

export function ScheduleRuleFormModal({
  open,
  onClose,
  onCreated,
}: ScheduleRuleFormModalProps) {
  const createRule = useCreateScheduleRule();
  const { data: sportClasses = [] } = useScheduleSportClasses();
  const { data: rooms = [] } = useScheduleRooms();
  const { data: coaches = [] } = useScheduleCoaches(open);

  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    setValue,
    setError,
    formState: { errors, dirtyFields },
  } = useForm<RuleFormValues>({
    resolver: zodResolver(scheduleRuleSchema),
    defaultValues: {
      sportClassId: '',
      dayOfWeek: 'MONDAY',
      startTime: '07:00',
      endTime: '08:00',
      effectiveFrom: toDateKeyVN(),
      effectiveUntil: addDaysToDateKey(toDateKeyVN(), 90),
      coachId: '',
      roomId: '',
      isActive: true,
    },
  });

  // Chỉ reset form khi mở modal (tránh xóa dữ liệu đang nhập khi danh sách lookup tải xong).
  useEffect(() => {
    if (!open) return;
    setServerError(null);
    const today = toDateKeyVN();
    reset({
      sportClassId: '',
      dayOfWeek: 'MONDAY',
      startTime: '07:00',
      endTime: '08:00',
      effectiveFrom: today,
      effectiveUntil: addDaysToDateKey(today, 90),
      coachId: '',
      roomId: '',
      isActive: true,
    });
  }, [open, reset]);

  useEffect(() => {
    if (!open) return;
    if (!getValues('sportClassId') && !dirtyFields.sportClassId && sportClasses[0]) {
      setValue('sportClassId', String(sportClasses[0].id));
    }
    if (!getValues('coachId') && !dirtyFields.coachId && coaches[0]) {
      setValue('coachId', String(coaches[0].id));
    }
    if (!getValues('roomId') && !dirtyFields.roomId && rooms[0]) {
      setValue('roomId', String(rooms[0].id));
    }
  }, [open, sportClasses, coaches, rooms, getValues, setValue, dirtyFields]);

  if (!open) return null;

  const onSubmit = async (values: RuleFormValues) => {
    setServerError(null);
    const payload: CreateScheduleRuleRequest = {
      sportClassId: Number(values.sportClassId),
      dayOfWeek: values.dayOfWeek as DayOfWeek,
      startTime: ensureTimeWithSeconds(values.startTime),
      endTime: ensureTimeWithSeconds(values.endTime),
      effectiveFrom: values.effectiveFrom,
      effectiveUntil: values.effectiveUntil,
      coachId: Number(values.coachId),
      roomId: Number(values.roomId),
      isActive: values.isActive,
    };

    try {
      const created = await createRule.mutateAsync(payload);
      onCreated?.(created);
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.errors && err.errors.length > 0) {
          let mappedAny = false;
          for (const fieldError of err.errors) {
            if (MAPPABLE_FIELDS.includes(fieldError.field as RuleFieldName)) {
              setError(fieldError.field as RuleFieldName, { message: fieldError.message });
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
        setServerError('Không thể tạo quy tắc lịch học. Vui lòng thử lại.');
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="schedule-rule-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="schedule-rule-modal-title" className="text-lg font-bold text-slate-900">
              Tạo quy tắc lịch học mới
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Thiết lập lịch lặp cố định theo thứ trong tuần để sinh buổi học hàng loạt.
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng hộp thoại quy tắc lịch"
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
                htmlFor="rule-sport-class"
                className="block text-xs font-semibold text-slate-700"
              >
                Lớp học <span className="text-rose-500">*</span>
              </label>
              <select id="rule-sport-class" {...register('sportClassId')} className={inputClass}>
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
              <label htmlFor="rule-day-of-week" className="block text-xs font-semibold text-slate-700">
                Thứ lặp hàng tuần <span className="text-rose-500">*</span>
              </label>
              <select id="rule-day-of-week" {...register('dayOfWeek')} className={inputClass}>
                {DAY_OF_WEEK_ORDER.map((day) => (
                  <option key={day} value={day}>
                    {DAY_OF_WEEK_LABELS[day]}
                  </option>
                ))}
              </select>
              {errors.dayOfWeek && (
                <p className="mt-1 text-xs text-rose-600">{errors.dayOfWeek.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="rule-coach" className="block text-xs font-semibold text-slate-700">
                Huấn luyện viên <span className="text-rose-500">*</span>
              </label>
              <select id="rule-coach" {...register('coachId')} className={inputClass}>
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
              <label htmlFor="rule-room" className="block text-xs font-semibold text-slate-700">
                Phòng tập <span className="text-rose-500">*</span>
              </label>
              <select id="rule-room" {...register('roomId')} className={inputClass}>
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
              <label htmlFor="rule-start-time" className="block text-xs font-semibold text-slate-700">
                Giờ bắt đầu <span className="text-rose-500">*</span>
              </label>
              <input id="rule-start-time" type="time" {...register('startTime')} className={inputClass} />
              {errors.startTime && (
                <p className="mt-1 text-xs text-rose-600">{errors.startTime.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="rule-end-time" className="block text-xs font-semibold text-slate-700">
                Giờ kết thúc <span className="text-rose-500">*</span>
              </label>
              <input id="rule-end-time" type="time" {...register('endTime')} className={inputClass} />
              {errors.endTime && (
                <p className="mt-1 text-xs text-rose-600">{errors.endTime.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="rule-effective-from"
                className="block text-xs font-semibold text-slate-700"
              >
                Hiệu lực từ ngày <span className="text-rose-500">*</span>
              </label>
              <input
                id="rule-effective-from"
                type="date"
                {...register('effectiveFrom')}
                className={inputClass}
              />
              {errors.effectiveFrom && (
                <p className="mt-1 text-xs text-rose-600">{errors.effectiveFrom.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="rule-effective-until"
                className="block text-xs font-semibold text-slate-700"
              >
                Hiệu lực đến ngày <span className="text-rose-500">*</span>
              </label>
              <input
                id="rule-effective-until"
                type="date"
                {...register('effectiveUntil')}
                className={inputClass}
              />
              {errors.effectiveUntil && (
                <p className="mt-1 text-xs text-rose-600">{errors.effectiveUntil.message}</p>
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              {...register('isActive')}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Kích hoạt quy tắc ngay sau khi tạo
          </label>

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
              disabled={createRule.isPending}
              className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {createRule.isPending ? 'Đang tạo...' : 'Tạo quy tắc'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
