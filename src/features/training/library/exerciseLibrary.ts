import type { WorkoutDay } from '@/features/training/workoutText';
import { EXERCISES } from '@/features/training/library/exercises';
import type { Muscle } from '@/features/training/library/muscles';
import type { PoseId } from '@/features/training/library/poses';
import type { SourceId } from '@/features/training/library/sources';

export const EQUIPMENT = {
  barbell: 'Tạ đòn',
  dumbbell: 'Tạ đơn',
  kettlebell: 'Tạ ấm',
  machine: 'Máy tập',
  cable: 'Cáp',
  bar: 'Xà',
  none: 'Không dụng cụ',
} as const;
export type Equipment = keyof typeof EQUIPMENT;

export const LEVELS = {
  beginner: 'Cơ bản',
  intermediate: 'Trung bình',
  advanced: 'Nâng cao',
} as const;
export type Level = keyof typeof LEVELS;

/**
 * Tiêu chí xếp độ khó của ứng dụng. Các nguồn khác (như ACE) có thể xếp khác vì dùng tiêu chí khác,
 * nên đây là quy ước nội bộ chứ không phải phân loại chuẩn.
 */
export const LEVEL_CRITERIA: Record<Level, string> = {
  beginner: 'có điểm tựa (máy, ghế, sàn) hoặc tạ nhẹ, học được trong một buổi có hướng dẫn',
  intermediate:
    'tạ đòn tự do, gập hông khi cầm tạ, giữ tạ trên đầu khi đứng, khó giữ thăng bằng, hoặc động tác nhanh, xoay thân',
  advanced:
    'phải tự nâng cả người bằng tay (xà đơn, xà kép, treo xà) hoặc kéo tải lớn từ sàn, đặt đòn khó',
};

export interface LibraryExercise {
  name: string;
  nameVi: string;
  aliases?: string[];
  equipment: Equipment;
  level: Level;
  /** Cơ chính: cơ chủ vận tạo ra chuyển động chính. Với bài giữ tĩnh (plank) là cơ giữ tư thế đó. */
  primary: Muscle[];
  /** Cơ hỗ trợ: cùng tạo lực cho chuyển động chính. */
  secondary: Muscle[];
  /** Cơ ổn định: co để giữ thân, vai hoặc tay cầm đứng yên, không tạo chuyển động chính. */
  stabilizers: Muscle[];
  /** Ghi chú khi cơ quan trọng không có trên hình hoặc vai trò dễ hiểu nhầm. */
  muscleNote?: string;
  pose: PoseId;
  /** Mức gợi ý điền sẵn khi thêm vào giáo án, huấn luyện viên sửa lại theo học viên. */
  sets: string;
  reps: string;
  rest: string;
  /** Điểm kỹ thuật quan trọng nhất. */
  cue: string;
  steps: string[];
  /** Lỗi kỹ thuật thật sự: làm giảm an toàn hoặc hiệu quả. */
  mistakes: string[];
  /** Biến thể và khác biệt phương pháp: lựa chọn hợp lệ, không phải lỗi. */
  variations?: string[];
  /** Trang hướng dẫn của ACE nếu có đúng bài này. */
  aceUrl?: string;
  sources: SourceId[];
}

/** Vai trò của một nhóm cơ trong bài, số nhỏ đứng trước khi sắp xếp: 1 chính, 2 hỗ trợ, 3 ổn định, 4 không tham gia. */
export function roleOf(exercise: LibraryExercise, muscle: Muscle) {
  if (exercise.primary.includes(muscle)) return 1;
  if (exercise.secondary.includes(muscle)) return 2;
  if (exercise.stabilizers.includes(muscle)) return 3;
  return 4;
}

/** Bỏ dấu tiếng Việt và chữ hoa để tìm "dap xe" cũng ra "Đạp xe". */
export const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const BY_NAME = new Map(
  EXERCISES.flatMap((exercise) =>
    [exercise.name, ...(exercise.aliases ?? [])].map(
      (name) => [normalize(name), exercise] as const,
    ),
  ),
);

/** Tìm bài trong danh mục theo tên ghi trong giáo án. Bài tự nhập không có thì trả undefined. */
export const findExercise = (name: string) => BY_NAME.get(normalize(name));

export interface LibraryFilter {
  keyword: string;
  muscle: Muscle | null;
  equipment: Equipment | '';
  level: Level | '';
}

/** Lọc danh mục. Khi chọn một nhóm cơ, bài có cơ đó là cơ chính đứng trước, rồi cơ hỗ trợ, rồi cơ ổn định. */
export function filterExercises({ keyword, muscle, equipment, level }: LibraryFilter) {
  const words = normalize(keyword).split(' ');
  const matches = EXERCISES.filter((exercise) => {
    const text = normalize([exercise.name, exercise.nameVi, ...(exercise.aliases ?? [])].join(' '));
    return (
      words.every((word) => text.includes(word)) &&
      (muscle === null || roleOf(exercise, muscle) < 4) &&
      (equipment === '' || exercise.equipment === equipment) &&
      (level === '' || exercise.level === level)
    );
  });
  if (muscle === null) return matches;
  return matches.sort((a, b) => roleOf(a, muscle) - roleOf(b, muscle));
}

export interface WorkoutMuscles {
  primary: Muscle[];
  secondary: Muscle[];
  stabilizers: Muscle[];
  /** Bài tự nhập, không có trong danh mục nên không biết tác động cơ nào. */
  unknown: string[];
}

/** Gộp cơ của mọi bài trong giáo án. Mỗi cơ chỉ giữ vai trò cao nhất: chính, rồi hỗ trợ, rồi ổn định. */
export function workoutMuscles(days: WorkoutDay[]): WorkoutMuscles {
  const primary = new Set<Muscle>();
  const secondary = new Set<Muscle>();
  const stabilizers = new Set<Muscle>();
  const unknown = new Set<string>();
  for (const { name } of days.flatMap((day) => day.exercises)) {
    const exercise = findExercise(name);
    if (exercise) {
      exercise.primary.forEach((muscle) => primary.add(muscle));
      exercise.secondary.forEach((muscle) => secondary.add(muscle));
      exercise.stabilizers.forEach((muscle) => stabilizers.add(muscle));
    } else if (name.trim()) {
      unknown.add(name.trim());
    }
  }
  return {
    primary: [...primary],
    secondary: [...secondary].filter((muscle) => !primary.has(muscle)),
    stabilizers: [...stabilizers].filter(
      (muscle) => !primary.has(muscle) && !secondary.has(muscle),
    ),
    unknown: [...unknown],
  };
}
