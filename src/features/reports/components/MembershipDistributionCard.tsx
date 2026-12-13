import { Package } from 'lucide-react';
import { Panel } from '@/shared/components/Panel';
import { EmptyState } from '@/shared/components/StateBlock';
import { formatCurrencyVND } from '@/shared/utils/format';
import type { MembershipPlanSlice } from '@/features/reports/types';

interface MembershipDistributionCardProps {
  slices: MembershipPlanSlice[];
  totalMembers: number;
  unitLabel?: string;
}

/** Thanh ngang có tên và số ngay cạnh, không phải dò màu với chú thích như biểu đồ tròn. */
export function MembershipDistributionCard({
  slices,
  totalMembers,
  unitLabel = 'hội viên',
}: MembershipDistributionCardProps) {
  const format = new Intl.NumberFormat('vi-VN').format;
  return (
    <Panel title="Phân bổ gói thành viên" className="h-full">
      {slices.length === 0 ? (
        <EmptyState icon={Package} title="Chưa có dữ liệu phân bổ gói trong kỳ này" />
      ) : (
        <>
          <p className="mb-4">
            <b className="font-display text-5xl leading-none font-extrabold tabular-nums">
              {format(totalMembers)}
            </b>{' '}
            <span className="text-muted">{unitLabel}</span>
          </p>
          <ul>
            {slices.map((slice) => (
              <li key={slice.id} className="py-2.5">
                <div className="flex justify-between gap-3">
                  <span className="min-w-0 font-medium">{slice.name}</span>
                  <span className="flex shrink-0 gap-3 text-sm tabular-nums">
                    <span className="text-muted">{format(slice.membersCount)}</span>
                    <b>{slice.percentage}%</b>
                  </span>
                </div>
                {slice.revenueVnd !== undefined && (
                  <p className="mt-0.5 text-xs text-muted tabular-nums">
                    Doanh thu: {formatCurrencyVND(slice.revenueVnd)}
                  </p>
                )}
                <div className="mt-1.5 h-2 overflow-hidden rounded bg-raised">
                  <div
                    className="h-full rounded-r bg-bar"
                    style={{ width: `${Math.min(slice.percentage, 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}
