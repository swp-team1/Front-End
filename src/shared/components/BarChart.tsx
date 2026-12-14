import { cn } from '@/shared/utils/cn';
import { chartTicks } from '@/shared/utils/chartScale';

interface BarChartProps {
  /** Tên dữ liệu cho trình đọc màn hình, ví dụ "Doanh thu theo ngày". */
  label: string;
  points: { label: string; value: number }[];
  /** Số đầy đủ khi rê chuột hoặc Tab vào cột. */
  formatValue: (value: number) => string;
  /** Số rút gọn trên trục tung. */
  formatTick?: (value: number) => string;
  barClassName?: string;
  className?: string;
}

/** Biểu đồ cột một trục tung. Muốn so hai đại lượng khác đơn vị thì vẽ hai biểu đồ. */
export function BarChart({
  label,
  points,
  formatValue,
  formatTick = String,
  barClassName = 'bg-bar',
  className = 'h-52',
}: BarChartProps) {
  if (points.length === 0) return null;

  const ticks = chartTicks(Math.max(0, ...points.map((point) => point.value)));
  const top = ticks.at(-1) || 1;
  const best = points.reduce((a, b) => (b.value > a.value ? b : a));
  // Nhiều cột thì chỉ ghi nhãn cách quãng để chữ không đè nhau trên điện thoại.
  const maxLabels = points[0].label.length > 5 ? 4 : 7;
  const labelStep = Math.ceil(points.length / maxLabels);

  return (
    <div
      role="group"
      aria-label={`${label}, cao nhất ${best.label}: ${formatValue(best.value)}`}
      className={cn('pt-2 pb-6 pl-12 text-[12px] text-muted', className)}
    >
      <div className="relative h-full">
        {ticks.map((tick) => (
          <div
            key={tick}
            className="absolute inset-x-0 border-t border-line"
            style={{ bottom: `${(tick / top) * 100}%` }}
          >
            <span className="absolute top-0 -left-12 w-10 -translate-y-1/2 text-right tabular-nums">
              {formatTick(tick)}
            </span>
          </div>
        ))}

        <div className="absolute inset-0 flex">
          {points.map((point, index) => (
            <div
              key={point.label}
              role="img"
              tabIndex={0}
              aria-label={`${point.label}: ${formatValue(point.value)}`}
              className="group relative flex min-w-0 flex-1 items-end justify-center"
            >
              <span
                className={cn(
                  'w-[62%] max-w-6 rounded-t-[4px] group-hover:bg-content group-focus:bg-content',
                  barClassName,
                )}
                style={{ height: `${(point.value / top) * 100}%` }}
              />
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 hidden -translate-x-1/2 rounded-md bg-content px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-canvas group-hover:block group-focus:block">
                {point.label}: {formatValue(point.value)}
              </span>
              {index % labelStep === 0 && (
                <span className="absolute top-full mt-1.5 whitespace-nowrap">{point.label}</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
