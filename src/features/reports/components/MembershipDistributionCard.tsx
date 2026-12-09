import { useState } from 'react';
import { cn } from '@/shared/utils/cn';
import type { MembershipPlanSlice } from '@/features/reports/types';

interface MembershipDistributionCardProps {
  slices: MembershipPlanSlice[];
  totalMembers: number;
  unitLabel?: string;
}

export function MembershipDistributionCard({
  slices,
  totalMembers,
  unitLabel = 'hội viên',
}: MembershipDistributionCardProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const size = 168;
  const center = size / 2;
  const radius = 58;
  const strokeWidth = 20;
  const circumference = 2 * Math.PI * radius;
  const gapPx = 4;

  const segments = slices.reduce<
    (MembershipPlanSlice & { dashLength: number; dashOffset: number })[]
  >((acc, slice) => {
    const prevPct = acc.reduce((sum, item) => sum + item.percentage, 0);
    const segmentLength = (slice.percentage / 100) * circumference;
    const dashLength = Math.max(segmentLength - gapPx, 0);
    const dashOffset = -(prevPct / 100) * circumference;
    acc.push({ ...slice, dashLength, dashOffset });
    return acc;
  }, []);

  const hoveredSlice = hoveredId ? slices.find((s) => s.id === hoveredId) ?? null : null;

  return (
    <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <h2 className="text-base font-semibold text-slate-900">Phân bổ gói thành viên</h2>

      {slices.length === 0 ? (
        <div className="my-5 flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 py-14 text-xs text-slate-500">
          Chưa có dữ liệu phân bổ gói trong kỳ này.
        </div>
      ) : (
        <>
          <div className="my-5 flex flex-1 items-center justify-center">
            <div className="relative flex h-44 w-44 items-center justify-center">
              <svg
                viewBox={`0 0 ${size} ${size}`}
                className="h-full w-full -rotate-90"
                role="img"
                aria-label="Biểu đồ tròn phân bổ gói thành viên"
              >
                <circle
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth={strokeWidth}
                />
                {segments.map((seg) => {
                  const isHovered = hoveredId === seg.id;
                  return (
                    <circle
                      key={seg.id}
                      cx={center}
                      cy={center}
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={isHovered ? strokeWidth + 3 : strokeWidth}
                      strokeDasharray={`${seg.dashLength} ${circumference}`}
                      strokeDashoffset={seg.dashOffset}
                      strokeLinecap="butt"
                      opacity={hoveredId && !isHovered ? 0.45 : 1}
                      onMouseEnter={() => setHoveredId(seg.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      className="cursor-pointer transition-all duration-150"
                    />
                  );
                })}
              </svg>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-bold tracking-tight text-slate-900">
                  {new Intl.NumberFormat('vi-VN').format(
                    hoveredSlice ? hoveredSlice.membersCount : totalMembers,
                  )}
                </span>
                <span className="text-xs text-slate-500">
                  {hoveredSlice ? hoveredSlice.name : unitLabel}
                </span>
              </div>
            </div>
          </div>

          <ul className="space-y-2.5 border-t border-slate-100 pt-4">
            {slices.map((slice) => {
              const isHovered = hoveredId === slice.id;
              return (
                <li
                  key={slice.id}
                  onMouseEnter={() => setHoveredId(slice.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className={cn(
                    'flex cursor-pointer items-center justify-between rounded-lg px-2 py-1 text-sm transition',
                    isHovered ? 'bg-slate-50' : '',
                  )}
                >
                  <span className="flex items-center gap-2 text-slate-600">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span>{slice.name}</span>
                  </span>
                  <span className="flex items-center gap-3 tabular-nums">
                    <span className="font-semibold text-slate-900">
                      {new Intl.NumberFormat('vi-VN').format(slice.membersCount)}
                    </span>
                    <span className="w-9 text-right text-xs text-slate-500">{slice.percentage}%</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
