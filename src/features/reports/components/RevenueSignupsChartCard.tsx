import { useState } from 'react';
import { BarChart } from '@/shared/components/BarChart';
import { Panel } from '@/shared/components/Panel';
import { EmptyState } from '@/shared/components/StateBlock';
import { ChartColumn } from 'lucide-react';
import { shortMoney } from '@/shared/utils/chartScale';
import { cn } from '@/shared/utils/cn';
import { formatCurrencyVND } from '@/shared/utils/format';
import type { ChartGranularity, RevenueSignupPoint } from '@/features/reports/types';

interface RevenueSignupsChartCardProps {
  series: Record<ChartGranularity, RevenueSignupPoint[]>;
  footnote: Record<ChartGranularity, string>;
  granularityLabels?: Record<ChartGranularity, string>;
  comparisonText: string;
}

/** Tiền và số người khác đơn vị nên vẽ hai biểu đồ xếp chồng, cùng trục thời gian. */
export function RevenueSignupsChartCard({
  series,
  footnote,
  granularityLabels = { monthly: 'Theo tháng', weekly: 'Theo tuần' },
  comparisonText,
}: RevenueSignupsChartCardProps) {
  const [granularity, setGranularity] = useState<ChartGranularity>('monthly');
  const data = series[granularity];

  return (
    <Panel
      title="Doanh thu & đăng ký mới"
      className="h-full"
      action={
        <div role="group" aria-label="Chế độ xem biểu đồ doanh thu" className="flex gap-1">
          {(['monthly', 'weekly'] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={granularity === value}
              onClick={() => setGranularity(value)}
              className={cn(
                'btn btn-sm whitespace-nowrap',
                granularity === value ? 'bg-content text-canvas' : 'btn-secondary',
              )}
            >
              {granularityLabels[value]}
            </button>
          ))}
        </div>
      }
    >
      {data.length === 0 ? (
        <EmptyState icon={ChartColumn} title="Chưa có doanh thu và đăng ký trong kỳ này" />
      ) : (
        <>
          <h3 className="mb-1 text-sm text-muted">Doanh thu</h3>
          <BarChart
            label="Doanh thu"
            points={data.map((point) => ({ label: point.label, value: point.revenueVnd }))}
            formatValue={formatCurrencyVND}
            formatTick={shortMoney}
          />
          <h3 className="mt-3 mb-1 text-sm text-muted">Đăng ký mới</h3>
          <BarChart
            label="Đăng ký mới"
            points={data.map((point) => ({ label: point.label, value: point.newSignups }))}
            formatValue={(value) => `${value} lượt`}
            barClassName="bg-info"
            className="h-32"
          />
        </>
      )}
      <p className="mt-3 flex flex-wrap justify-between gap-2 border-t border-line pt-3 text-sm">
        <span className="text-muted">{footnote[granularity]}</span>
        <b>{comparisonText}</b>
      </p>
    </Panel>
  );
}
