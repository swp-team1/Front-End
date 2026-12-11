import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, BookOpen, Copy, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/shared/components/Button';
import { Modal } from '@/shared/components/Modal';
import { BodyMap, MuscleButtons } from '@/features/training/components/BodyMap';
import { ExerciseLibrary } from '@/features/training/components/ExerciseLibrary';
import { workoutMuscles, type LibraryExercise } from '@/features/training/library/exerciseLibrary';
import { EXERCISES } from '@/features/training/library/exercises';
import { MUSCLES, type Muscle } from '@/features/training/library/muscles';
import {
  dayNameOf,
  emptyExercise,
  isBlankExercise,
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
  'grid gap-2 grid-cols-4 xl:grid-cols-[28px_minmax(160px,2fr)_64px_84px_92px_92px_minmax(120px,1.4fr)_108px]';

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
  onOpenLibrary: () => void;
}

function DayEditor({
  day,
  index,
  dayCount,
  onChange,
  onMove,
  onDuplicate,
  onRemove,
  onOpenLibrary,
}: DayEditorProps) {
  const setExercises = (exercises: WorkoutExercise[]) => onChange({ ...day, exercises });
  const setCell = (row: number, key: keyof WorkoutExercise, value: string) =>
    setExercises(day.exercises.map((item, i) => (i === row ? { ...item, [key]: value } : item)));
  const dayLabel = dayNameOf(day, index);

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
          <div aria-hidden="true" className={`${ROW_GRID} mb-1 text-sm text-muted max-xl:hidden`}>
            <span />
            <span>Bài tập</span>
            {COLUMNS.map((column) => (
              <span key={column.key}>{column.label}</span>
            ))}
            <span>Ghi chú</span>
          </div>
        )}
        <ol className="grid gap-4 xl:gap-2">
          {day.exercises.map((exercise, row) => {
            const label = exercise.name || `bài ${row + 1}`;
            return (
              // Danh sách chỉ đổi qua các nút bên dưới nên dùng vị trí làm key được.
              <li
                key={row}
                className={`${ROW_GRID} items-center border-line max-xl:border-t max-xl:pt-4 max-xl:first:border-0 max-xl:first:pt-0`}
              >
                <span
                  aria-hidden="true"
                  className="text-center font-semibold text-muted tabular-nums max-xl:hidden"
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
                  className="field min-w-0 font-semibold max-xl:col-span-4"
                />
                {COLUMNS.map((column) => (
                  <label key={column.key} className="min-w-0">
                    <span className="text-xs text-muted xl:sr-only">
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
                  className="field min-w-0 max-xl:col-span-4"
                />
                <div className="flex max-xl:col-span-4 max-xl:justify-end">
                  <button
                    type="button"
                    className="icon-btn xl:w-9 disabled:opacity-40"
                    aria-label={`Đưa ${label} lên`}
                    disabled={row === 0}
                    onClick={() => setExercises(move(day.exercises, row, row - 1))}
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn xl:w-9 disabled:opacity-40"
                    aria-label={`Đưa ${label} xuống`}
                    disabled={row === day.exercises.length - 1}
                    onClick={() => setExercises(move(day.exercises, row, row + 1))}
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn xl:w-9"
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
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Chọn bài từ thư viện cho ${dayLabel}`}
            onClick={onOpenLibrary}
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            Chọn từ thư viện
          </Button>
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Thêm bài tập vào ${dayLabel}`}
            onClick={() => setExercises([...day.exercises, emptyExercise()])}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tự nhập bài tập
          </Button>
        </div>
      </div>
    </li>
  );
}

/** Thêm bài từ danh mục vào một buổi. dayIndex bằng số buổi hiện có nghĩa là mở buổi mới. */
function addToDay(days: WorkoutDay[], dayIndex: number, exercise: LibraryExercise): WorkoutDay[] {
  const { name, sets, reps, rest } = exercise;
  const added = { ...emptyExercise(name), sets, reps, rest };
  if (dayIndex >= days.length) return [...days, { name: '', exercises: [added] }];
  return days.map((day, index) =>
    index === dayIndex
      ? { ...day, exercises: [...day.exercises.filter((item) => !isBlankExercise(item)), added] }
      : day,
  );
}

interface LibraryDialogProps extends WorkoutBuilderProps {
  initialDay: number;
  initialMuscle: Muscle | null;
  onClose: () => void;
}

function LibraryDialog({ days, onChange, initialDay, initialMuscle, onClose }: LibraryDialogProps) {
  const [dayIndex, setDayIndex] = useState(initialDay);
  const [message, setMessage] = useState('');
  const day = days.at(dayIndex);
  const dayName = day ? dayNameOf(day, dayIndex) : `Buổi ${dayIndex + 1}`;

  return (
    <Modal
      title="Thư viện bài tập"
      description="Bài được thêm kèm số hiệp, số lần và thời gian nghỉ chỉ để gợi ý. Huấn luyện viên sửa lại theo từng học viên ngay trong giáo án."
      className="max-w-6xl"
      onClose={onClose}
    >
      {/* Bám trên đầu khi cuộn danh sách để luôn thấy đang thêm vào buổi nào. */}
      <div className="sticky -top-5 z-10 mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded border border-line bg-raised p-3 sm:-top-6">
        <label className="flex min-w-0 flex-1 items-center gap-3 sm:max-w-xs">
          <span className="shrink-0 text-sm text-muted">Thêm vào</span>
          <select
            value={dayIndex}
            onChange={(event) => setDayIndex(Number(event.target.value))}
            className="field w-full min-w-0"
          >
            {days.map((item, index) => (
              <option key={index} value={index}>
                {dayNameOf(item, index)}
              </option>
            ))}
            <option value={days.length}>Buổi mới</option>
          </select>
        </label>
        <p
          role="status"
          className="min-w-0 font-semibold max-sm:order-last max-sm:w-full sm:flex-1"
        >
          {message}
        </p>
        <Button onClick={onClose}>Xong</Button>
      </div>
      <ExerciseLibrary
        initialMuscle={initialMuscle}
        added={day?.exercises.map((item) => item.name)}
        onAdd={(exercise) => {
          onChange(addToDay(days, dayIndex, exercise));
          setMessage(`Đã thêm ${exercise.name} vào ${dayName}`);
        }}
      />
    </Modal>
  );
}

interface WorkoutBuilderProps {
  days: WorkoutDay[];
  onChange: (days: WorkoutDay[]) => void;
}

export function WorkoutBuilder({ days, onChange }: WorkoutBuilderProps) {
  const totals = workoutTotals(days);
  const [library, setLibrary] = useState<{ day: number; muscle: Muscle | null } | null>(null);
  const { primary, secondary, stabilizers, unknown } = workoutMuscles(days);
  const missing = (Object.keys(MUSCLES) as Muscle[]).filter(
    (muscle) => ![...primary, ...secondary, ...stabilizers].includes(muscle),
  );
  const mapRef = useRef<HTMLElement>(null);
  const findByMuscle = (muscle: Muscle | null) => {
    // Đóng hộp thoại thì focus về đây: nút tên cơ vừa bấm có thể đã chuyển sang nhóm khác.
    mapRef.current?.focus({ preventScroll: true });
    setLibrary({ day: Math.max(days.length - 1, 0), muscle });
  };

  return (
    <section aria-label="Các buổi tập trong giáo án">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="text-lg font-bold">Các buổi tập</h3>
        <p role="status" className="text-muted tabular-nums">
          {totals.days} buổi, {totals.exercises} bài, {totals.sets} hiệp
        </p>
      </div>
      <section
        ref={mapRef}
        tabIndex={-1}
        aria-label="Nhóm cơ trong giáo án"
        className="mb-4 grid items-center gap-x-8 gap-y-5 rounded-lg border border-line bg-surface p-5 md:grid-cols-[320px_minmax(0,1fr)]"
      >
        <BodyMap primary={primary} secondary={secondary} onSelect={findByMuscle} />
        <div className="min-w-0">
          <h4 className="text-lg font-bold">Nhóm cơ trong giáo án</h4>
          <p className="mt-1 max-w-[60ch] text-muted">
            Bấm một nhóm cơ trên hình hoặc trong danh sách để tìm bài và thêm vào giáo án.
          </p>
          <MuscleButtons
            groups={[
              { name: 'Cơ chính', muscles: primary },
              { name: 'Cơ hỗ trợ', muscles: secondary },
              { name: 'Cơ ổn định', muscles: stabilizers },
              { name: 'Chưa có bài', muscles: missing },
            ]}
            onSelect={findByMuscle}
          />
          {unknown.length > 0 && (
            <p className="mt-4 text-sm text-muted">
              Không có trong thư viện nên không hiện trên hình: {unknown.join(', ')}. Các bài này
              vẫn được lưu bình thường.
            </p>
          )}
        </div>
      </section>
      <datalist id="exercise-suggestions">
        {EXERCISES.map(({ name }) => (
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
            onOpenLibrary={() => setLibrary({ day: index, muscle: null })}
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
      {library && (
        <LibraryDialog
          days={days}
          onChange={onChange}
          initialDay={library.day}
          initialMuscle={library.muscle}
          onClose={() => setLibrary(null)}
        />
      )}
    </section>
  );
}
