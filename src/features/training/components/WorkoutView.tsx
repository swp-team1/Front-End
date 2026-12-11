import { parseWorkout } from '@/features/training/workoutText';

/** Hiển thị nội dung giáo án: ghi chú chung và bảng bài tập của từng buổi. */
export function WorkoutView({ description }: { description: string | null }) {
  const { notes, days } = parseWorkout(description);
  if (!notes && days.length === 0) {
    return <p className="text-muted">Giáo án chưa có nội dung.</p>;
  }
  return (
    <div className="space-y-5">
      {notes && <p className="max-w-[75ch] break-words whitespace-pre-line">{notes}</p>}
      {days.map((day, index) => (
        <section key={index} aria-label={day.name}>
          <h3 className="mb-2 flex items-baseline gap-2.5 text-lg font-bold">
            <span
              aria-hidden="true"
              className="font-display text-3xl leading-none font-black text-brand-ink tabular-nums"
            >
              {index + 1}
            </span>
            {day.name}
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
                  {day.exercises.map((exercise, row) => (
                    <tr key={row} className="border-t border-line align-top">
                      <td className="py-2.5 pr-4">
                        <b>{exercise.name}</b>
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
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
