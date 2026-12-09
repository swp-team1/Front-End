import type { ActiveFilter, ClassesTab, SportClassListParams } from '@/features/classes/types';

export const DISCIPLINES_QUERY_ROOT = ['disciplines'] as const;
export const ROOMS_QUERY_ROOT = ['rooms'] as const;
export const SPORT_CLASSES_QUERY_ROOT = ['sport-classes'] as const;

export const CLASSES_QUERY_KEYS = {
  disciplines: (activeOnly = false) => [...DISCIPLINES_QUERY_ROOT, { activeOnly }] as const,
  disciplineDetail: (id: number) => [...DISCIPLINES_QUERY_ROOT, 'detail', id] as const,
  rooms: (activeOnly = false) => [...ROOMS_QUERY_ROOT, { activeOnly }] as const,
  roomDetail: (id: number) => [...ROOMS_QUERY_ROOT, 'detail', id] as const,
  sportClasses: (params?: SportClassListParams) =>
    [
      ...SPORT_CLASSES_QUERY_ROOT,
      {
        disciplineId: params?.disciplineId ?? null,
        activeOnly: Boolean(params?.activeOnly),
      },
    ] as const,
  sportClassDetail: (id: number) => [...SPORT_CLASSES_QUERY_ROOT, 'detail', id] as const,
};

export const ACTIVE_FILTER_OPTIONS: ReadonlyArray<{ value: ActiveFilter; label: string }> = [
  { value: 'ALL', label: 'Tất cả trạng thái' },
  { value: 'ACTIVE', label: 'Đang hoạt động' },
  { value: 'INACTIVE', label: 'Tạm ngưng' },
];

export const CLASSES_TABS: ReadonlyArray<{
  id: ClassesTab;
  label: string;
  description: string;
}> = [
  {
    id: 'classes',
    label: 'Lớp học',
    description: 'Danh mục lớp tập theo bộ môn và sĩ số tối đa',
  },
  {
    id: 'disciplines',
    label: 'Bộ môn',
    description: 'Danh mục các bộ môn thể thao tại trung tâm',
  },
  {
    id: 'rooms',
    label: 'Phòng tập & Sân',
    description: 'Quản lý không gian tập luyện và sức chứa từng phòng',
  },
];
