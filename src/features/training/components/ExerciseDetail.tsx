import { BodyMap } from '@/features/training/components/BodyMap';
import { ExerciseFigure } from '@/features/training/components/ExerciseFigure';
import {
  EQUIPMENT,
  LEVELS,
  type LibraryExercise,
} from '@/features/training/library/exerciseLibrary';
import { MUSCLES, type Muscle } from '@/features/training/library/muscles';
import { SOURCES, SUGGESTION_SOURCES } from '@/features/training/library/sources';

const namesOf = (muscles: Muscle[]) => muscles.map((muscle) => MUSCLES[muscle]).join(', ');

/** Mức điền sẵn khi thêm bài, ví dụ "3 hiệp × 12 lần mỗi bên, nghỉ 60 giây". */
const suggestionOf = ({ sets, reps, rest }: LibraryExercise) =>
  `${sets} hiệp × ${reps.replace(/^(\d+)( mỗi|$)/, '$1 lần$2')}${rest ? `, nghỉ ${rest}` : ''}`;

/** Mỗi nguồn một dòng để link đủ lớn để bấm trên điện thoại. */
function SourceList({ sources }: { sources: { label: string; url: string }[] }) {
  return (
    <ul>
      {sources.map((source) => (
        <li key={source.url}>
          <a href={source.url} target="_blank" rel="noreferrer" className="text-link">
            {source.label}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Nội dung kỹ thuật của một bài trong danh mục tĩnh. */
export function ExerciseDetail({ exercise }: { exercise: LibraryExercise }) {
  const facts = [
    ['Cơ chính', namesOf(exercise.primary)],
    ['Cơ hỗ trợ', namesOf(exercise.secondary) || 'Không có'],
    ['Cơ ổn định', namesOf(exercise.stabilizers) || 'Không đáng kể'],
    ['Dụng cụ', EQUIPMENT[exercise.equipment]],
    ['Độ khó', LEVELS[exercise.level]],
    ['Gợi ý ban đầu', suggestionOf(exercise)],
  ];
  const sources = [
    ...(exercise.aceUrl ? [{ label: 'ACE, hướng dẫn bài tập', url: exercise.aceUrl }] : []),
    ...exercise.sources.map((id) => SOURCES[id]),
  ];
  return (
    <div className="grid gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <ExerciseFigure pose={exercise.pose} equipment={exercise.equipment} name={exercise.name} />
        <BodyMap
          primary={exercise.primary}
          secondary={exercise.secondary}
          figureClassName="max-h-56"
        />
      </div>
      <div>
        <dl className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label} className="flex gap-2">
              <dt className="w-28 shrink-0 text-muted">{label}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        {exercise.muscleNote && (
          <p className="mt-2 max-w-[70ch] text-sm text-muted">{exercise.muscleNote}</p>
        )}
      </div>
      <p className="max-w-[70ch] rounded bg-raised px-4 py-3">
        <b>Điểm quan trọng: </b>
        {exercise.cue}
      </p>
      <div className="grid gap-5 sm:grid-cols-2">
        <section>
          <h4 className="mb-1.5 font-bold">Cách thực hiện</h4>
          <ol className="list-decimal space-y-1.5 pl-5 marker:text-muted">
            {exercise.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
        <section>
          <h4 className="mb-1.5 font-bold">Lỗi kỹ thuật cần tránh</h4>
          <ul className="list-disc space-y-1.5 pl-5 marker:text-danger">
            {exercise.mistakes.map((mistake) => (
              <li key={mistake}>{mistake}</li>
            ))}
          </ul>
        </section>
      </div>
      {exercise.variations && (
        <section>
          <h4 className="font-bold">Biến thể và lựa chọn</h4>
          <p className="mb-1.5 text-sm text-muted">
            Khác biệt về phương pháp tập, không phải lỗi kỹ thuật.
          </p>
          <ul className="max-w-[70ch] list-disc space-y-1.5 pl-5 marker:text-muted">
            {exercise.variations.map((variation) => (
              <li key={variation}>{variation}</li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid gap-3 border-t border-line pt-3 text-sm text-muted">
        <div>
          <p>
            Số hiệp, số lần và thời gian nghỉ chỉ là gợi ý để bắt đầu. Huấn luyện viên điều chỉnh
            theo mục tiêu và thể lực của từng học viên. Cơ sở:
          </p>
          <SourceList sources={SUGGESTION_SOURCES.map((id) => SOURCES[id])} />
        </div>
        <div>
          <p>Nguồn tham khảo của bài:</p>
          <SourceList sources={sources} />
        </div>
      </div>
    </div>
  );
}
