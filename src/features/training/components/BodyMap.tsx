import { useId, useState } from 'react';
import { cn } from '@/shared/utils/cn';
import {
  BODY_VIEWBOX,
  FIBER_PATHS,
  MUSCLE_PATHS,
  NEUTRAL_PATHS,
  OUTLINE,
  type BodyView,
} from '@/features/training/library/bodyMapPaths';
import { MUSCLES, type Muscle } from '@/features/training/library/muscles';

/** Vẽ nửa phải rồi lật đối xứng qua trục giữa để có nửa trái. */
function Mirrored({ d }: { d: string }) {
  return (
    <>
      <path d={d} />
      <path d={d} transform="scale(-1 1)" />
    </>
  );
}

const namesOf = (muscles: Muscle[]) => muscles.map((muscle) => MUSCLES[muscle]).join(', ');

interface MuscleGroup {
  name: string;
  muscles: Muscle[];
}

interface MuscleButtonsProps {
  groups: MuscleGroup[];
  selected?: Muscle | null;
  onSelect: (muscle: Muscle) => void;
  /** Rê chuột hoặc focus vào nút thì viền nhóm cơ tương ứng trên hình. */
  onPoint?: (muscle: Muscle | null) => void;
}

/** Danh sách tên cơ dạng nút: bản thay thế của hình vẽ cho bàn phím và trình đọc màn hình. */
export function MuscleButtons({ groups, selected, onSelect, onPoint }: MuscleButtonsProps) {
  return (
    <div className="mt-4 grid gap-3">
      {groups
        .filter((group) => group.muscles.length > 0)
        .map((group) => (
          <div key={group.name} role="group" aria-label={group.name}>
            <p aria-hidden="true" className="mb-1.5 text-sm text-muted">
              {group.name}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {group.muscles.map((muscle) => (
                <button
                  key={muscle}
                  type="button"
                  aria-pressed={selected === undefined ? undefined : muscle === selected}
                  onClick={() => onSelect(muscle)}
                  onPointerEnter={() => onPoint?.(muscle)}
                  onPointerLeave={() => onPoint?.(null)}
                  onFocus={() => onPoint?.(muscle)}
                  onBlur={() => onPoint?.(null)}
                  className={cn(
                    'min-h-9 rounded border px-2.5 text-sm font-semibold transition-colors max-sm:min-h-11',
                    muscle === selected
                      ? 'border-content bg-content text-surface'
                      : 'border-line bg-surface hover:border-content',
                  )}
                >
                  {MUSCLES[muscle]}
                </button>
              ))}
            </div>
          </div>
        ))}
    </div>
  );
}

interface BodyMapProps {
  /** Cơ chính: tô cam đặc. */
  primary?: Muscle[];
  /** Cơ hỗ trợ: cam sọc chéo. Cơ ổn định không tô, chỉ ghi chữ. */
  secondary?: Muscle[];
  selected?: Muscle | null;
  /** Có thì bấm được vào từng nhóm cơ. Bấm lại nhóm đang chọn thì bỏ chọn (null). */
  onSelect?: (muscle: Muscle | null) => void;
  /** Nút tên cơ bên dưới hình, dùng được bằng bàn phím và trình đọc màn hình. */
  groups?: MuscleGroup[];
  /** Giới hạn chiều cao hình khi cần bản nhỏ. */
  figureClassName?: string;
}

export function BodyMap({
  primary = [],
  secondary = [],
  selected = null,
  onSelect,
  groups = [],
  figureClassName = 'max-h-[440px]',
}: BodyMapProps) {
  const uid = useId();
  const [hovered, setHovered] = useState<Muscle | null>(null);
  const levelOf = (muscle: Muscle) =>
    primary.includes(muscle) ? 'primary' : secondary.includes(muscle) ? 'secondary' : 'idle';
  const toggle = (muscle: Muscle) => onSelect?.(muscle === selected ? null : muscle);
  const pointed = hovered ?? selected;

  const figure = (view: BodyView, title: string) => {
    const shown = (muscles: Muscle[]) => muscles.filter((muscle) => MUSCLE_PATHS[view][muscle]);
    const summary = [
      shown(primary).length > 0 && `Cơ chính: ${namesOf(shown(primary))}`,
      shown(secondary).length > 0 && `Cơ hỗ trợ: ${namesOf(shown(secondary))}`,
    ].filter(Boolean);
    return (
      <figure className="min-w-0 flex-1">
        <svg
          viewBox={BODY_VIEWBOX}
          role="img"
          aria-label={[`Cơ thể ${title.toLowerCase()}`, ...summary].join('. ')}
          className={cn('mx-auto block w-full', figureClassName)}
        >
          <defs>
            {/* Ánh sáng từ trên xuống để các khối cơ có độ nổi. */}
            <linearGradient id={`${uid}${view}light`} x1="0" y1="0" x2="0.35" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
              <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity="0.26" />
            </linearGradient>
            <pattern
              id={`${uid}${view}stripes`}
              width="3.6"
              height="3.6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="3.6" height="3.6" className="fill-(--body-muscle)" />
              <rect width="1.9" height="3.6" className="fill-brand" />
            </pattern>
          </defs>
          <g className="fill-(--body-base)">
            <Mirrored d={OUTLINE} />
          </g>
          <g className="fill-(--body-neutral)">
            {NEUTRAL_PATHS[view].map((d) => (
              <Mirrored key={d} d={d} />
            ))}
          </g>
          {(Object.entries(MUSCLE_PATHS[view]) as [Muscle, string[]][]).map(([muscle, paths]) => {
            const level = levelOf(muscle);
            return (
              <g
                key={muscle}
                data-muscle={muscle}
                data-level={level}
                fill={level === 'secondary' ? `url(#${uid}${view}stripes)` : undefined}
                className={cn(
                  'stroke-transparent transition-[fill,stroke] duration-150',
                  level === 'primary' && 'fill-brand',
                  level === 'idle' && 'fill-(--body-muscle)',
                  muscle === pointed && 'stroke-content',
                  muscle === pointed && level === 'idle' && 'fill-(--body-hover)',
                  onSelect && 'cursor-pointer',
                )}
                strokeWidth="1.6"
                strokeLinejoin="round"
                onPointerEnter={onSelect && (() => setHovered(muscle))}
                onPointerLeave={onSelect && (() => setHovered(null))}
                onClick={onSelect && (() => toggle(muscle))}
              >
                {paths.map((d) => (
                  <Mirrored key={d} d={d} />
                ))}
              </g>
            );
          })}
          <g className="pointer-events-none">
            <g fill={`url(#${uid}${view}light)`}>
              {[...NEUTRAL_PATHS[view], ...Object.values(MUSCLE_PATHS[view]).flat()].map((d) => (
                <Mirrored key={d} d={d} />
              ))}
            </g>
            <g className="fill-none stroke-(--body-fiber)" strokeWidth="0.5" strokeLinecap="round">
              {FIBER_PATHS[view].map((d) => (
                <Mirrored key={d} d={d} />
              ))}
            </g>
          </g>
        </svg>
        <figcaption className="mt-1 text-center text-xs text-muted">{title}</figcaption>
      </figure>
    );
  };

  return (
    <div>
      {onSelect && (
        <p aria-hidden="true" className="mb-2 min-h-7 text-center">
          {pointed ? (
            <b className="text-lg leading-7">{MUSCLES[pointed]}</b>
          ) : (
            <span className="text-sm leading-7 text-muted">Chọn một nhóm cơ trên hình</span>
          )}
        </p>
      )}
      <div className="flex gap-2">
        {figure('front', 'Mặt trước')}
        {figure('back', 'Mặt sau')}
      </div>
      {secondary.length > 0 && (
        <p className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-muted">
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="h-3.5 w-3.5 rounded-sm bg-brand" />
            Cơ chính
          </span>
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="body-map-stripes h-3.5 w-3.5 rounded-sm" />
            Cơ hỗ trợ
          </span>
        </p>
      )}
      {onSelect && groups.length > 0 && (
        <MuscleButtons groups={groups} selected={selected} onSelect={toggle} onPoint={setHovered} />
      )}
    </div>
  );
}
