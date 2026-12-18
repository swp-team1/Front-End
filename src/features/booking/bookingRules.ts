import { BookingStatus, ClassSessionStatus, SubscriptionStatus } from '@/shared/constants/enums';
import { formatLocalDate, toDateKeyVN } from '@/shared/utils/format';
import { isPtPackage } from '@/shared/utils/packageType';
import type { BookingRecord, BookingSession, BookingSubscription } from '@/features/booking/types';

const DAY_MS = 86_400_000;
export const CANCELLATION_WINDOW_MS = 12 * 60 * 60 * 1000;
export const CREATE_BOOKING_LOCKED =
  'Tạm dừng đặt chỗ mới cho đến khi máy chủ tự chọn gói tập hết hạn sớm nhất.';
export const CANCEL_BOOKING_LOCKED =
  'Tạm dừng hủy chỗ trong khi máy chủ hoàn thiện kiểm tra để mỗi chỗ chỉ được hoàn buổi một lần.';
// BE origin/dev (b4f15d5) đã áp dụng BR26 (tự chọn gói lớp nhóm hết hạn sớm nhất dưới khóa)
// và BR25 (cancelIfConfirmed nguyên tử chống hoàn lượt hai lần) cùng kiểm tra trùng lịch PT.
export const bookingRealWrites = { create: true, cancel: true } as const;

/** Câu từ chối của BookingService (BE) → câu hiện cho người dùng. */
export const BOOKING_ERRORS: Record<string, string> = {
  'Subscription is not active': 'Gói tập này chưa kích hoạt hoặc đã hết hiệu lực.',
  'No active group-class subscription is valid on the class session date':
    'Không có gói lớp nhóm nào còn hiệu lực và còn buổi vào ngày học.',
  'Personal training subscriptions cannot be used for group classes':
    'Gói PT 1-1 chỉ dùng cho lịch PT, không dùng để đặt lớp nhóm.',
  'Class session is not available for booking': 'Buổi học không còn mở đặt chỗ.',
  'Class or room is not active': 'Lớp hoặc phòng tập đã ngừng hoạt động.',
  'Class session has already started': 'Buổi học đã bắt đầu.',
  'Subscription is not valid on the class session date':
    'Gói tập không còn hiệu lực vào ngày diễn ra buổi học.',
  'Member already has an active booking for this session': 'Hội viên đã đặt buổi này.',
  'Member already has a booking that overlaps this session':
    'Buổi học trùng giờ với một chỗ đã đặt.',
  'Member has a booking that overlaps another class session':
    'Buổi học trùng giờ với một lớp học khác đã đặt.',
  'Member has an overlapping PT session at this time':
    'Hội viên có lịch PT 1-1 trùng khung giờ này.',
  'Class session is full': 'Buổi học vừa hết chỗ.',
  'Subscription has no remaining sessions': 'Gói tập đã hết số buổi.',
  'Booking is already cancelled': 'Chỗ này đã được hủy trước đó.',
  'Booking changed concurrently; retry cancellation':
    'Chỗ đã đặt vừa thay đổi. Kiểm tra lại rồi thử hủy lần nữa.',
  'Cannot cancel booking after the class session has started':
    'Buổi học đã bắt đầu nên không hủy được nữa.',
  'Booking cancellation window (12h before session) has passed':
    'Chỉ hủy chỗ khi còn ít nhất 12 giờ trước buổi học.',
};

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
    // PT01: gói PT 1-1 không dùng để đặt lớp nhóm. BE cũng từ chối.
    // BE 7cfb19d cho phép đặt lớp nhóm bằng cả gói ACTIVE và SCHEDULED phủ ngày học.
    !isPtPackage(subscription.packageType) &&
    (subscription.status === SubscriptionStatus.ACTIVE ||
      subscription.status === SubscriptionStatus.SCHEDULED) &&
    subscription.startDate <= session.sessionDate &&
    session.sessionDate <= subscription.endDate &&
    (subscription.remainingSessions === null || subscription.remainingSessions > 0)
  );
}

/**
 * BR26: ưu tiên gói ACTIVE trước SCHEDULED (khớp BookingService.resolveGroupSubscriptionForBooking),
 * sau đó chọn gói hết hạn sớm nhất. FE chỉ dự kiến; BE chọn dưới khóa và trả subscriptionId thực tế.
 */
export function pickSubscription(
  subscriptions: BookingSubscription[],
  session: BookingSession,
): BookingSubscription | undefined {
  const statusRank = (status: SubscriptionStatus) => (status === SubscriptionStatus.ACTIVE ? 0 : 1);
  return subscriptions
    .filter((subscription) => eligibleSubscription(subscription, session))
    .sort(
      (a, b) =>
        statusRank(a.status) - statusRank(b.status) ||
        a.endDate.localeCompare(b.endDate) ||
        a.id - b.id,
    )[0];
}

/** Giải thích vì sao không có gói nào dùng được cho buổi đang chọn. */
export function missingSubscriptionReason(
  subscriptions: BookingSubscription[],
  session: BookingSession,
): string {
  const coversDay = subscriptions.filter(
    (item) => item.startDate <= session.sessionDate && session.sessionDate <= item.endDate,
  );
  const covers = coversDay.filter((item) => !isPtPackage(item.packageType));
  if (covers.length === 0 && coversDay.length > 0) {
    return 'Gói PT 1-1 chỉ dùng để đặt buổi với huấn luyện viên, không dùng cho lớp nhóm.';
  }
  if (
    covers.some(
      (item) =>
        item.status === SubscriptionStatus.ACTIVE || item.status === SubscriptionStatus.SCHEDULED,
    )
  ) {
    return 'Gói đang dùng đã hết số buổi. Gia hạn gói để đặt tiếp.';
  }
  if (covers.some((item) => item.status === SubscriptionStatus.PENDING_PAYMENT)) {
    return 'Gói tập đang chờ thanh toán. Thanh toán xong mới đặt được buổi này.';
  }
  const upcomingScheduled = subscriptions
    .filter(
      (item) =>
        !isPtPackage(item.packageType) &&
        item.status === SubscriptionStatus.SCHEDULED &&
        item.startDate > session.sessionDate,
    )
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.id - b.id)[0];
  if (upcomingScheduled) {
    return `${upcomingScheduled.membershipPackageName} bắt đầu từ ${formatLocalDate(upcomingScheduled.startDate)}. Từ ngày đó mới đặt được buổi này.`;
  }
  return 'Không có gói tập còn hiệu lực vào ngày diễn ra buổi học.';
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
