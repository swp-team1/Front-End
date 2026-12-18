import { ClassSessionStatus } from '@/shared/constants/enums';
import { toDateKeyVN } from '@/shared/utils/format';
import { parseIsoDateKey, addDaysToDateKey } from '@/shared/utils/week';
import type { ClassSession, DayOfWeek } from '@/features/schedule/types';

export { addDaysToDateKey, getMondayOfDateKey, getWeekDateKeys } from '@/shared/utils/week';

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

export const SESSION_STATUS_OPTIONS: readonly { value: ClassSessionStatus; label: string }[] = [
  { value: ClassSessionStatus.SCHEDULED, label: 'Đã lên lịch' },
  { value: ClassSessionStatus.COMPLETED, label: 'Đã hoàn thành' },
  { value: ClassSessionStatus.CANCELLED, label: 'Đã hủy' },
];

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

/** Trả về khung giờ tương lai mặc định hợp lệ theo giờ Việt Nam cho form tạo buổi học mới. */
export function getDefaultFutureSessionSlotVN(now: Date = new Date()): {
  sessionDate: string;
  startTime: string;
  endTime: string;
} {
  const todayKey = toDateKeyVN(now);
  const currentTime = getCurrentTimeKeyVN(now);
  if (currentTime < '07:00:00') {
    return { sessionDate: todayKey, startTime: '07:00', endTime: '08:00' };
  }
  const currentHour = Number(currentTime.slice(0, 2));
  const nextHour = currentHour + 1;
  if (Number.isFinite(nextHour) && nextHour <= 21) {
    return {
      sessionDate: todayKey,
      startTime: `${String(nextHour).padStart(2, '0')}:00`,
      endTime: `${String(nextHour + 1).padStart(2, '0')}:00`,
    };
  }
  return {
    sessionDate: addDaysToDateKey(todayKey, 1),
    startTime: '07:00',
    endTime: '08:00',
  };
}

/** Kiểm tra mốc ngày + giờ (LocalDate + LocalTime) đã ở quá khứ theo giờ Việt Nam hay chưa. */
export function isSessionInPast(
  sessionDate: string,
  time: string,
  now: Date = new Date(),
): boolean {
  const todayKey = toDateKeyVN(now);
  if (sessionDate < todayKey) return true;
  if (sessionDate > todayKey) return false;
  return ensureTimeWithSeconds(time) <= getCurrentTimeKeyVN(now);
}

export interface SessionEditability {
  canEdit: boolean;
  canCancel: boolean;
  canBook: boolean;
  isPast: boolean;
  reason: string | null;
}

/**
 * Luật nghiệp vụ chỉnh sửa / hủy / đặt buổi học (khớp BE ClassSessionService.update & BookingService):
 * mọi thao tác đều tính theo múi giờ Asia/Ho_Chi_Minh và khóa ngay khi buổi học đã bắt đầu (startTime <= now).
 */
export function getSessionEditability(
  session: Pick<ClassSession, 'status' | 'sessionDate' | 'startTime' | 'endTime'>,
  now: Date = new Date(),
): SessionEditability {
  const hasStarted = isSessionInPast(session.sessionDate, session.startTime, now);
  const hasEnded = isSessionInPast(session.sessionDate, session.endTime, now);

  if (session.status === ClassSessionStatus.CANCELLED) {
    return {
      canEdit: false,
      canCancel: false,
      canBook: false,
      isPast: hasStarted,
      reason: 'Buổi học đã bị hủy, không thể chỉnh sửa hoặc mở lại.',
    };
  }

  if (session.status === ClassSessionStatus.COMPLETED) {
    return {
      canEdit: false,
      canCancel: false,
      canBook: false,
      isPast: true,
      reason: 'Buổi học đã hoàn thành, không thể chỉnh sửa.',
    };
  }

  if (hasStarted) {
    return {
      canEdit: false,
      canCancel: false,
      canBook: false,
      isPast: true,
      reason: hasEnded
        ? 'Buổi học đã qua thời gian diễn ra, không thể chỉnh sửa hoặc đặt lịch.'
        : 'Buổi học đã bắt đầu, không thể chỉnh sửa hoặc hủy.',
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
