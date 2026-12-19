import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { formatLocalDate, formatLocalTime, toDateKeyVN } from '@/shared/utils/format';
import { serverMessage } from '@/shared/utils/serverMessage';
import { Button } from '@/shared/components/Button';
import { Notice } from '@/shared/components/Notice';
import { TextAreaField } from '@/shared/components/TextAreaField';
import { TextField } from '@/shared/components/TextField';
import { MemberPicker } from '@/features/training/components/MemberPicker';
import { useCreateAssignment, useCreateRecord } from '@/features/training/hooks/useTraining';
import { TRAINING_ERRORS } from '@/features/training/trainingRules';
import type { TrainingPlan, TrainingSession } from '@/features/training/types';

const memberIdField = z.string().min(1, 'Chọn một hội viên');

const assignmentSchema = z.object({
  memberId: memberIdField,
  title: z.string().trim().min(1, 'Vui lòng nhập tên bài tập').max(200, 'Tối đa 200 ký tự'),
  description: z.string().trim(),
  dueDate: z.string(),
});

/** Giáo án của một học viên thì mã hội viên cố định; giáo án của lớp thì Coach chọn từng người. */
const fixedMember = (plan: TrainingPlan) => (plan.memberId === null ? '' : String(plan.memberId));

export function AssignmentForm({ plan }: { plan: TrainingPlan }) {
  const create = useCreateAssignment(plan.id);
  const defaults = { memberId: fixedMember(plan), title: '', description: '', dueDate: '' };
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<z.infer<typeof assignmentSchema>>({
    resolver: zodResolver(assignmentSchema),
    defaultValues: defaults,
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await create.mutateAsync({
        memberId: Number(values.memberId),
        title: values.title,
        description: values.description || null,
        dueDate: values.dueDate || null,
      });
      reset({ ...defaults, memberId: values.memberId });
    } catch {
      // Lỗi hiện từ create.error bên dưới.
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {create.isSuccess && (
        <Notice tone="success">
          Đã giao “{create.data.title}” cho hội viên #{create.data.memberId}.
        </Notice>
      )}
      {create.isError && (
        <Notice tone="danger">{serverMessage(create.error, TRAINING_ERRORS)}</Notice>
      )}
      {plan.memberId === null && (
        <Controller
          name="memberId"
          control={control}
          render={({ field }) => (
            <MemberPicker
              id="assignment-member"
              sportClassId={plan.sportClassId}
              value={field.value}
              onChange={field.onChange}
              inputRef={field.ref}
              error={errors.memberId?.message}
            />
          )}
        />
      )}
      <TextField
        id="assignment-title"
        label="Bài tập"
        placeholder="Ví dụ: Plank 3 hiệp 45 giây"
        error={errors.title?.message}
        {...register('title')}
      />
      <TextAreaField
        id="assignment-description"
        label="Hướng dẫn"
        rows={2}
        {...register('description')}
      />
      <TextField
        id="assignment-due"
        label="Hạn hoàn thành"
        type="date"
        min={toDateKeyVN()}
        error={errors.dueDate?.message}
        {...register('dueDate')}
      />
      <Button type="submit" disabled={create.isPending}>
        {create.isPending ? 'Đang giao…' : 'Giao bài tập'}
      </Button>
    </form>
  );
}

const recordSchema = z
  .object({
    memberId: memberIdField,
    classSessionId: z.string(),
    result: z.string().trim(),
    coachComment: z.string().trim(),
    progressNote: z.string().trim(),
  })
  // BE nhận cả khi ba ô đều trống; FE chặn để không tạo nhận xét rỗng.
  .refine((values) => values.result || values.coachComment || values.progressNote, {
    path: ['result'],
    message: 'Nhập ít nhất một trong ba ô',
  });

export function RecordForm({
  plan,
  sessions,
}: {
  plan: TrainingPlan;
  sessions: TrainingSession[];
}) {
  const create = useCreateRecord(plan.id);
  const defaults = {
    memberId: fixedMember(plan),
    classSessionId: '',
    result: '',
    coachComment: '',
    progressNote: '',
  };
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<z.infer<typeof recordSchema>>({
    resolver: zodResolver(recordSchema),
    defaultValues: defaults,
  });
  const today = toDateKeyVN();
  const pastSessions = sessions
    .filter((item) => item.sportClassId === plan.sportClassId && item.sessionDate <= today)
    .sort((a, b) => (b.sessionDate + b.startTime).localeCompare(a.sessionDate + a.startTime));

  const onSubmit = handleSubmit(async (values) => {
    try {
      await create.mutateAsync({
        memberId: Number(values.memberId),
        classSessionId: values.classSessionId ? Number(values.classSessionId) : null,
        result: values.result || null,
        coachComment: values.coachComment || null,
        progressNote: values.progressNote || null,
      });
      reset({ ...defaults, memberId: values.memberId });
    } catch {
      // Lỗi hiện từ create.error bên dưới.
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {create.isSuccess && (
        <Notice tone="success">Đã lưu nhận xét cho hội viên #{create.data.memberId}.</Notice>
      )}
      {create.isError && (
        <Notice tone="danger">{serverMessage(create.error, TRAINING_ERRORS)}</Notice>
      )}
      {plan.memberId === null && (
        <>
          <Controller
            name="memberId"
            control={control}
            render={({ field }) => (
              <MemberPicker
                id="record-member"
                sportClassId={plan.sportClassId}
                value={field.value}
                onChange={field.onChange}
                inputRef={field.ref}
                error={errors.memberId?.message}
              />
            )}
          />
          <div>
            <label htmlFor="record-session" className="mb-1.5 block font-semibold">
              Buổi học
            </label>
            <select
              id="record-session"
              className="field field-lg w-full"
              {...register('classSessionId')}
            >
              <option value="">Không gắn với buổi nào</option>
              {pastSessions.map((item) => (
                <option key={item.id} value={item.id}>
                  {formatLocalDate(item.sessionDate)} lúc {formatLocalTime(item.startTime)}
                </option>
              ))}
            </select>
          </div>
        </>
      )}
      <TextAreaField
        id="record-result"
        label="Kết quả buổi tập"
        rows={2}
        placeholder="Ví dụ: Squat 50 kg, 4 hiệp 8 lần"
        error={errors.result?.message}
        {...register('result')}
      />
      <TextAreaField id="record-comment" label="Nhận xét" rows={2} {...register('coachComment')} />
      <TextAreaField
        id="record-progress"
        label="Tiến độ so với mục tiêu"
        rows={2}
        {...register('progressNote')}
      />
      <Button type="submit" disabled={create.isPending}>
        {create.isPending ? 'Đang lưu…' : 'Lưu nhận xét'}
      </Button>
    </form>
  );
}
