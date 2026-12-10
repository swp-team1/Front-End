import { useState } from 'react';
import { cn } from '@/shared/utils/cn';
import { formatCurrencyVND } from '@/shared/utils/format';
import type { ChartGranularity, RevenueSignupPoint } from '@/features/reports/types';

interface RevenueSignupsChartCardProps {
  series: Record<ChartGranularity, RevenueSignupPoint[]>;
  footnote: Record<ChartGranularity, string>;
  granularityLabels?: Record<ChartGranularity, string>;
  comparisonText: string;
}

function getNiceMax(maxValue: number, steps: number): number {
  if (maxValue <= 0) return steps;
  const rawStep = maxValue / steps;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / magnitude;
  let niceNormalized = 1;
  if (normalized > 5) niceNormalized = 10;
  else if (normalized > 2) niceNormalized = 5;
  else if (normalized > 1) niceNormalized = 2;
  return niceNormalized * magnitude * steps;
}

function formatCompactVndAxis(value: number): string {
  if (value === 0) return '0 ₫';
  if (value >= 1_000_000) {
    const millions = value / 1_000_000;
    const formatted = Number.isInteger(millions) ? String(millions) : millions.toFixed(1).replace('.', ',');
    return `${formatted}tr`;
  }
  return `${Math.round(value / 1_000)}k`;
}

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const midX = ((p0.x + p1.x) / 2).toFixed(1);
    path += ` C ${midX} ${p0.y.toFixed(1)}, ${midX} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return path;
}

export function RevenueSignupsChartCard({
  series,
  footnote,
  granularityLabels = { monthly: 'Theo tháng', weekly: 'Theo tuần' },
  comparisonText,
}: RevenueSignupsChartCardProps) {
  const [granularity, setGranularity] = useState<ChartGranularity>('monthly');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const data = series[granularity];
  const gridSteps = 4;
  const maxRevenue = getNiceMax(
    Math.max(...data.map((d) => d.revenueVnd), 1),
    gridSteps,
  );
  const maxSignups = getNiceMax(
    Math.max(...data.map((d) => d.newSignups), 1),
    gridSteps,
  );

  // SVG coordinate system
  const width = 640;
  const height = 236;
  const padLeft = 48;
  const padRight = 38;
  const padTop = 18;
  const padBottom = 34;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;
  const baselineY = padTop + plotHeight;

  const slotWidth = plotWidth / Math.max(data.length, 1);
  const barWidth = Math.min(38, slotWidth * 0.44);

  const computedPoints = data.map((item, idx) => {
    const cx = padLeft + slotWidth * idx + slotWidth / 2;
    const barHeight = (item.revenueVnd / maxRevenue) * plotHeight;
    const barY = baselineY - barHeight;
    const lineY = baselineY - (item.newSignups / maxSignups) * plotHeight;
    return {
      ...item,
      cx,
      barX: cx - barWidth / 2,
      barY,
      barHeight,
      lineY,
    };
  });

  const linePath = buildSmoothPath(computedPoints.map((p) => ({ x: p.cx, y: p.lineY })));
  const activePoint = hoveredIndex !== null ? computedPoints[hoveredIndex] : null;

  return (
    <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Doanh thu &amp; đăng ký mới</h2>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Doanh thu (VNĐ)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-blue-600" />
              Đăng ký mới
            </span>
          </div>
        </div>

        <div
          className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
          role="group"
          aria-label="Chế độ xem biểu đồ doanh thu"
        >
          <button
            type="button"
            onClick={() => {
              setGranularity('monthly');
              setHoveredIndex(null);
            }}
            className={cn(
              'rounded-md px-3 py-1 text-xs font-medium transition',
              granularity === 'monthly'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-700',
            )}
          >
            {granularityLabels.monthly}
          </button>
          <button
            type="button"
            onClick={() => {
              setGranularity('weekly');
              setHoveredIndex(null);
            }}
            className={cn(
              'rounded-md px-3 py-1 text-xs font-medium transition',
              granularity === 'weekly'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-700',
            )}
          >
            {granularityLabels.weekly}
          </button>
        </div>
      </div>

      <div className="relative mt-4 flex-1">
        {data.length === 0 ? (
          <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-500 sm:h-60">
            Chưa có dữ liệu doanh thu và đăng ký trong kỳ này.
          </div>
        ) : (
          <>
            {activePoint && (
          <div
            className="pointer-events-none absolute top-0 right-1 z-10 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-sm backdrop-blur-xs"
            role="status"
          >
            <p className="font-semibold text-slate-900">{activePoint.label}</p>
            <p className="mt-0.5 text-emerald-700">
              Doanh thu: <span className="font-semibold">{formatCurrencyVND(activePoint.revenueVnd)}</span>
            </p>
            <p className="text-blue-600">
              Đăng ký mới: <span className="font-semibold">{activePoint.newSignups} hội viên</span>
            </p>
          </div>
        )}

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-56 w-full overflow-visible sm:h-60"
          role="img"
          aria-label="Biểu đồ cột doanh thu và đường xu hướng đăng ký mới"
        >
          {/* Horizontal grid lines + dual Y-axis ticks */}
          {Array.from({ length: gridSteps + 1 }).map((_, idx) => {
            const ratio = idx / gridSteps;
            const y = baselineY - ratio * plotHeight;
            const revVal = ratio * maxRevenue;
            const signupVal = Math.round(ratio * maxSignups);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke={idx === 0 ? '#cbd5e1' : '#f1f5f9'}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px]"
                >
                  {formatCompactVndAxis(revVal)}
                </text>
                <text
                  x={width - padRight + 8}
                  y={y + 4}
                  textAnchor="start"
                  className="fill-slate-400 text-[10px]"
                >
                  {signupVal}
                </text>
              </g>
            );
          })}

          {/* Revenue bars */}
          {computedPoints.map((pt, idx) => {
            const isLast = idx === computedPoints.length - 1;
            const isHovered = hoveredIndex === idx;
            const fill = isHovered ? '#047857' : isLast ? '#059669' : '#10b981';
            return (
              <g
                key={pt.label}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                className="cursor-pointer"
              >
                {/* Invisible wider hit area for smooth hovering */}
                <rect
                  x={padLeft + slotWidth * idx}
                  y={padTop}
                  width={slotWidth}
                  height={plotHeight}
                  fill="transparent"
                />
                <rect
                  x={pt.barX}
                  y={pt.barY}
                  width={barWidth}
                  height={Math.max(pt.barHeight, 2)}
                  rx={4}
                  fill={fill}
                  opacity={hoveredIndex !== null && !isHovered ? 0.65 : 0.92}
                  className="transition-all duration-150"
                />
                <text
                  x={pt.cx}
                  y={height - 10}
                  textAnchor="middle"
                  className={cn(
                    'text-[10px] transition-colors',
                    isHovered ? 'fill-slate-900 font-semibold' : 'fill-slate-500',
                  )}
                >
                  {pt.label}
                </text>
              </g>
            );
          })}

          {/* Smooth new signups line */}
          <path
            d={linePath}
            fill="none"
            stroke="#2563eb"
            strokeWidth={2.25}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="pointer-events-none"
          />

          {/* Line nodes */}
          {computedPoints.map((pt, idx) => {
            const isHovered = hoveredIndex === idx;
            return (
              <circle
                key={`dot-${pt.label}`}
                cx={pt.cx}
                cy={pt.lineY}
                r={isHovered ? 5 : 3.5}
                fill="#2563eb"
                stroke="#ffffff"
                strokeWidth={2}
                className="pointer-events-none transition-all duration-150"
              />
            );
          })}
        </svg>
          </>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
        <span className="text-slate-500">{footnote[granularity]}</span>
        <span className="font-semibold text-emerald-600">{comparisonText}</span>
      </div>
    </section>
  );
}
