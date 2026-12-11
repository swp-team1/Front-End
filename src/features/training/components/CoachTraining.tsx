import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ClipboardList, Plus } from 'lucide-react';
import { TrainingPlanStatus } from '@/shared/constants/enums';
import { cn } from '@/shared/utils/cn';
import { serverMessage } from '@/shared/utils/serverMessage';
import { Button } from '@/shared/components/Button';
import { Notice } from '@/shared/components/Notice';
import { PageHeader } from '@/shared/components/PageHeader';
import { EmptyState, ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Tabs } from '@/shared/components/Tabs';
import { CoachPlanDetail } from '@/features/training/components/CoachPlanDetail';
import { ExerciseLibrary } from '@/features/training/components/ExerciseLibrary';
import { PlanForm } from '@/features/training/components/PlanForm';
import { PlanMeta } from '@/features/training/components/PlanMeta';
import { RecordList } from '@/features/training/components/RecordList';
import { useCoachSessions, usePlans, useRecords } from '@/features/training/hooks/useTraining';
import { PLAN_STATUS } from '@/features/training/trainingRules';
import type { TrainingClass, TrainingPlan } from '@/features/training/types';
import { parseWorkout, workoutTotals } from '@/features/training/workoutText';

type Tab = 'plans' | 'archived' | 'records' | 'library';

export function CoachTraining({ coachId }: { coachId: number }) {
  // ?plan=12 mở giáo án 12, ?plan=new mở form tạo: nút Quay lại của trình duyệt dùng được.
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>('plans');
  const [editing, setEditing] = useState(false);
  const plans = usePlans(coachId, true);
  const records = useRecords(coachId, true);
  const sessions = useCoachSessions(coachId);

  const classes: TrainingClass[] = [
    ...new Map(
      (sessions.data ?? []).map((item) => [
        item.sportClassId,
        { id: item.sportClassId, name: item.sportClassName },
      ]),
    ).values(),
  ];
  const targetOf = (plan: TrainingPlan) =>
    plan.sportClassId === null
      ? `Hội viên #${plan.memberId}`
      : `Lớp ${classes.find((item) => item.id === plan.sportClassId)?.name ?? `#${plan.sportClassId}`}`;

  const openPlan = (value: string | null) => {
    setEditing(false);
    setParams(value === null ? {} : { plan: value });
  };

  const requested = params.get('plan');
  const allPlans = plans.data ?? [];
  const current = allPlans.find((plan) => String(plan.id) === requested) ?? null;
  const formOpen = requested === 'new' || (current !== null && editing);

  if (formOpen) {
    return (
      <div className="space-y-5">
        <PageHeader title={current ? 'Sửa giáo án' : 'Giáo án mới'} />
        {sessions.isError && (
          <Notice tone="warning">
            Không tải được danh sách lớp bạn dạy. Vẫn tạo được giáo án cho một học viên.
          </Notice>
        )}
        <PlanForm
          key={requested}
          coachId={coachId}
          plan={current}
          classes={classes}
          onSaved={(plan) => openPlan(String(plan.id))}
          onCancel={() => (current ? setEditing(false) : openPlan(null))}
        />
      </div>
    );
  }

  if (plans.isPending || (plans.isError && !plans.data)) {
    return (
      <div className="space-y-5">
        <PageHeader title="Kế hoạch tập luyện" />
        {plans.isPending ? (
          <LoadingRows rows={5} label="Đang tải giáo án…" />
        ) : (
          <ErrorState
            message={serverMessage(plans.error, {}, 'Không tải được giáo án.')}
            onRetry={() => void plans.refetch()}
          />
        )}
      </div>
    );
  }

  if (current) {
    return (
      <>
        <PageHeader title="Kế hoạch tập luyện" />
        <CoachPlanDetail
          key={current.id}
          plan={current}
          target={targetOf(current)}
          sessions={sessions.data ?? []}
          onEdit={() => setEditing(true)}
          onBack={() => openPlan(null)}
        />
      </>
    );
  }

  const isArchived = (plan: TrainingPlan) => plan.status === TrainingPlanStatus.ARCHIVED;
  const archived = allPlans.filter(isArchived);
  const active = allPlans.filter((plan) => !isArchived(plan));
  const shown = tab === 'archived' ? archived : active;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kế hoạch tập luyện"
        actions={
          <Button className="ml-auto" onClick={() => openPlan('new')}>
            <Plus className="h-5 w-5" aria-hidden="true" />
            Tạo giáo án
          </Button>
        }
      />
      {requested && <Notice tone="warning">Không tìm thấy giáo án này.</Notice>}
      <Tabs
        ariaLabel="Nội dung huấn luyện"
        idPrefix="training"
        items={[
          { id: 'plans', label: 'Giáo án', count: active.length },
          { id: 'archived', label: 'Đã lưu trữ', count: archived.length },
          { id: 'records', label: 'Nhận xét đã ghi', count: records.data?.length },
          { id: 'library', label: 'Thư viện bài tập' },
        ]}
        value={tab}
        onChange={setTab}
      />
      <section
        role="tabpanel"
        id={`training-panel-${tab}`}
        aria-labelledby={`training-tab-${tab}`}
        className={cn(
          'rounded-lg border border-line bg-surface px-5',
          tab === 'library' ? 'py-5' : 'py-2',
        )}
      >
        {tab === 'library' ? (
          <ExerciseLibrary />
        ) : tab === 'records' ? (
          records.isPending ? (
            <LoadingRows rows={4} label="Đang tải nhận xét…" />
          ) : records.isError && !records.data ? (
            <ErrorState
              message={serverMessage(records.error, {}, 'Không tải được nhận xét.')}
              onRetry={() => void records.refetch()}
            />
          ) : (
            <RecordList
              records={records.data}
              emptyText="Bạn chưa ghi nhận xét nào"
              heading={(record) => {
                const plan = allPlans.find((item) => item.id === record.trainingPlanId);
                return `Hội viên #${record.memberId}${plan ? `, ${plan.title}` : ''}`;
              }}
            />
          )
        ) : shown.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={tab === 'archived' ? 'Chưa có giáo án lưu trữ' : 'Bạn chưa có giáo án nào'}
          >
            {tab === 'plans' && 'Tạo giáo án cho một học viên hoặc cho cả lớp bạn dạy.'}
          </EmptyState>
        ) : (
          <ul>
            {shown.map((plan) => {
              const totals = workoutTotals(parseWorkout(plan.description).days);
              const status = PLAN_STATUS[plan.status];
              return (
                <li
                  key={plan.id}
                  className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line py-4 first:border-0"
                >
                  <div className="min-w-0 flex-1 basis-72">
                    <button
                      type="button"
                      onClick={() => openPlan(String(plan.id))}
                      className="min-h-9 text-left text-lg font-bold break-words underline-offset-4 hover:underline"
                    >
                      {plan.title}
                    </button>
                    <PlanMeta plan={plan} target={targetOf(plan)} />
                  </div>
                  {totals.exercises > 0 && (
                    <span className="text-muted tabular-nums">
                      {totals.days} buổi, {totals.exercises} bài
                    </span>
                  )}
                  <StatusBadge label={status.label} tone={status.tone} />
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
