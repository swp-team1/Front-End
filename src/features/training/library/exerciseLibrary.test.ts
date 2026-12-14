import { describe, expect, it } from 'vitest';
import { MUSCLE_PATHS } from '@/features/training/library/bodyMapPaths';
import {
  filterExercises,
  findExercise,
  normalize,
  roleOf,
  workoutMuscles,
  type LibraryExercise,
} from '@/features/training/library/exerciseLibrary';
import { EXERCISES } from '@/features/training/library/exercises';
import { MUSCLE_REGIONS, MUSCLES, type Muscle } from '@/features/training/library/muscles';
import { SOURCES } from '@/features/training/library/sources';
import { emptyExercise } from '@/features/training/workoutText';

const ALL = { keyword: '', muscle: null, equipment: '', level: '' } as const;
const muscles = Object.keys(MUSCLES) as Muscle[];
/** Lấy bài theo tên, báo lỗi ngay nếu bài bị đổi tên hoặc xóa. */
const get = (name: string): LibraryExercise => {
  const exercise = findExercise(name);
  if (!exercise) throw new Error(`Không có bài ${name}`);
  return exercise;
};
const namesOf = (filter: Partial<Parameters<typeof filterExercises>[0]>) =>
  filterExercises({ ...ALL, ...filter }).map((exercise) => exercise.name);

describe('danh mục bài tập tĩnh', () => {
  it('tên và tên khác không trùng nhau, vì giáo án tra bài theo tên', () => {
    const names = EXERCISES.flatMap((item) => [item.name, ...(item.aliases ?? [])]).map(normalize);
    expect(new Set(names).size).toBe(names.length);
  });

  it('giữ đúng 51 bài, không mở rộng danh mục', () => {
    expect(EXERCISES).toHaveLength(51);
  });

  it('mỗi bài đủ nội dung và mỗi cơ chỉ có một vai trò: chính, hỗ trợ hoặc ổn định', () => {
    for (const exercise of EXERCISES) {
      expect(exercise.primary.length, exercise.name).toBeGreaterThan(0);
      expect(exercise.steps.length, exercise.name).toBeGreaterThanOrEqual(3);
      expect(exercise.mistakes.length, exercise.name).toBeGreaterThanOrEqual(2);
      const all = [...exercise.primary, ...exercise.secondary, ...exercise.stabilizers];
      expect(new Set(all).size, exercise.name).toBe(all.length);
    }
  });

  it('mỗi bài có nguồn tham khảo hợp lệ, số gợi ý không để trống', () => {
    for (const exercise of EXERCISES) {
      expect(exercise.sources.length, exercise.name).toBeGreaterThan(0);
      for (const id of exercise.sources)
        expect(SOURCES[id], `${exercise.name}: ${id}`).toBeDefined();
      expect(exercise.aceUrl ?? 'https://', exercise.name).toMatch(/^https:\/\//);
      expect(exercise.sets && exercise.reps, exercise.name).toBeTruthy();
    }
  });

  it('mọi nhóm cơ đều có trên hình, trong ô lọc và có ít nhất một bài tập trung', () => {
    const drawn = new Set([...Object.keys(MUSCLE_PATHS.front), ...Object.keys(MUSCLE_PATHS.back)]);
    expect([...drawn].sort()).toEqual([...muscles].sort());
    expect(MUSCLE_REGIONS.flatMap((region) => region.muscles).sort()).toEqual([...muscles].sort());
    for (const muscle of muscles) {
      expect(
        EXERCISES.some((exercise) => exercise.primary.includes(muscle)),
        muscle,
      ).toBe(true);
    }
  });
});

describe('tìm và lọc', () => {
  it('tìm không cần dấu, theo tên tiếng Việt, tiếng Anh hoặc tên khác', () => {
    expect(namesOf({ keyword: 'dap xe' })).toEqual(['Đạp xe']);
    expect(namesOf({ keyword: '  HÍT đất ' })).toEqual(['Push-up']);
    expect(namesOf({ keyword: 'press ngang' })).toEqual(['Bench Press', 'Dumbbell Bench Press']);
    expect(namesOf({ keyword: 'zumba' })).toEqual([]);
  });

  it('lọc theo cơ thì xếp cơ chính trước, rồi cơ hỗ trợ, rồi cơ ổn định', () => {
    const roles = filterExercises({ ...ALL, muscle: 'lowerBack' }).map((exercise) =>
      roleOf(exercise, 'lowerBack'),
    );
    expect(roles).toEqual([...roles].sort());
    expect(new Set(roles)).toEqual(new Set([1, 2, 3]));
    expect(namesOf({ muscle: 'lowerBack' })).toContain('Deadlift');
  });

  it('kết hợp nhiều điều kiện lọc và không làm đổi danh mục gốc', () => {
    const before = EXERCISES.map((exercise) => exercise.name);
    expect(namesOf({ muscle: 'lats', equipment: 'cable', level: 'beginner' })).toEqual([
      'Lat Pulldown',
      'Seated Cable Row',
    ]);
    expect(EXERCISES.map((exercise) => exercise.name)).toEqual(before);
  });
});

describe('cơ của giáo án', () => {
  it('gộp các buổi, cơ chính thắng cơ phụ, bài lạ được liệt kê riêng', () => {
    const day = (name: string, ...names: string[]) => ({
      name,
      exercises: names.map((item) => emptyExercise(item)),
    });
    const result = workoutMuscles([
      day('A', 'bench press', 'Zumba', ''),
      day('B', 'Triceps Pushdown', 'Zumba '),
    ]);
    expect(result.primary).toEqual(['chest', 'triceps']);
    expect(result.secondary).toEqual(['frontDelts']);
    // Cẳng tay giữ tay cầm khi ép cáp: cơ ổn định, không phải cơ hỗ trợ.
    expect(result.stabilizers).toEqual(['upperBack', 'forearms']);
    expect(result.unknown).toEqual(['Zumba']);
    expect(findExercise('Zumba')).toBeUndefined();
  });

  it('nhận ra mọi tên mà bản Workout Builder trước từng gợi ý', () => {
    const oldSuggestions =
      'Back Squat,Front Squat,Deadlift,Romanian Deadlift,Bench Press,Overhead Press,Bent-over Row,Pull-up,Lat Pulldown,Hip Thrust,Walking Lunge,Push-up,Plank,Kettlebell Swing,Burpee,Chạy bộ,Đạp xe';
    expect(oldSuggestions.split(',').filter((name) => !findExercise(name))).toEqual([]);
  });
});

/** Các điểm từng lệch giữa danh mục và nguồn (L1–L9), sửa theo nghiên cứu ngày 12/12/2026. */
describe('đối chiếu nguồn', () => {
  it('L1 Mountain Climber: gập hông là chuyển động chính, bụng là cơ ổn định', () => {
    const exercise = get('Mountain Climber');
    expect(exercise.primary).toEqual(['quads']);
    expect(exercise.stabilizers).toEqual(expect.arrayContaining(['abs', 'obliques']));
    expect(exercise.muscleNote).toMatch(/thắt lưng chậu/);
    expect(exercise.level).toBe('intermediate');
  });

  it('L2 Sumo Squat: đùi trước vẫn làm chính, chân rộng chỉ tăng thêm đùi trong', () => {
    const exercise = get('Sumo Squat');
    expect(exercise.primary).toEqual(['quads', 'glutes', 'adductors']);
    expect(exercise.steps.join(' ')).toMatch(/30–45 độ/);
    expect(exercise.steps.join(' ')).not.toMatch(/siết đùi trong/);
  });

  it('L3 Incline Dumbbell Press: góc ghế 30–45 độ là lựa chọn, không phải lỗi', () => {
    const exercise = get('Incline Dumbbell Press');
    expect(exercise.cue).toMatch(/30–45 độ/);
    expect(exercise.mistakes.join(' ')).not.toMatch(/dốc/);
    expect(exercise.variations?.join(' ')).toMatch(/45 độ/);
  });

  it('L4 và bước chùng: nghiêng thân ra trước là biến thể, gối đổ vào trong mới là lỗi', () => {
    for (const name of ['Step-up', 'Walking Lunge']) {
      const exercise = get(name);
      expect(exercise.mistakes.join(' '), name).not.toMatch(/[Nn]ghiêng|[Đđ]ổ người/);
      expect(exercise.mistakes.join(' '), name).toMatch(/đổ vào trong/);
      expect(exercise.variations?.join(' '), name).toMatch(/[Nn]ghiêng thân ra trước/);
    }
  });

  it('L5 góc khuỷu tay khi đẩy ngực là mức gợi ý, không bị ghi là lỗi', () => {
    for (const name of ['Bench Press', 'Push-up']) {
      const exercise = get(name);
      expect(exercise.mistakes.join(' '), name).not.toMatch(/[Dd]ang khuỷu/);
      expect(exercise.variations?.length, name).toBeGreaterThan(0);
    }
    expect(get('Bench Press').mistakes.join(' ')).toMatch(/bả vai/);
  });

  it('L6 Hip Thrust: đùi trước là cơ hỗ trợ', () => {
    expect(roleOf(get('Hip Thrust'), 'quads')).toBe(2);
  });

  it('L7 Dips: ghi rõ hai biến thể ngực và tay sau', () => {
    const exercise = get('Dips');
    expect(exercise.primary).toEqual(['chest', 'triceps']);
    expect(exercise.variations?.join(' ')).toMatch(/ngực.*tay sau/);
  });

  it('L8 cuốn tay: cẳng tay là cơ hỗ trợ ở cả hai kiểu cầm', () => {
    for (const name of ['Hammer Curl', 'Barbell Curl']) {
      expect(get(name).primary, name).toEqual(['biceps']);
      expect(roleOf(get(name), 'forearms'), name).toBe(2);
    }
  });

  it('L9 độ khó theo tiêu chí của ứng dụng', () => {
    expect(get('Incline Dumbbell Press').level).toBe(get('Dumbbell Bench Press').level);
    expect(get('Pull-up').level).toBe('advanced');
    expect(get('Dips').level).toBe('advanced');
  });

  it('chạy bộ và đạp xe có nguồn riêng cho kỹ thuật', () => {
    expect(get('Chạy bộ').sources).toEqual(
      expect.arrayContaining(['hamner2010', 'heiderscheit2011', 'cdcIntensity']),
    );
    expect(get('Đạp xe').sources).toEqual(expect.arrayContaining(['bini2011', 'raasch1997']));
    expect(get('Đạp xe').cue).toMatch(/25–30 độ/);
  });
});
