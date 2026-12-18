import {
  PtBookingStatus,
  PtCreditStatus,
  SubscriptionStatus,
  UserRole,
} from '@/shared/constants/enums';
import { isPtPackage } from '@/shared/utils/packageType';
import { vietnamTime } from '@/shared/utils/week';
import type { PtBooking, PtSubscription } from '@/features/pt/types';

const HOUR_MS = 60 * 60 * 1000;
/** PT08: hội viên, lễ tân chỉ hủy được khi còn ít nhất 12 giờ (app.pt.cancel-cutoff-hours của BE). */
export const PT_CANCEL_CUTOFF_MS = 12 * HOUR_MS;
/** PT15: thời lượng mặc định khi gói chưa lưu thời lượng. */
export const PT_DEFAULT_DURATION = 60;

export const PT_STATUS: Record<
  PtBookingStatus,
  { label: string; tone: 'info' | 'success' | 'danger' | 'neutral' }
> = {
  CONFIRMED: { label: 'Đã xác nhận', tone: 'info' },
  COMPLETED: { label: 'Đã tập', tone: 'success' },
  NO_SHOW: { label: 'Vắng mặt', tone: 'danger' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
};

export const PT_CREDIT: Record<PtCreditStatus, string> = {
  DEDUCTED: 'Đã trừ 1 buổi',
  REFUNDED: 'Đã hoàn 1 buổi',
  FORFEITED: 'Mất 1 buổi do vắng',
};

export const ptStart = (b: Pick<PtBooking, 'bookingDate' | 'startTime'>) =>
  vietnamTime(b.bookingDate, b.startTime);
export const ptEnd = (b: Pick<PtBooking, 'bookingDate' | 'endTime'>) =>
  vietnamTime(b.bookingDate, b.endTime);

/**
 * Quyền hủy theo PtBookingService.cancel:
 * - Hội viên, lễ tân: chỉ khi còn ít nhất 12 giờ trước giờ bắt đầu (PT08).
 * - HLV, quản lý: trước khi buổi kết thúc, luôn hoàn buổi (PT09).
 */
export function canCancelPt(role: UserRole, booking: PtBooking, now = Date.now()): boolean {
  if (booking.status !== PtBookingStatus.CONFIRMED) return false;
  if (role === UserRole.COACH || role === UserRole.MANAGER) return now < ptEnd(booking);
  return ptStart(booking) - now >= PT_CANCEL_CUTOFF_MS;
}

/** PT11: HLV, quản lý ghi kết quả khi buổi đã bắt đầu. Vắng mặt thì hội viên mất buổi. */
export function canMarkPt(role: UserRole, booking: PtBooking, now = Date.now()): boolean {
  return (
    (role === UserRole.COACH || role === UserRole.MANAGER) &&
    booking.status === PtBookingStatus.CONFIRMED &&
    now >= ptStart(booking)
  );
}

/** Lý do không hủy được, để hiện cạnh lịch hẹn thay vì ẩn nút không giải thích. */
export function cancelBlockedReason(
  role: UserRole,
  booking: PtBooking,
  now = Date.now(),
): string | null {
  if (booking.status !== PtBookingStatus.CONFIRMED || canCancelPt(role, booking, now)) return null;
  if (role === UserRole.COACH || role === UserRole.MANAGER) return null;
  return now < ptStart(booking) ? 'Còn dưới 12 giờ, liên hệ HLV hoặc quản lý để hủy.' : null;
}

/**
 * PT01–PT05: gói dùng được để đặt PT là gói PT đã thanh toán (đang dùng hoặc đã xếp lịch)
 * và còn buổi. Gói PT bắt buộc có số buổi nên remainingSessions null coi như không dùng được.
 */
export function usablePtSubscriptions(
  subscriptions: PtSubscription[],
  todayKey: string,
): PtSubscription[] {
  return subscriptions
    .filter(
      (item) =>
        isPtPackage(item.packageType) &&
        item.endDate >= todayKey &&
        (item.status === SubscriptionStatus.ACTIVE ||
          item.status === SubscriptionStatus.SCHEDULED) &&
        item.remainingSessions !== null &&
        item.remainingSessions > 0,
    )
    .sort((a, b) => a.endDate.localeCompare(b.endDate) || a.id - b.id);
}

/** Ngày đầu tiên đặt được cho gói: không trước hôm nay, không trước ngày gói bắt đầu. */
export function firstBookableDate(subscription: PtSubscription, todayKey: string): string {
  return subscription.startDate > todayKey ? subscription.startDate : todayKey;
}

/**
 * PT16 nhóm đã chốt: giờ bắt đầu ở phút 00 hoặc 30. BE chia lưới 15 phút nên FE chỉ hiện
 * các giờ tròn và rưỡi trong danh sách BE trả về, không tự tạo giờ mới.
 */
export function onTeamGrid(time: string): boolean {
  const minute = time.slice(3, 5);
  return minute === '00' || minute === '30';
}

/** Đổi "HH:mm" của ô nhập sang "HH:mm:ss" như BE nhận. */
export const toApiTime = (value: string) => (value.length === 5 ? `${value}:00` : value);

/** BE trả câu tiếng Anh; đây là bản dịch theo đúng câu trong PtBookingService và PtAvailabilityService. */
export const PT_ERRORS: Record<string, string> = {
  'Only confirmed PT bookings can be cancelled': 'Chỉ hủy được lịch hẹn đang xác nhận.',
  'A PT session cannot be cancelled after it has ended; mark it COMPLETED or NO_SHOW':
    'Buổi đã kết thúc, hãy ghi kết quả thay vì hủy.',
  'PT bookings can only be cancelled at least 12h before the start':
    'Chỉ hủy được khi còn ít nhất 12 giờ trước giờ tập.',
  'Status must be COMPLETED or NO_SHOW': 'Chỉ ghi được Đã tập hoặc Vắng mặt.',
  'Only the coach or a manager can update PT status':
    'Chỉ HLV phụ trách hoặc quản lý được ghi kết quả.',
  'Only confirmed PT bookings can be updated': 'Lịch hẹn này đã có kết quả hoặc đã hủy.',
  'PT session has not started yet': 'Buổi tập chưa bắt đầu.',
  'toDate must be on or after fromDate': 'Ngày kết thúc phải sau ngày bắt đầu.',
  'Active coach not found': 'Không tìm thấy HLV đang hoạt động.',
  'Subscription is not a personal training package': 'Gói đã chọn không phải gói PT 1-1.',
  'Subscription is not a PT package': 'Gói đã chọn không phải gói PT 1-1.',
  'Subscription is not paid and active': 'Gói PT chưa thanh toán hoặc chưa hiệu lực.',
  'Subscription has no remaining sessions': 'Gói PT đã hết buổi.',
  'Subscription is not valid on the booking date': 'Ngày đã chọn nằm ngoài thời hạn gói.',
  'startTime must be aligned to 15-minute steps': 'Giờ bắt đầu không hợp lệ.',
  'Session must end before midnight': 'Buổi tập phải kết thúc trước 24:00.',
  'PT session start time must be in the future': 'Giờ này đã qua, hãy chọn giờ khác.',
  "Requested time is outside the coach's availability": 'HLV không rảnh vào giờ này.',
  'Coach is not free at the requested time': 'HLV vừa có lịch khác vào giờ này. Chọn giờ khác.',
  'Member already has another booking at this time': 'Hội viên đã có lịch khác trùng giờ này.',
  'Member and coach must be different users': 'Hội viên và HLV phải là hai người khác nhau.',
  'Source date has no availability to copy': 'Ngày nguồn chưa có khung giờ nào để sao chép.',
  'Cancel the confirmed PT appointments in this window before removing it':
    'Khung giờ còn lịch hẹn đã xác nhận. Hủy lịch hẹn trước rồi mới xóa.',
  'Availability overlaps an existing window': 'Khung giờ trùng với khung đã có.',
  'Availability date must not be in the past': 'Không thêm khung giờ cho ngày đã qua.',
  'Availability window must not be in the past':
    'Khung giờ đã qua. Chọn khung giờ kết thúc sau thời điểm hiện tại.',
  'endTime must be after startTime': 'Giờ kết thúc phải sau giờ bắt đầu.',
  'Times must be aligned to 15-minute steps': 'Giờ phải theo bước 15 phút.',
  'Coaches can only manage their own availability': 'HLV chỉ sửa được lịch rảnh của mình.',
  'coachId is required': 'Chưa chọn HLV.',
  'Subscription not found': 'Không tìm thấy gói PT này.',
  'PT booking not found': 'Không tìm thấy lịch hẹn này.',
  'Availability not found': 'Khung giờ này không còn.',
  'Member not found': 'Không tìm thấy hội viên.',
  'User not found': 'Không tìm thấy tài khoản.',
};
