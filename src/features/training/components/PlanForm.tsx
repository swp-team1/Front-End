import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { cn } from '@/shared/utils/cn';
import { serverMessage } from '@/shared/utils/serverMessage';
import { Button } from '@/shared/components/Button';
import { Notice } from '@/shared/components/Notice';
import { Panel } from '@/shared/components/Panel';
import { TextAreaField } from '@/shared/components/TextAreaField';
import { TextField } from '@/shared/components/TextField';
import { MemberPicker } from '@/features/training/components/MemberPicker';
import { WorkoutBuilder } from '@/features/training/components/WorkoutBuilder';
import { useSavePlan } from '@/features/training/hooks/useTraining';
import { TRAINING_ERRORS } from '@/features/training/trainingRules';
import type { TrainingClass, TrainingPlan } from '@/features/training/types';
import {
  emptyExercise,
  hasUnnamedExercise,
  isBlankExercise,
  parseWorkout,
  serializeWorkout,
} from '@/features/training/workoutText';

// Độ dài khớp TrainingPlanRequest của BE.
const planSchema = z
  .object({
    target: z.enum(['member', 'class']),
    memberId: z.string(),
    sportClassId: z.string(),
    title: z.string().trim().min(1, 'Vui lòng nhập tên giáo án').max(200, 'Tối đa 200 ký tự'),
    goal: z.string().trim().max(255, 'Tối đa 255 ký tự'),
    startDate: z.string(),
    endDate: z.string(),
    notes: z.string(),
  })
  .superRefine((values, context) => {
    if (values.target === 'member' && values.memberId === '') {
      context.addIssue({ code: 'custom', path: ['memberId'], message: 'Chọn một hội viên' });
    }
    if (values.target === 'class' && values.sportClassId === '') {
      context.addIssue({ code: 'custom', path: ['sportClassId'], message: 'Chọn một lớp' });
    }
    if (values.startDate && values.endDate && values.endDate < values.startDate) {
      context.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'Ngày kết thúc không được trước ngày bắt đầu',
      });
    }
  });
type PlanFormValues = z.infer<typeof planSchema>;

interface PlanFormProps {
  coachId: number;
  plan: TrainingPlan | null;
  classes: TrainingClass[];
  onSaved: (plan: TrainingPlan) => void;
  onCancel: () => void;
}

export function PlanForm({ coachId, plan, classes, onSaved, onCancel }: PlanFormProps) {
  const originalDescription = plan?.description ?? null;
  const initial = useMemo(() => parseWorkout(originalDescription), [originalDescription]);
  const [days, setDays] = useState(
    plan ? initial.days : [{ name: '', exercises: [emptyExercise()] }],
  );
  const save = useSavePlan(coachId, plan?.id ?? null);
  const [submitted, setSubmitted] = useState(false);
  const workoutChanged = !plan || days !== initial.days;
  const unnamed = workoutChanged && hasUnnamedExercise(days);
  const {
    control,
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<PlanFormValues>({
    resolver: zodResolver(planSchema),
    defaultValues: {
      target: plan?.sportClassId ? 'class' : 'member',
      memberId: plan?.memberId ? String(plan.memberId) : '',
      sportClassId: plan?.sportClassId ? String(plan.sportClassId) : '',
      title: plan?.title ?? '',
      goal: plan?.goal ?? '',
      startDate: plan?.startDate ?? '',
      endDate: plan?.endDate ?? '',
      notes: initial.notes,
    },
  });
  const target = watch('target');

  const onSubmit = handleSubmit(async (values) => {
    setSubmitted(true);
    if (unnamed) return;
    try {
      const saved = await save.mutateAsync({
        memberId: values.target === 'member' ? Number(values.memberId) : null,
        sportClassId: values.target === 'class' ? Number(values.sportClassId) : null,
        title: values.title,
        goal: values.goal || null,
        startDate: values.startDate || null,
        endDate: values.endDate || null,
        // Không đổi nội dung thì gửi lại đúng chuỗi cũ.
        description:
          !workoutChanged && values.notes === initial.notes
            ? originalDescription
            : serializeWorkout({
                notes: values.notes,
                days: workoutChanged
                  ? days.map((day) => ({
                      ...day,
                      exercises: day.exercises.filter((item) => !isBlankExercise(item)),
                    }))
                  : days,
              }),
      });
      onSaved(saved);
    } catch {
      // Lỗi hiện từ save.error ở cuối form.
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <Panel title="Thông tin giáo án">
        <div className="grid gap-4.5 md:grid-cols-2">
          {/* BE không cho đổi học viên hoặc lớp sau khi tạo. */}
          {!plan && (
            <>
              <fieldset>
                <legend className="mb-1.5 font-semibold">Giáo án dành cho</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['member', 'Một học viên'],
                      ['class', 'Cả lớp'],
                    ] as const
                  ).map(([value, label]) => (
                    <label
                      key={value}
                      className={cn(
                        'flex min-h-[52px] cursor-pointer items-center gap-2 rounded border-[1.5px] px-3 font-semibold',
                        target === value ? 'border-content bg-brand/12' : 'border-muted bg-raised',
                      )}
                    >
                      <input
                        type="radio"
                        value={value}
                        className="h-4 w-4 accent-brand"
                        {...register('target')}
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              {target === 'member' ? (
                <Controller
                  name="memberId"
                  control={control}
                  render={({ field }) => (
                    <MemberPicker
                      id="plan-member"
                      sportClassId={null}
                      value={field.value}
                      onChange={field.onChange}
                      inputRef={field.ref}
                      error={errors.memberId?.message}
                    />
                  )}
                />
              ) : (
                <div>
                  <label htmlFor="plan-class" className="mb-1.5 block font-semibold">
                    Lớp bạn đang dạy
                  </label>
                  <select
                    id="plan-class"
                    className="field field-lg w-full"
                    aria-invalid={errors.sportClassId ? true : undefined}
                    aria-describedby={errors.sportClassId ? 'plan-class-error' : undefined}
                    {...register('sportClassId')}
                  >
                    <option value="">Chọn lớp</option>
                    {classes.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  {errors.sportClassId && (
                    <p id="plan-class-error" className="mt-1.5 text-sm text-danger">
                      {errors.sportClassId.message}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
          <TextField
            id="plan-title"
            label="Tên giáo án"
            placeholder="Ví dụ: Nền tảng sức mạnh 4 tuần"
            error={errors.title?.message}
            {...register('title')}
          />
          <TextField
            id="plan-goal"
            label="Mục tiêu"
            placeholder="Ví dụ: Squat 60 kg đúng kỹ thuật"
            error={errors.goal?.message}
            {...register('goal')}
          />
          <TextField
            id="plan-start"
            label="Ngày bắt đầu"
            type="date"
            error={errors.startDate?.message}
            {...register('startDate')}
          />
          <TextField
            id="plan-end"
            label="Ngày kết thúc"
            type="date"
            error={errors.endDate?.message}
            {...register('endDate')}
          />
        </div>
        <div className="mt-4.5">
          <TextAreaField
            id="plan-notes"
            label="Ghi chú chung"
            placeholder="Khởi động, lưu ý chấn thương, cách tăng tạ"
            {...register('notes')}
          />
        </div>
      </Panel>

      <WorkoutBuilder days={days} onChange={setDays} />

      {submitted && unnamed && (
        <Notice tone="danger">
          Có bài tập chưa nhập tên. Nhập tên hoặc xóa dòng đó rồi lưu lại.
        </Notice>
      )}
      {save.isError && <Notice tone="danger">{serverMessage(save.error, TRAINING_ERRORS)}</Notice>}
      <div className="flex flex-wrap gap-3 border-t border-line pt-5">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Đang lưu…' : plan ? 'Lưu giáo án' : 'Tạo bản nháp'}
        </Button>
        <Button variant="secondary" disabled={save.isPending} onClick={onCancel}>
          Bỏ, không lưu
        </Button>
      </div>
    </form>
  );
}
