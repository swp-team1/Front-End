/** Tách chuỗi YYYY-MM-DD (cột DATE, không múi giờ) thành số. */
export function parseIsoDateKey(
  dateKey: string,
): { year: number; month: number; day: number } | null {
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

const WEEKDAYS = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

/** "2026-12-11" → "Thứ 6". */
export function weekdayLabel(dateKey: string): string {
  const parsed = parseIsoDateKey(dateKey);
  if (!parsed) return '';
  return WEEKDAYS[new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay()];
}

/** Thời điểm (epoch ms) của ngày + giờ Việt Nam, Việt Nam luôn là UTC+7. */
export function vietnamTime(dateKey: string, time: string): number {
  return Date.parse(`${dateKey}T${time}+07:00`);
}

/** Đếm số ngày rơi vào từng tuần (Thứ 2 → Chủ nhật), tuần cũ trước, tuần hiện tại cuối cùng. */
export function countPerWeek(dateKeys: string[], todayKey: string, weeks = 8) {
  const thisMonday = getMondayOfDateKey(todayKey);
  return Array.from({ length: weeks }, (_, index) => {
    const weekStart = addDaysToDateKey(thisMonday, (index - weeks + 1) * 7);
    const weekEnd = addDaysToDateKey(weekStart, 6);
    return {
      weekStart,
      count: dateKeys.filter((key) => key >= weekStart && key <= weekEnd).length,
    };
  });
}
