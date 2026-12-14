import { toDateKeyVN } from '@/shared/utils/format';
import type { ActiveFilter, ClassesTab, SportClassListParams } from '@/features/classes/types';

export const DISCIPLINES_QUERY_ROOT = ['disciplines'] as const;
export const ROOMS_QUERY_ROOT = ['rooms'] as const;
export const SPORT_CLASSES_QUERY_ROOT = ['sport-classes'] as const;
export const SCHEDULE_QUERY_ROOT = ['schedule'] as const;
export const BOOKING_QUERY_ROOT = ['booking'] as const;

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
  futureSessions: (sportClassId: number) =>
    [...SPORT_CLASSES_QUERY_ROOT, 'future-sessions', sportClassId] as const,
  roomFutureSessions: (roomId: number) => [...ROOMS_QUERY_ROOT, 'future-sessions', roomId] as const,
};

/**
 * Kiểm tra buổi học có còn nằm trong tương lai theo múi giờ Việt Nam (Asia/Ho_Chi_Minh) hay không.
 * Dùng chung cho cả Real API mode và Mock mode khi kiểm tra sức chứa tối thiểu theo booking hiện có.
 */
export function isUpcomingSessionVN(
  sessionDate: string,
  startTime: string,
  nowMs = Date.now(),
): boolean {
  const todayVN = toDateKeyVN(new Date(nowMs));
  if (sessionDate > todayVN) return true;
  if (sessionDate < todayVN) return false;

  const normalizedTime = /^\d{2}:\d{2}$/.test(startTime.trim())
    ? `${startTime.trim()}:00`
    : startTime.trim();
  const startMs = Date.parse(`${sessionDate}T${normalizedTime}+07:00`);
  return Number.isFinite(startMs) ? startMs > nowMs : true;
}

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
