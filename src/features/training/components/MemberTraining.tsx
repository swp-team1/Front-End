import { useState } from 'react';
import { ClipboardList, Dumbbell } from 'lucide-react';
import { TrainingAssignmentStatus, TrainingPlanStatus } from '@/shared/constants/enums';
import { formatDateTimeVN, formatLocalDate, toDateKeyVN } from '@/shared/utils/format';
import { serverMessage } from '@/shared/utils/serverMessage';
import { countPerWeek } from '@/shared/utils/week';
import { BarChart } from '@/shared/components/BarChart';
import { Button } from '@/shared/components/Button';
import { Notice } from '@/shared/components/Notice';
import { PageHeader } from '@/shared/components/PageHeader';
import { Panel } from '@/shared/components/Panel';
import { EmptyState, ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Tabs } from '@/shared/components/Tabs';
import { ExerciseLibrary } from '@/features/training/components/ExerciseLibrary';
import { PlanMeta } from '@/features/training/components/PlanMeta';
import { RecordList } from '@/features/training/components/RecordList';
import { WorkoutView } from '@/features/training/components/WorkoutView';
import {
  useMyAssignments,
  usePlans,
  useRecords,
  useTrainingClasses,
  useUpdateAssignmentStatus,
} from '@/features/training/hooks/useTraining';
import {
  ASSIGNMENT_STATUS,
  isOverdue,
  PLAN_STATUS,
  TRAINING_ERRORS,
} from '@/features/training/trainingRules';
import type {
  TrainingAssignment,
  TrainingClass,
  TrainingPlan,
  TrainingRecord,
} from '@/features/training/types';

const { ASSIGNED, IN_PROGRESS, COMPLETED } = TrainingAssignmentStatus;

function PlanList({ plans, classes }: { plans: TrainingPlan[]; classes: TrainingClass[] }) {
  if (plans.length === 0) {
    return (
      <EmptyState icon={ClipboardList} title="Bạn chưa có giáo án">
        Huấn luyện viên soạn giáo án cho riêng bạn hoặc cho lớp bạn đã đặt buổi sẽ hiện ở đây.
      </EmptyState>
    );
  }
  return (
    <div className="grid gap-5">
      {plans.map((plan) => {
        const className = classes.find((item) => item.id === plan.sportClassId)?.name;
        const target =
          plan.sportClassId === null
            ? 'Giáo án riêng'
            : `Lớp ${className ?? `#${plan.sportClassId}`}`;
        const status = PLAN_STATUS[plan.status];
        return (
          <Panel
            key={plan.id}
            title={plan.title}
            action={<StatusBadge label={status.label} tone={status.tone} />}
          >
            <PlanMeta plan={plan} target={target} />
            <div className="mt-4">
              <WorkoutView description={plan.description} />
            </div>
          </Panel>
        );
      })}
    </div>
  );
}

function AssignmentList({
  assignments,
  plans,
}: {
  assignments: TrainingAssignment[];
  plans: TrainingPlan[];
}) {
  const update = useUpdateAssignmentStatus();
  const todayKey = toDateKeyVN();
  if (assignments.length === 0) {
    return <EmptyState icon={Dumbbell} title="Chưa có bài tập nào được giao" />;
  }
  // Việc chưa xong lên trước, giữ thứ tự hạn gần nhất mà BE đã sắp.
  const sorted = [...assignments].sort(
    (a, b) => Number(a.status === COMPLETED) - Number(b.status === COMPLETED),
  );
  return (
    <div className="space-y-4">
      {update.isError && (
        <Notice tone="danger">{serverMessage(update.error, TRAINING_ERRORS)}</Notice>
      )}
      <ul className="rounded-lg border border-line bg-surface px-5 py-1">
        {sorted.map((item) => {
          const plan = plans.find((candidate) => candidate.id === item.trainingPlanId);
          // BE chỉ cho học viên cập nhật khi giáo án đang áp dụng.
          const editable = plan?.status === TrainingPlanStatus.ACTIVE && item.status !== COMPLETED;
          const overdue = isOverdue(item, todayKey);
          const status = ASSIGNMENT_STATUS[item.status];
          return (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line py-4 first:border-0"
            >
              <div className="min-w-0 flex-1 basis-72">
                <p className="font-bold break-words">{item.title}</p>
                {item.description && (
                  <p className="max-w-[75ch] break-words whitespace-pre-line">{item.description}</p>
                )}
                <p className="text-sm text-muted tabular-nums">
                  {plan?.title}
                  {item.completedAt
                    ? ` · Xong lúc ${formatDateTimeVN(item.completedAt)}`
                    : item.dueDate && ` · Hạn ${formatLocalDate(item.dueDate)}`}
                </p>
              </div>
              <StatusBadge
                label={overdue ? 'Quá hạn' : status.label}
                tone={overdue ? 'warning' : status.tone}
              />
              {editable && (
                <div className="flex flex-wrap gap-2">
                  {item.status === ASSIGNED && (
                    <Button
                      variant="secondary"
                      disabled={update.isPending}
                      aria-label={`Bắt đầu ${item.title}`}
                      onClick={() => update.mutate({ id: item.id, status: IN_PROGRESS })}
                    >
                      Bắt đầu
                    </Button>
                  )}
                  <Button
                    disabled={update.isPending}
                    aria-label={`Đánh dấu đã xong ${item.title}`}
                    onClick={() => update.mutate({ id: item.id, status: COMPLETED })}
                  >
                    Đã xong
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Progress({
  assignments,
  records,
  plans,
}: {
  assignments: TrainingAssignment[];
  records: TrainingRecord[];
  plans: TrainingPlan[];
}) {
  const completed = assignments.filter((item) => item.completedAt !== null);
  const weeks = countPerWeek(
    completed.map((item) => toDateKeyVN(new Date(item.completedAt as string))),
    toDateKeyVN(),
  );
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
      <Panel title="Nhận xét của huấn luyện viên">
        <RecordList
          records={records}
          emptyText="Huấn luyện viên chưa ghi nhận xét nào"
          heading={(record) =>
            plans.find((plan) => plan.id === record.trainingPlanId)?.title ??
            `Giáo án #${record.trainingPlanId}`
          }
        />
      </Panel>
      <Panel title="Bài tập hoàn thành mỗi tuần">
        <p className="mb-2 text-muted">
          <b className="mr-1 font-display text-5xl leading-none font-black text-content tabular-nums">
            {completed.length}/{assignments.length}
          </b>{' '}
          bài đã xong
        </p>
        {completed.length > 0 ? (
          <>
            <BarChart
              label="Số bài tập hoàn thành trong 8 tuần gần đây"
              points={weeks.map((week) => ({
                label: formatLocalDate(week.weekStart).slice(0, 5),
                value: week.count,
              }))}
              formatValue={(value) => `${value} bài`}
              formatTick={(tick) => (Number.isInteger(tick) ? String(tick) : '')}
            />
            <p className="text-sm text-muted">Mỗi cột là một tuần, ghi theo ngày thứ Hai.</p>
          </>
        ) : (
          <p className="text-muted">Biểu đồ hiện khi bạn hoàn thành bài tập đầu tiên.</p>
        )}
      </Panel>
    </div>
  );
}

type Tab = 'plans' | 'assignments' | 'progress' | 'library';

export function MemberTraining({ memberId }: { memberId: number }) {
  const [tab, setTab] = useState<Tab>('plans');
  const plans = usePlans(memberId, false);
  const assignments = useMyAssignments(memberId);
  const records = useRecords(memberId, false);
  const classes = useTrainingClasses();

  const queries = [plans, assignments, records];
  const failed = queries.find((query) => query.isError && !query.data);
  const open = (assignments.data ?? []).filter((item) => item.status !== COMPLETED).length;

  return (
    <div className="space-y-5">
      <PageHeader title="Kế hoạch tập luyện" />
      <Tabs
        ariaLabel="Nội dung tập luyện"
        idPrefix="training"
        items={[
          { id: 'plans', label: 'Giáo án', count: plans.data?.length },
          { id: 'assignments', label: 'Bài tập được giao', count: assignments.data && open },
          { id: 'progress', label: 'Tiến độ & nhận xét' },
          { id: 'library', label: 'Thư viện bài tập' },
        ]}
        value={tab}
        onChange={setTab}
      />
      <div role="tabpanel" id={`training-panel-${tab}`} aria-labelledby={`training-tab-${tab}`}>
        {tab === 'library' ? (
          // Danh mục nằm sẵn trong ứng dụng nên vẫn xem được khi API lỗi.
          <Panel title="Thư viện bài tập">
            <ExerciseLibrary />
          </Panel>
        ) : failed ? (
          <ErrorState
            message={serverMessage(failed.error, {}, 'Không tải được dữ liệu tập luyện.')}
            onRetry={() => queries.forEach((query) => void query.refetch())}
          />
        ) : !plans.data || !assignments.data || !records.data ? (
          <LoadingRows rows={5} label="Đang tải dữ liệu tập luyện…" />
        ) : tab === 'plans' ? (
          <PlanList plans={plans.data} classes={classes.data ?? []} />
        ) : tab === 'assignments' ? (
          <AssignmentList assignments={assignments.data} plans={plans.data} />
        ) : (
          <Progress assignments={assignments.data} records={records.data} plans={plans.data} />
        )}
      </div>
    </div>
  );
}
