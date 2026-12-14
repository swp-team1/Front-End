import { useState } from 'react';
import { cn } from '@/shared/utils/cn';
import { Modal } from '@/shared/components/Modal';
import { BodyMap } from '@/features/training/components/BodyMap';
import { ExerciseDetail } from '@/features/training/components/ExerciseDetail';
import {
  findExercise,
  roleOf,
  workoutMuscles,
  type LibraryExercise,
} from '@/features/training/library/exerciseLibrary';
import { MUSCLES, type Muscle } from '@/features/training/library/muscles';
import { dayNameOf, parseWorkout, type WorkoutDay } from '@/features/training/workoutText';

/** Bản đồ cơ của giáo án. Bấm một nhóm cơ để xem những bài nào tác động tới nó. */
function WorkoutMap({ days }: { days: WorkoutDay[] }) {
  const [selected, setSelected] = useState<Muscle | null>(null);
  const { primary, secondary, stabilizers, unknown } = workoutMuscles(days);
  if (primary.length === 0) return null;

  const names = selected
    ? days
        .flatMap((day) => day.exercises)
        .filter(({ name }) => {
          const exercise = findExercise(name);
          return exercise && roleOf(exercise, selected) < 4;
        })
        .map(({ name }) => name)
    : [];

  return (
    <section aria-label="Nhóm cơ trong giáo án" className="rounded-lg bg-raised p-4">
      <BodyMap
        primary={primary}
        secondary={secondary}
        selected={selected}
        onSelect={setSelected}
        groups={[
          { name: 'Cơ chính', muscles: primary },
          { name: 'Cơ hỗ trợ', muscles: secondary },
          { name: 'Cơ ổn định', muscles: stabilizers },
        ]}
      />
      <p role="status" className={cn('text-sm', selected && 'mt-3')}>
        {selected &&
          (names.length > 0
            ? `${MUSCLES[selected]}: ${[...new Set(names)].join(', ')}`
            : `Giáo án chưa có bài cho ${MUSCLES[selected].toLowerCase()}.`)}
      </p>
      <p className="mt-3 text-sm text-muted">
        Suy ra từ tên bài theo danh mục tham khảo của ứng dụng.
        {unknown.length > 0 && ` Không tính bài ngoài danh mục: ${unknown.join(', ')}.`}
      </p>
    </section>
  );
}

/** Hiển thị nội dung giáo án: ghi chú chung, bảng bài tập của từng buổi và bản đồ cơ. */
export function WorkoutView({ description }: { description: string | null }) {
  const [detail, setDetail] = useState<LibraryExercise | null>(null);
  const { notes, days } = parseWorkout(description);
  if (!notes && days.length === 0) {
    return <p className="text-muted">Giáo án chưa có nội dung.</p>;
  }
  const hasMap = workoutMuscles(days).primary.length > 0;

  return (
    <div className={cn('grid items-start gap-6', hasMap && 'xl:grid-cols-[minmax(0,1fr)_340px]')}>
      <div className="min-w-0 space-y-5">
        {notes && <p className="max-w-[75ch] break-words whitespace-pre-line">{notes}</p>}
        {days.map((day, index) => (
          <section key={index} aria-label={dayNameOf(day, index)}>
            <h3 className="mb-2 flex items-baseline gap-2.5 text-lg font-bold">
              <span
                aria-hidden="true"
                className="font-display text-3xl leading-none font-black text-brand-ink tabular-nums"
              >
                {index + 1}
              </span>
              {dayNameOf(day, index)}
            </h3>
            {day.exercises.length === 0 ? (
              <p className="text-muted">Chưa có bài tập.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="table-cards w-full sm:min-w-[560px] text-left sm:table-fixed">
                  <thead>
                    <tr className="text-sm text-muted">
                      <th className="w-2/5 py-2 pr-4 font-normal">Bài tập</th>
                      <th className="py-2 pr-4 font-normal">Hiệp</th>
                      <th className="py-2 pr-4 font-normal">Lần</th>
                      <th className="py-2 pr-4 font-normal">Tạ</th>
                      <th className="py-2 font-normal">Nghỉ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {day.exercises.map((exercise, row) => {
                      const known = findExercise(exercise.name);
                      return (
                        <tr key={row} className="border-t border-line align-top">
                          <td className="py-2.5 pr-4">
                            {known ? (
                              <button
                                type="button"
                                title="Xem kỹ thuật"
                                className="text-left font-bold underline decoration-line decoration-2 underline-offset-4 hover:decoration-brand max-sm:min-h-11"
                                onClick={() => setDetail(known)}
                              >
                                {exercise.name}
                              </button>
                            ) : (
                              <b>{exercise.name}</b>
                            )}
                            {exercise.note && (
                              <span className="block text-sm text-muted">{exercise.note}</span>
                            )}
                          </td>
                          {(
                            [
                              ['Hiệp', exercise.sets],
                              ['Lần', exercise.reps],
                              ['Tạ', exercise.load],
                              ['Nghỉ', exercise.rest],
                            ] as const
                          ).map(([label, value]) => (
                            <td key={label} data-label={label} className="py-2.5 pr-4 tabular-nums">
                              {value || '–'}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}
      </div>

      {hasMap && <WorkoutMap days={days} />}

      {detail && (
        <Modal
          title={detail.name}
          description={`${detail.nameVi}. Hướng dẫn chung từ danh mục tham khảo, hãy ưu tiên ghi chú của huấn luyện viên.`}
          className="max-w-3xl"
          onClose={() => setDetail(null)}
        >
          <ExerciseDetail exercise={detail} />
        </Modal>
      )}
    </div>
  );
}
