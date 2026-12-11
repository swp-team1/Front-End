import { useId, useState, type ReactNode } from 'react';
import { ChevronDown, Plus, Search } from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import { Button } from '@/shared/components/Button';
import { EmptyState } from '@/shared/components/StateBlock';
import { BodyMap } from '@/features/training/components/BodyMap';
import { ExerciseDetail } from '@/features/training/components/ExerciseDetail';
import { PoseFigure } from '@/features/training/components/ExerciseFigure';
import {
  EQUIPMENT,
  filterExercises,
  LEVEL_CRITERIA,
  LEVELS,
  type LibraryExercise,
  type LibraryFilter,
} from '@/features/training/library/exerciseLibrary';
import { MUSCLE_REGIONS, MUSCLES, type Muscle } from '@/features/training/library/muscles';

const NO_FILTER: LibraryFilter = { keyword: '', muscle: null, equipment: '', level: '' };

interface ExerciseLibraryProps {
  initialMuscle?: Muscle | null;
  /** Có thì mỗi bài có nút Thêm (dùng trong Workout Builder). */
  onAdd?: (exercise: LibraryExercise) => void;
  /** Tên bài đã có trong buổi đang chọn. */
  added?: string[];
}

/** Danh mục bài tập tĩnh: lọc bằng bản đồ cơ, từ khóa, dụng cụ và độ khó. Không gọi API. */
export function ExerciseLibrary({ initialMuscle = null, onAdd, added = [] }: ExerciseLibraryProps) {
  const uid = useId();
  const [filter, setFilter] = useState<LibraryFilter>({ ...NO_FILTER, muscle: initialMuscle });
  const [openName, setOpenName] = useState<string | null>(null);
  const change = (part: Partial<LibraryFilter>) =>
    setFilter((current) => ({ ...current, ...part }));
  const results = filterExercises(filter);
  const filtered =
    filter.keyword.trim() !== '' || filter.muscle !== null || !!filter.equipment || !!filter.level;

  const select = (
    label: string,
    value: string,
    onChange: (value: string) => void,
    options: ReactNode,
  ) => (
    <label className="min-w-0 text-sm">
      <span className="mb-1 block text-muted">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="field w-full text-base"
      >
        <option value="">Tất cả</option>
        {options}
      </select>
    </label>
  );
  const optionsOf = (labels: Record<string, string>) =>
    Object.entries(labels).map(([value, label]) => (
      <option key={value} value={value}>
        {label}
      </option>
    ));

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="lg:sticky lg:top-20">
        <BodyMap
          primary={filter.muscle ? [filter.muscle] : []}
          selected={filter.muscle}
          onSelect={(muscle) => change({ muscle })}
        />
      </div>

      <div className="min-w-0">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Tìm bài tập"
            value={filter.keyword}
            placeholder="Tên tiếng Anh hoặc tiếng Việt"
            onChange={(event) => change({ keyword: event.target.value })}
            // Ô này có thể nằm trong form giáo án: Enter không được gửi form.
            onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
            className="field w-full pl-10"
          />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="grid max-sm:col-span-2">
            {select(
              'Nhóm cơ',
              filter.muscle ?? '',
              (value) => change({ muscle: (value || null) as Muscle | null }),
              MUSCLE_REGIONS.map((region) => (
                <optgroup key={region.name} label={region.name}>
                  {region.muscles.map((muscle) => (
                    <option key={muscle} value={muscle}>
                      {MUSCLES[muscle]}
                    </option>
                  ))}
                </optgroup>
              )),
            )}
          </div>
          {select(
            'Dụng cụ',
            filter.equipment,
            (value) => change({ equipment: value as LibraryFilter['equipment'] }),
            optionsOf(EQUIPMENT),
          )}
          {select(
            'Độ khó',
            filter.level,
            (value) => change({ level: value as LibraryFilter['level'] }),
            optionsOf(LEVELS),
          )}
        </div>
        <div className="mt-3 flex min-h-11 flex-wrap items-center justify-between gap-x-4 text-sm text-muted">
          <p role="status">{results.length} bài tập</p>
          {filtered && (
            <button type="button" className="text-link" onClick={() => setFilter(NO_FILTER)}>
              Bỏ lọc
            </button>
          )}
        </div>

        {results.length === 0 ? (
          <EmptyState icon={Search} title="Không có bài nào khớp">
            Thử bỏ bớt điều kiện lọc hoặc tìm bằng tên khác.
          </EmptyState>
        ) : (
          <ul className="border-t border-line">
            {results.map((exercise) => {
              const open = openName === exercise.name;
              const detailId = `${uid}-${exercise.pose}-${exercise.name.replace(/\W/g, '')}`;
              return (
                <li key={exercise.name} className="border-b border-line">
                  <div className="flex items-center gap-3 py-2.5">
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={open ? detailId : undefined}
                      onClick={() => setOpenName(open ? null : exercise.name)}
                      className="group flex min-w-0 flex-1 items-center gap-3 rounded text-left"
                    >
                      <PoseFigure
                        pose={exercise.pose}
                        equipment={exercise.equipment}
                        className="h-16 w-16 shrink-0 rounded border border-line bg-surface p-1"
                      />
                      <span className="min-w-0 flex-1">
                        <b className="block leading-snug underline-offset-4 group-hover:underline">
                          {exercise.name}
                        </b>
                        <span className="block text-sm leading-snug">{exercise.nameVi}</span>
                        <span className="block text-sm leading-snug text-muted">
                          {EQUIPMENT[exercise.equipment]}, {LEVELS[exercise.level].toLowerCase()}
                          {added.includes(exercise.name) && (
                            <b className="text-brand-ink"> · Đã có trong buổi</b>
                          )}
                        </span>
                      </span>
                      <ChevronDown
                        className={cn(
                          'h-5 w-5 shrink-0 text-muted transition-transform max-sm:hidden',
                          open && 'rotate-180',
                        )}
                        aria-hidden="true"
                      />
                    </button>
                    {onAdd && (
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-label={`Thêm ${exercise.name} vào giáo án`}
                        onClick={() => onAdd(exercise)}
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span className="max-sm:sr-only">Thêm</span>
                      </Button>
                    )}
                  </div>
                  {open && (
                    <div id={detailId} className="pt-1 pb-5">
                      <ExerciseDetail exercise={exercise} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-4 space-y-2 text-sm text-muted">
          <p>
            Danh mục tham khảo có sẵn trong ứng dụng, không phải dữ liệu do trung tâm nhập, chưa
            được huấn luyện viên của trung tâm duyệt. Nếu bị đau khi tập, hãy dừng lại và báo huấn
            luyện viên.
          </p>
          <p>
            Độ khó là quy ước của ứng dụng:{' '}
            {(Object.keys(LEVELS) as (keyof typeof LEVELS)[])
              .map((level) => `${LEVELS[level].toLowerCase()} khi ${LEVEL_CRITERIA[level]}`)
              .join('; ')}
            .
          </p>
        </div>
      </div>
    </div>
  );
}
