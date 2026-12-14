import { expect, it } from 'vitest';
import {
  emptyExercise,
  hasUnnamedExercise,
  parseWorkout,
  serializeWorkout,
  workoutTotals,
  type Workout,
} from '@/features/training/workoutText';

const workout: Workout = {
  notes: 'Khởi động 8 phút.\n- nhớ mang giày',
  days: [
    {
      name: 'Thân dưới',
      exercises: [
        {
          name: 'Back Squat',
          sets: '4',
          reps: '8–10',
          load: '40 kg',
          rest: '90 giây',
          note: 'gối theo mũi chân',
        },
        { ...emptyExercise('Plank'), reps: '45 giây' },
      ],
    },
    { name: 'Nghỉ chủ động', exercises: [] },
  ],
};

it('lưu thành chữ rồi đọc lại không mất dữ liệu', () => {
  const text = serializeWorkout(workout);
  expect(parseWorkout(text)).toEqual(workout);
  expect(parseWorkout(text.replaceAll('\n', '\r\n'))).toEqual(workout);
});

it('ký tự dùng để tách cột, tách dòng trong ô nhập không làm hỏng định dạng', () => {
  const special = {
    notes: '# không phải tên buổi',
    days: [{ name: '', exercises: [{ ...emptyExercise('A | B'), note: 'dòng 1\ndòng 2' }] }],
  };
  expect(parseWorkout(serializeWorkout(special))).toEqual(special);
});

it('phát hiện bài có số liệu nhưng chưa có tên, bỏ qua dòng trống', () => {
  const day = (sets: string) => [{ name: 'A', exercises: [{ ...emptyExercise(), sets }] }];
  expect(hasUnnamedExercise(day('4'))).toBe(true);
  expect(hasUnnamedExercise(day(' '))).toBe(false);
});

it('vẫn đọc được giáo án đã lưu theo định dạng cũ', () => {
  expect(parseWorkout('Ghi chú\n\n# Thân dưới\n- Squat | hiệp: 4 | lần: 8')).toEqual({
    notes: 'Ghi chú',
    days: [{ name: 'Thân dưới', exercises: [{ ...emptyExercise('Squat'), sets: '4', reps: '8' }] }],
  });
});

it('nội dung nhập từ nơi khác được giữ nguyên thành ghi chú', () => {
  expect(parseWorkout('Tuần 1: chạy 5 km')).toEqual({ notes: 'Tuần 1: chạy 5 km', days: [] });
  const foreign = '# Buổi 1\nchạy bộ tự do\n- Squat';
  expect(parseWorkout(foreign)).toEqual({ notes: foreign, days: [] });
  // Thêm một buổi rồi lưu: chữ cũ vẫn còn nguyên trong ghi chú.
  const edited = { notes: foreign, days: [{ name: 'Mới', exercises: [emptyExercise('Plank')] }] };
  expect(parseWorkout(serializeWorkout(edited))).toEqual(edited);
  expect(parseWorkout(null)).toEqual({ notes: '', days: [] });
  const corrupt = '<!-- sportcore-workout:v2 -->\r\n{"notes":2}  ';
  expect(parseWorkout(corrupt)).toEqual({ notes: corrupt, days: [] });
});

it('không tính khoảng, số âm, số lẻ hoặc đơn vị thành số hiệp', () => {
  const exercises = ['4–6', '-2', '2.5', '3 hiệp', ' 7 '].map((sets) => ({
    ...emptyExercise('Squat'),
    sets,
  }));
  expect(workoutTotals([{ name: 'Buổi 1', exercises }]).sets).toBe(7);
});

it('cộng tổng, bỏ qua bài chưa đặt tên', () => {
  expect(
    workoutTotals([...workout.days, { name: '', exercises: [{ ...emptyExercise(), sets: '9' }] }]),
  ).toEqual({ days: 3, exercises: 2, sets: 4 });
});
