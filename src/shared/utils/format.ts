const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';

export function formatCurrencyVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Format TIMESTAMPTZ (UTC ISO-8601) into Asia/Ho_Chi_Minh date + time. */
export function formatDateTimeVN(utcIso: string): string {
  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) return utcIso;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/** Format TIMESTAMPTZ (UTC ISO-8601) into Asia/Ho_Chi_Minh date. */
export function formatDateVN(utcIso: string): string {
  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) return utcIso;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VN_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

/** Ngày (YYYY-MM-DD) theo giờ Việt Nam của một thời điểm UTC — dùng cho ô chọn ngày và lọc theo ngày. */
export function toDateKeyVN(value: string | Date = new Date()): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: VN_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const { year, month, day } = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${year}-${month}-${day}`;
}

/**
 * Format timezone-less DATE columns (e.g. session_date, start_date, due_date: "YYYY-MM-DD")
 * without constructing a UTC Date to avoid off-by-one-day timezone shifts.
 */
export function formatLocalDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

/** Format timezone-less TIME columns (e.g. start_time, end_time: "HH:mm:ss" -> "HH:mm"). */
export function formatLocalTime(isoTime: string): string {
  const match = /^(\d{2}:\d{2})(?::\d{2})?$/.exec(isoTime.trim());
  return match ? match[1] : isoTime;
}
