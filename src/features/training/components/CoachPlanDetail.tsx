import { useState } from 'react';
import { ArrowLeft, Pencil } from 'lucide-react';
import { TrainingPlanStatus } from '@/shared/constants/enums';
import { serverMessage } from '@/shared/utils/serverMessage';
import { Button } from '@/shared/components/Button';
import { Modal } from '@/shared/components/Modal';
import { Notice } from '@/shared/components/Notice';
import { Panel } from '@/shared/components/Panel';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { AssignmentForm, RecordForm } from '@/features/training/components/CoachForms';
import { PlanMeta } from '@/features/training/components/PlanMeta';
import { WorkoutView } from '@/features/training/components/WorkoutView';
import { useUpdatePlanStatus } from '@/features/training/hooks/useTraining';
import {
  canAssign,
  canRecord,
  NEXT_PLAN_STATUS,
  PLAN_STATUS,
  TRAINING_ERRORS,
} from '@/features/training/trainingRules';
import type { TrainingPlan, TrainingSession } from '@/features/training/types';

interface CoachPlanDetailProps {
  plan: TrainingPlan;
  target: string;
  sessions: TrainingSession[];
  onEdit: () => void;
  onBack: () => void;
}

export function CoachPlanDetail({ plan, target, sessions, onEdit, onBack }: CoachPlanDetailProps) {
  const updateStatus = useUpdatePlanStatus(plan.id);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const next = NEXT_PLAN_STATUS[plan.status];
  const archived = plan.status === TrainingPlanStatus.ARCHIVED;
  const status = PLAN_STATUS[plan.status];

  return (
    <div className="space-y-5">
      <button type="button" onClick={onBack} className="text-link min-h-11">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Tất cả giáo án
      </button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl leading-tight font-bold break-words">{plan.title}</h2>
          <PlanMeta plan={plan} target={target} />
        </div>
        <StatusBadge label={status.label} tone={status.tone} />
      </div>

      {!archived && (
        <div className="flex flex-wrap gap-3">
          {next && (
            <Button disabled={updateStatus.isPending} onClick={() => updateStatus.mutate(next)}>
              {next === TrainingPlanStatus.ACTIVE ? 'Kích hoạt giáo án' : 'Đánh dấu hoàn thành'}
            </Button>
          )}
          <Button variant="secondary" onClick={onEdit}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Sửa nội dung
          </Button>
          <Button
            variant="danger"
            disabled={updateStatus.isPending}
            onClick={() => setConfirmArchive(true)}
          >
            Lưu trữ
          </Button>
        </div>
      )}
      {plan.status === TrainingPlanStatus.DRAFT && (
        <Notice tone="info">Học viên chỉ thấy giáo án sau khi bạn kích hoạt.</Notice>
      )}
      {updateStatus.isError && (
        <Notice tone="danger">{serverMessage(updateStatus.error, TRAINING_ERRORS)}</Notice>
      )}

      <Panel title="Nội dung">
        <WorkoutView description={plan.description} />
      </Panel>

      {(canAssign(plan.status) || canRecord(plan.status)) && (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          {canAssign(plan.status) && (
            <Panel title="Giao bài tập về nhà">
              <AssignmentForm plan={plan} />
            </Panel>
          )}
          {canRecord(plan.status) && (
            <Panel title="Ghi nhận xét buổi tập">
              <RecordForm plan={plan} sessions={sessions} />
            </Panel>
          )}
        </div>
      )}

      {confirmArchive && (
        <Modal
          title="Lưu trữ giáo án?"
          description={`“${plan.title}” sẽ ẩn khỏi trang của học viên và không mở lại được.`}
          busy={updateStatus.isPending}
          onClose={() => setConfirmArchive(false)}
        >
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              variant="secondary"
              disabled={updateStatus.isPending}
              onClick={() => setConfirmArchive(false)}
            >
              Giữ lại
            </Button>
            <Button
              variant="danger-solid"
              disabled={updateStatus.isPending}
              onClick={() =>
                updateStatus.mutate(TrainingPlanStatus.ARCHIVED, {
                  onSettled: () => setConfirmArchive(false),
                })
              }
            >
              {updateStatus.isPending ? 'Đang lưu trữ…' : 'Lưu trữ'}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
