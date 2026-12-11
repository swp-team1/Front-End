import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/shared/components/Button';
import {
  emptyExercise,
  EXERCISE_SUGGESTIONS,
  workoutTotals,
  type WorkoutDay,
  type WorkoutExercise,
} from '@/features/training/workoutText';

const COLUMNS: { key: keyof WorkoutExercise; label: string; placeholder: string }[] = [
  { key: 'sets', label: 'Hiệp', placeholder: '4' },
  { key: 'reps', label: 'Lần', placeholder: '8–10' },
  { key: 'load', label: 'Tạ', placeholder: '40 kg' },
  { key: 'rest', label: 'Nghỉ', placeholder: '90 giây' },
];
const ROW_GRID =
  'grid gap-2 grid-cols-4 lg:grid-cols-[28px_minmax(160px,2fr)_64px_84px_92px_92px_minmax(120px,1.4fr)_108px]';

function move<T>(items: T[], from: number, to: number): T[] {
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

interface DayEditorProps {
  day: WorkoutDay;
  index: number;
  dayCount: number;
  onChange: (day: WorkoutDay) => void;
  onMove: (to: number) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

function DayEditor({
  day,
  index,
  dayCount,
  onChange,
  onMove,
  onDuplicate,
  onRemove,
}: DayEditorProps) {
  const setExercises = (exercises: WorkoutExercise[]) => onChange({ ...day, exercises });
  const setCell = (row: number, key: keyof WorkoutExercise, value: string) =>
    setExercises(day.exercises.map((item, i) => (i === row ? { ...item, [key]: value } : item)));
  const dayLabel = day.name || `Buổi ${index + 1}`;

  return (
    <li className="rounded-lg border border-line bg-raised">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <span
          aria-hidden="true"
          className="w-6 text-center font-display text-4xl leading-none font-black text-brand-ink tabular-nums"
        >
          {index + 1}
        </span>
        <input
          aria-label={`Tên buổi ${index + 1}`}
          value={day.name}
          maxLength={80}
          placeholder="Ví dụ: Thân trên"
          onChange={(event) => onChange({ ...day, name: event.target.value })}
          className="field min-w-0 flex-1 basis-40 font-bold"
        />
        <div className="flex">
          <button
            type="button"
            className="icon-btn disabled:opacity-40"
            aria-label={`Đưa ${dayLabel} lên trước`}
            disabled={index === 0}
            onClick={() => onMove(index - 1)}
          >
            <ArrowUp className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn disabled:opacity-40"
            aria-label={`Đưa ${dayLabel} xuống sau`}
            disabled={index === dayCount - 1}
            onClick={() => onMove(index + 1)}
          >
            <ArrowDown className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={`Nhân đôi ${dayLabel}`}
            onClick={onDuplicate}
          >
            <Copy className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={`Xóa ${dayLabel}`}
            onClick={onRemove}
          >
            <Trash2 className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="p-3">
        {day.exercises.length > 0 && (
          <div aria-hidden="true" className={`${ROW_GRID} mb-1 text-sm text-muted max-lg:hidden`}>
            <span />
            <span>Bài tập</span>
            {COLUMNS.map((column) => (
              <span key={column.key}>{column.label}</span>
            ))}
            <span>Ghi chú</span>
          </div>
        )}
        <ol className="grid gap-4 lg:gap-2">
          {day.exercises.map((exercise, row) => {
            const label = exercise.name || `bài ${row + 1}`;
            return (
              // Danh sách chỉ đổi qua các nút bên dưới nên dùng vị trí làm key được.
              <li
                key={row}
                className={`${ROW_GRID} items-center border-line max-lg:border-t max-lg:pt-4 max-lg:first:border-0 max-lg:first:pt-0`}
              >
                <span
                  aria-hidden="true"
                  className="text-center font-semibold text-muted tabular-nums max-lg:hidden"
                >
                  {row + 1}
                </span>
                <input
                  aria-label={`Tên bài tập ${row + 1} của ${dayLabel}`}
                  list="exercise-suggestions"
                  value={exercise.name}
                  maxLength={120}
                  placeholder="Tên bài tập"
                  onChange={(event) => setCell(row, 'name', event.target.value)}
                  className="field min-w-0 font-semibold max-lg:col-span-4"
                />
                {COLUMNS.map((column) => (
                  <label key={column.key} className="min-w-0">
                    <span className="text-xs text-muted lg:sr-only">
                      {column.label}
                      <span className="sr-only"> của {label}</span>
                    </span>
                    <input
                      value={exercise[column.key]}
                      maxLength={30}
                      placeholder={column.placeholder}
                      onChange={(event) => setCell(row, column.key, event.target.value)}
                      className="field w-full px-2"
                    />
                  </label>
                ))}
                <input
                  aria-label={`Ghi chú của ${label}`}
                  value={exercise.note}
                  maxLength={200}
                  placeholder="Ghi chú kỹ thuật"
                  onChange={(event) => setCell(row, 'note', event.target.value)}
                  className="field min-w-0 max-lg:col-span-4"
                />
                <div className="flex max-lg:col-span-4 max-lg:justify-end">
                  <button
                    type="button"
                    className="icon-btn lg:w-9 disabled:opacity-40"
                    aria-label={`Đưa ${label} lên`}
                    disabled={row === 0}
                    onClick={() => setExercises(move(day.exercises, row, row - 1))}
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn lg:w-9 disabled:opacity-40"
                    aria-label={`Đưa ${label} xuống`}
                    disabled={row === day.exercises.length - 1}
                    onClick={() => setExercises(move(day.exercises, row, row + 1))}
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn lg:w-9"
                    aria-label={`Xóa ${label}`}
                    onClick={() => setExercises(day.exercises.filter((_, i) => i !== row))}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          aria-label={`Thêm bài tập vào ${dayLabel}`}
          onClick={() => setExercises([...day.exercises, emptyExercise()])}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Thêm bài tập
        </Button>
      </div>
    </li>
  );
}

interface WorkoutBuilderProps {
  days: WorkoutDay[];
  onChange: (days: WorkoutDay[]) => void;
}

export function WorkoutBuilder({ days, onChange }: WorkoutBuilderProps) {
  const totals = workoutTotals(days);
  return (
    <section aria-label="Các buổi tập trong giáo án">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="text-lg font-bold">Các buổi tập</h3>
        <p role="status" className="text-muted tabular-nums">
          {totals.days} buổi, {totals.exercises} bài, {totals.sets} hiệp
        </p>
      </div>
      <datalist id="exercise-suggestions">
        {EXERCISE_SUGGESTIONS.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <ol className="grid gap-4">
        {days.map((day, index) => (
          <DayEditor
            key={index}
            day={day}
            index={index}
            dayCount={days.length}
            onChange={(next) => onChange(days.map((item, i) => (i === index ? next : item)))}
            onMove={(to) => onChange(move(days, index, to))}
            onDuplicate={() =>
              onChange([
                ...days.slice(0, index + 1),
                { ...day, name: day.name && `${day.name} (bản sao)` },
                ...days.slice(index + 1),
              ])
            }
            onRemove={() => onChange(days.filter((_, i) => i !== index))}
          />
        ))}
      </ol>
      <Button
        variant="secondary"
        className="mt-4"
        onClick={() => onChange([...days, { name: '', exercises: [emptyExercise()] }])}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Thêm buổi tập
      </Button>
    </section>
  );
}
