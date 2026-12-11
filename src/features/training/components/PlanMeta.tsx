import { formatLocalDate } from '@/shared/utils/format';
import type { TrainingPlan } from '@/features/training/types';

function periodText({ startDate, endDate }: TrainingPlan): string {
  if (startDate && endDate) return `${formatLocalDate(startDate)} đến ${formatLocalDate(endDate)}`;
  if (startDate) return `Từ ${formatLocalDate(startDate)}`;
  if (endDate) return `Đến ${formatLocalDate(endDate)}`;
  return 'Chưa đặt thời gian';
}

export function PlanMeta({ plan, target }: { plan: TrainingPlan; target?: string }) {
  return (
    <>
      <p className="text-muted tabular-nums">
        {target && `${target} · `}
        {periodText(plan)}
      </p>
      {plan.goal && <p className="max-w-[75ch] break-words">Mục tiêu: {plan.goal}</p>}
    </>
  );
}
