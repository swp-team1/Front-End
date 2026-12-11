import { ClassSessionStatus } from '@/shared/constants/enums';
import { toDateKeyVN } from '@/shared/utils/format';
import type { ClassSession, DayOfWeek } from '@/features/schedule/types';

export const DAY_OF_WEEK_ORDER: readonly DayOfWeek[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
];

export const DAY_OF_WEEK_LABELS: Record<DayOfWeek, string> = {
  MONDAY: 'Thứ 2',
  TUESDAY: 'Thứ 3',
  WEDNESDAY: 'Thứ 4',
  THURSDAY: 'Thứ 5',
  FRIDAY: 'Thứ 6',
  SATURDAY: 'Thứ 7',
  SUNDAY: 'Chủ nhật',
};

export const DAY_OF_WEEK_SHORT_LABELS: Record<DayOfWeek, string> = {
  MONDAY: 'T2',
  TUESDAY: 'T3',
  WEDNESDAY: 'T4',
  THURSDAY: 'T5',
  FRIDAY: 'T6',
  SATURDAY: 'T7',
  SUNDAY: 'CN',
};

export const SESSION_STATUS_CONFIG: Record<
  ClassSessionStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  [ClassSessionStatus.SCHEDULED]: {
    label: 'Đã lên lịch',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  [ClassSessionStatus.COMPLETED]: {
    label: 'Đã hoàn thành',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    dotClass: 'bg-slate-400',
  },
  [ClassSessionStatus.CANCELLED]: {
    label: 'Đã hủy',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotClass: 'bg-rose-500',
  },
};

export const SESSION_STATUS_OPTIONS: readonly { value: ClassSessionStatus; label: string }[] = [
  { value: ClassSessionStatus.SCHEDULED, label: 'Đã lên lịch' },
  { value: ClassSessionStatus.COMPLETED, label: 'Đã hoàn thành' },
  { value: ClassSessionStatus.CANCELLED, label: 'Đã hủy' },
];

function parseIsoDateKey(dateKey: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

function formatUtcDateKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Trả về ngày Thứ 2 (YYYY-MM-DD) của tuần chứa dateKey, dùng phép tính UTC thuần tránh lệch múi giờ. */
export function getMondayOfDateKey(dateKey: string): string {
  const parsed = parseIsoDateKey(dateKey);
  if (!parsed) return dateKey;
  const utc = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  const dayOfWeek = utc.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  utc.setUTCDate(utc.getUTCDate() + diffToMonday);
  return formatUtcDateKey(utc);
}

/** Cộng/trừ số ngày vào chuỗi LocalDate YYYY-MM-DD không lệch múi giờ. */
export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const parsed = parseIsoDateKey(dateKey);
  if (!parsed) return dateKey;
  const utc = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + deltaDays));
  return formatUtcDateKey(utc);
}

/** Trả về 7 ngày liên tiếp (Thứ 2 → Chủ nhật) tính từ weekStart (YYYY-MM-DD). */
export function getWeekDateKeys(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDaysToDateKey(weekStart, index));
}

/** Trả về enum DayOfWeek của chuỗi LocalDate YYYY-MM-DD. */
export function getDayOfWeekFromDateKey(dateKey: string): DayOfWeek {
  const parsed = parseIsoDateKey(dateKey);
  if (!parsed) return 'MONDAY';
  const utc = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  const jsDay = utc.getUTCDay(); // 0 = Sun, 1 = Mon...
  return DAY_OF_WEEK_ORDER[jsDay === 0 ? 6 : jsDay - 1];
}

/** Chuẩn hóa giờ HH:mm → HH:mm:ss cho payload LocalTime của BE. */
export function ensureTimeWithSeconds(time: string): string {
  const trimmed = time.trim();
  if (/^\d{2}:\d{2}:\d{2}$/.test(trimmed)) return trimmed;
  if (/^\d{2}:\d{2}$/.test(trimmed)) return `${trimmed}:00`;
  return trimmed;
}

/** Định dạng khoảng ngày ngắn cho tiêu đề tuần (VD: 07/12 – 13/12/2026). */
export function formatWeekRangeLabel(weekStart: string): string {
  const weekEnd = addDaysToDateKey(weekStart, 6);
  const s = parseIsoDateKey(weekStart);
  const e = parseIsoDateKey(weekEnd);
  if (!s || !e) return `${weekStart} – ${weekEnd}`;
  const sd = String(s.day).padStart(2, '0');
  const sm = String(s.month).padStart(2, '0');
  const ed = String(e.day).padStart(2, '0');
  const em = String(e.month).padStart(2, '0');
  if (s.year === e.year) {
    return `${sd}/${sm} – ${ed}/${em}/${e.year}`;
  }
  return `${sd}/${sm}/${s.year} – ${ed}/${em}/${e.year}`;
}

/** Trả về giờ hiện tại HH:mm:ss theo múi giờ Asia/Ho_Chi_Minh. */
export function getCurrentTimeKeyVN(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);
}

/** Kiểm tra buổi học đã qua thời điểm kết thúc theo giờ Việt Nam hay chưa. */
export function isSessionInPast(
  sessionDate: string,
  endTime: string,
  now: Date = new Date(),
): boolean {
  const todayKey = toDateKeyVN(now);
  if (sessionDate < todayKey) return true;
  if (sessionDate > todayKey) return false;
  return ensureTimeWithSeconds(endTime) <= getCurrentTimeKeyVN(now);
}

export interface SessionEditability {
  canEdit: boolean;
  canCancel: boolean;
  canBook: boolean;
  isPast: boolean;
  reason: string | null;
}

/** Luật nghiệp vụ chỉnh sửa / hủy / đặt buổi học. */
export function getSessionEditability(
  session: Pick<ClassSession, 'status' | 'sessionDate' | 'endTime'>,
  now: Date = new Date(),
): SessionEditability {
  const isPast = isSessionInPast(session.sessionDate, session.endTime, now);

  if (session.status === ClassSessionStatus.CANCELLED) {
    return {
      canEdit: false,
      canCancel: false,
      canBook: false,
      isPast,
      reason: 'Buổi học đã bị hủy, không thể chỉnh sửa hoặc mở lại.',
    };
  }

  if (session.status === ClassSessionStatus.COMPLETED) {
    return {
      canEdit: false,
      canCancel: false,
      canBook: false,
      isPast,
      reason: 'Buổi học đã hoàn thành, không thể chỉnh sửa.',
    };
  }

  if (isPast) {
    return {
      canEdit: false,
      canCancel: false,
      canBook: false,
      isPast: true,
      reason: 'Buổi học đã qua thời gian diễn ra, không thể chỉnh sửa hoặc đặt lịch.',
    };
  }

  return {
    canEdit: true,
    canCancel: true,
    canBook: true,
    isPast: false,
    reason: null,
  };
}
