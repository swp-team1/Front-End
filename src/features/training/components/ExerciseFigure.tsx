import type { ReactNode } from 'react';
import type { Equipment } from '@/features/training/library/exerciseLibrary';
import { POSES, type Point, type PoseFrame, type PoseId } from '@/features/training/library/poses';

const line = (points: readonly Point[]) => points.map((point) => point.join(',')).join(' ');

/** Hình dạng tạ theo dụng cụ của bài. Xà, máy, cáp đã vẽ sẵn trong gear và cable. */
function Load({ equipment, at: [x, y] }: { equipment: Equipment; at: Point }) {
  if (equipment === 'barbell') {
    return (
      <>
        <circle cx={x} cy={y} r="9" className="fill-brand" />
        <circle cx={x} cy={y} r="5.6" className="fill-none stroke-on-brand" strokeWidth="1" />
        <circle cx={x} cy={y} r="1.8" className="fill-on-brand" />
      </>
    );
  }
  if (equipment === 'dumbbell') {
    return (
      <path
        d={`M${x - 6} ${y}H${x + 6}M${x - 5.5} ${y - 3.5}V${y + 3.5}M${x + 5.5} ${y - 3.5}V${y + 3.5}`}
        className="fill-none stroke-brand"
        strokeWidth="3.4"
      />
    );
  }
  if (equipment === 'kettlebell') {
    return (
      <>
        <circle cx={x} cy={y + 1} r="3.4" className="fill-none stroke-brand" strokeWidth="1.8" />
        <circle cx={x} cy={y + 7} r="5.4" className="fill-brand" />
      </>
    );
  }
  return null;
}

function Figure({ frame, equipment }: { frame: PoseFrame; equipment: Equipment }) {
  const limb = (points: readonly Point[] | undefined, width: number, far = false): ReactNode =>
    points && (
      <polyline
        points={line(points)}
        strokeWidth={width}
        className={far ? 'stroke-(--body-neutral)' : 'stroke-(--body-figure)'}
      />
    );
  // Tạ đòn nằm sau người để không che tay và vai.
  const loads = frame.loads?.map((at) => <Load key={at.join()} equipment={equipment} at={at} />);
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 93.5H98" className="stroke-line" strokeWidth="1.5" />
      {frame.gear && <path d={frame.gear} className="stroke-muted" strokeWidth="2" />}
      {frame.cable && (
        <polyline points={line(frame.cable)} className="stroke-brand" strokeWidth="1.4" />
      )}
      {limb(frame.leg2, frame.frontal ? 7 : 6.5, !frame.frontal)}
      {limb(frame.arm2, 5.2, !frame.frontal)}
      {equipment === 'barbell' && loads}
      {limb(frame.leg, 7)}
      {limb(frame.torso, 10.5)}
      <circle cx={frame.head[0]} cy={frame.head[1]} r="5.6" className="fill-(--body-figure)" />
      {/* Viền nền tách cánh tay khỏi thân. */}
      <polyline points={line(frame.arm)} className="stroke-surface" strokeWidth="7.4" />
      {limb(frame.arm, 5.2)}
      {equipment !== 'barbell' && loads}
    </g>
  );
}

interface PoseFigureProps {
  pose: PoseId;
  equipment: Equipment;
  /** Không có nhãn thì coi là hình trang trí (tên bài đã ghi bên cạnh). */
  label?: string;
  /** Mặc định là tư thế cuối vì dễ nhận ra động tác nhất. */
  index?: number;
  className?: string;
}

export function PoseFigure({ pose, equipment, label, index, className }: PoseFigureProps) {
  const frames: PoseFrame[] = POSES[pose];
  return (
    <svg
      viewBox="0 -18 100 114"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={className}
    >
      <Figure frame={frames[index ?? frames.length - 1]} equipment={equipment} />
    </svg>
  );
}

interface ExerciseFigureProps {
  pose: PoseId;
  equipment: Equipment;
  name: string;
}

/** Hai tư thế đầu và cuối của động tác (bài giữ tĩnh chỉ có một). */
export function ExerciseFigure({ pose, equipment, name }: ExerciseFigureProps) {
  const frames: PoseFrame[] = POSES[pose];
  return (
    <figure className="flex flex-col justify-center rounded border border-line bg-surface p-3">
      <div className="flex justify-center gap-4">
        {frames.map((_, index) => (
          <PoseFigure
            key={index}
            pose={pose}
            equipment={equipment}
            index={index}
            label={`${name}, tư thế ${index + 1}`}
            className="max-h-56 min-w-0 flex-1"
          />
        ))}
      </div>
      <figcaption className="mt-2 text-center text-xs text-muted">
        {frames.length > 1
          ? 'Tư thế bắt đầu và tư thế cuối của một lần tập'
          : 'Giữ nguyên tư thế này'}
      </figcaption>
    </figure>
  );
}
