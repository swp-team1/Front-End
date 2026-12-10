import { BookingStatus, ClassSessionStatus, SubscriptionStatus } from '@/shared/constants/enums';
import { toDateKeyVN } from '@/shared/utils/format';
import type { BookingRecord, BookingSession, BookingSubscription } from '@/features/booking/types';

const DAY_MS = 86_400_000;
export const CANCELLATION_WINDOW_MS = 12 * 60 * 60 * 1000;
export const CREATE_BOOKING_LOCKED =
  'Tạm khóa đặt chỗ trên hệ thống thật vì máy chủ chưa chặn đặt hai buổi trùng giờ.';
export const STAFF_CANCELLATION_LOCKED =
  'Tạm khóa xác nhận hủy hộ vì máy chủ chưa áp dụng hạn 12 giờ cho Lễ tân.';
export const bookingRealWrites = { create: false, staffCancel: false } as const;

export function validDateKey(value: string | null): value is string {
  if (value === null || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

export function shiftDay(day: string, count: number): string {
  return new Date(Date.parse(day + 'T00:00:00Z') + count * DAY_MS).toISOString().slice(0, 10);
}

export function mondayOf(day = toDateKeyVN()): string {
  return shiftDay(day, -((new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7));
}

export function sessionTimeVN(day: string, time: string): number {
  if (!validDateKey(day) || !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,9})?)?$/.test(time)) {
    return NaN;
  }
  return Date.parse(day + 'T' + time + '+07:00');
}

export function eligibleSubscription(subscription: BookingSubscription, session: BookingSession) {
  return (
    subscription.status === SubscriptionStatus.ACTIVE &&
    subscription.startDate <= session.sessionDate &&
    session.sessionDate <= subscription.endDate &&
    (subscription.remainingSessions === null || subscription.remainingSessions > 0)
  );
}

export function bookingIssue(
  session: BookingSession,
  bookings: BookingRecord[],
  now = Date.now(),
): string | null {
  const start = sessionTimeVN(session.sessionDate, session.startTime);
  const end = sessionTimeVN(session.sessionDate, session.endTime);
  if (
    session.status !== ClassSessionStatus.SCHEDULED ||
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= start ||
    start <= now
  )
    return 'Buổi học đã bắt đầu hoặc không còn mở đặt chỗ.';
  if (session.availableSpots <= 0) return 'Buổi học đã hết chỗ.';

  const confirmed = bookings.filter((booking) => booking.status === BookingStatus.CONFIRMED);
  if (confirmed.some((booking) => booking.classSessionId === session.id))
    return 'Hội viên đã đặt buổi này.';
  if (
    confirmed.some(
      (booking) =>
        start < sessionTimeVN(booking.sessionDate, booking.endTime) &&
        sessionTimeVN(booking.sessionDate, booking.startTime) < end,
    )
  )
    return 'Buổi học trùng giờ với một chỗ đã đặt.';
  return null;
}

export function canCancelBooking(booking: BookingRecord, now = Date.now()): boolean {
  return (
    booking.status === BookingStatus.CONFIRMED &&
    sessionTimeVN(booking.sessionDate, booking.startTime) - now >= CANCELLATION_WINDOW_MS
  );
}
