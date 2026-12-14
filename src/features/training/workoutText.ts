import { z } from 'zod';

// BE chỉ lưu description dạng TEXT. Dấu phiên bản phân biệt dữ liệu của trình soạn thảo với ghi chú.
const WORKOUT_FORMAT = '<!-- sportcore-workout:v2 -->';
const workoutSchema = z.object({
  notes: z.string(),
  days: z.array(
    z.object({
      name: z.string(),
      exercises: z.array(
        z.object({
          name: z.string(),
          sets: z.string(),
          reps: z.string(),
          load: z.string(),
          rest: z.string(),
          note: z.string(),
        }),
      ),
    }),
  ),
});
export interface WorkoutExercise {
  name: string;
  sets: string;
  reps: string;
  load: string;
  rest: string;
  note: string;
}

export interface WorkoutDay {
  name: string;
  exercises: WorkoutExercise[];
}

export interface Workout {
  notes: string;
  days: WorkoutDay[];
}

const FIELD_LABELS: [keyof Omit<WorkoutExercise, 'name'>, string][] = [
  ['sets', 'hiệp'],
  ['reps', 'lần'],
  ['load', 'tạ'],
  ['rest', 'nghỉ'],
  ['note', 'ghi chú'],
];

export const emptyExercise = (name = ''): WorkoutExercise => ({
  name,
  sets: '',
  reps: '',
  load: '',
  rest: '',
  note: '',
});

export function serializeWorkout({ notes, days }: Workout): string {
  return `${WORKOUT_FORMAT}\n${JSON.stringify({ notes, days })}`;
}

function parseExercise(line: string): WorkoutExercise | null {
  if (!line.startsWith('- ')) return null;
  const [name, ...parts] = line.slice(2).split(' | ');
  const exercise = emptyExercise(name.trim());
  for (const part of parts) {
    const field = FIELD_LABELS.find(([, label]) => part.startsWith(`${label}: `));
    if (!field) return null;
    exercise[field[0]] = part.slice(field[1].length + 2).trim();
  }
  return exercise;
}

/** Nội dung không theo định dạng trên (nhập từ nơi khác) được giữ nguyên thành ghi chú. */
export function parseWorkout(description: string | null): Workout {
  const raw = description ?? '';
  const text = raw.replace(/\r\n/g, '\n');
  if (text.startsWith(`${WORKOUT_FORMAT}\n`)) {
    try {
      const result = workoutSchema.safeParse(JSON.parse(text.slice(WORKOUT_FORMAT.length + 1)));
      if (result.success) return result.data;
    } catch {
      // Giữ nguyên chuỗi nếu dữ liệu có dấu phiên bản nhưng không đọc được.
    }
    return { notes: raw, days: [] };
  }
  const lines = text.split('\n');
  const firstDay = lines.findIndex((line) => line.startsWith('# '));
  if (firstDay === -1) return { notes: raw, days: [] };

  const days: WorkoutDay[] = [];
  for (const line of lines.slice(firstDay)) {
    if (line.trim() === '') continue;
    if (line.startsWith('# ')) {
      days.push({ name: line.slice(2).trim(), exercises: [] });
      continue;
    }
    const exercise = parseExercise(line);
    if (!exercise) return { notes: raw, days: [] };
    days[days.length - 1].exercises.push(exercise);
  }
  return { notes: lines.slice(0, firstDay).join('\n').trim(), days };
}

/** Tên buổi để hiển thị, buổi chưa đặt tên thì gọi theo thứ tự. */
export const dayNameOf = (day: WorkoutDay, index: number) => day.name.trim() || `Buổi ${index + 1}`;

/** Dòng bỏ trống hoàn toàn. */
export const isBlankExercise = (exercise: WorkoutExercise) =>
  Object.values(exercise).every((value: string) => value.trim() === '');

/** Bài đã nhập số liệu nhưng chưa có tên: học viên không biết tập gì nên form chặn lưu. */
export const hasUnnamedExercise = (days: WorkoutDay[]) =>
  days.some((day) =>
    day.exercises.some((item) => item.name.trim() === '' && !isBlankExercise(item)),
  );

/** Tổng số hiệp, chỉ cộng các ô nhập bằng số. */
export function workoutTotals(days: WorkoutDay[]) {
  const exercises = days.flatMap((day) => day.exercises).filter((item) => item.name.trim() !== '');
  return {
    days: days.length,
    exercises: exercises.length,
    sets: exercises.reduce((sum, item) => {
      const value = item.sets.trim();
      const count = Number(value);
      return /^\d+$/.test(value) && Number.isSafeInteger(count) && Number.isSafeInteger(sum + count)
        ? sum + count
        : sum;
    }, 0),
  };
}
