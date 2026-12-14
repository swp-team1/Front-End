/** Nhóm cơ của danh mục bài tập. BE không có dữ liệu này, chỉ dùng ở FE. */
export const MUSCLES = {
  chest: 'Ngực',
  frontDelts: 'Vai trước',
  sideDelts: 'Vai giữa',
  rearDelts: 'Vai sau',
  biceps: 'Tay trước',
  triceps: 'Tay sau',
  forearms: 'Cẳng tay',
  traps: 'Cầu vai',
  upperBack: 'Lưng giữa',
  lats: 'Xô',
  lowerBack: 'Lưng dưới',
  abs: 'Bụng',
  obliques: 'Bụng chéo',
  glutes: 'Mông',
  quads: 'Đùi trước',
  hamstrings: 'Đùi sau',
  adductors: 'Đùi trong',
  calves: 'Bắp chân',
} as const;

export type Muscle = keyof typeof MUSCLES;

export const MUSCLE_REGIONS: { name: string; muscles: Muscle[] }[] = [
  {
    name: 'Thân trên',
    muscles: ['chest', 'traps', 'upperBack', 'lats', 'frontDelts', 'sideDelts', 'rearDelts'],
  },
  { name: 'Tay', muscles: ['biceps', 'triceps', 'forearms'] },
  { name: 'Thân giữa', muscles: ['abs', 'obliques', 'lowerBack'] },
  { name: 'Chân', muscles: ['glutes', 'quads', 'hamstrings', 'adductors', 'calves'] },
];
