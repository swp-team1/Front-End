import { BookingStatus, ClassSessionStatus } from '@/shared/constants/enums';
import { vietnamTime } from '@/shared/utils/week';
import type {
  AttendanceBooking,
  AttendanceHistoryRow,
  AttendanceRecord,
  AttendanceSession,
} from '@/features/attendance/types';

/** BR10: chỉ điểm danh đúng ngày diễn ra và buổi chưa bị hủy hoặc kết thúc. */
export function canCheckIn(session: AttendanceSession, todayKey: string): boolean {
  return session.status === ClassSessionStatus.SCHEDULED && session.sessionDate === todayKey;
}

export function checkInClosedReason(session: AttendanceSession, todayKey: string): string {
  if (session.status === ClassSessionStatus.CANCELLED) return 'Buổi học đã bị hủy.';
  if (session.status === ClassSessionStatus.COMPLETED) return 'Buổi học đã kết thúc.';
  return session.sessionDate > todayKey
    ? 'Chưa tới ngày học. Điểm danh mở vào đúng ngày diễn ra.'
    : 'Đã qua ngày học nên không ghi thêm được.';
}

/** Câu từ chối của AttendanceService (BE) → tiếng Việt. */
export const ATTENDANCE_ERRORS: Record<string, string> = {
  'Check-in is only available on a scheduled session date':
    'Chỉ điểm danh được trong ngày diễn ra buổi học.',
  'Member has no confirmed booking for this session': 'Hội viên này chưa đặt chỗ buổi học.',
  'Attendance has already been recorded': 'Hội viên này đã được điểm danh.',
  'Member not found': 'Không có hội viên nào mang mã này.',
  'You cannot manage attendance for this session': 'Bạn không phụ trách buổi học này.',
  'You cannot view students of this session': 'Bạn không phụ trách buổi học này.',
  'Attendance status is required': 'Chưa chọn có mặt hay vắng.',
};

/**
 * AttendanceResponse không có tên lớp nên ghép với /bookings/me theo classSessionId.
 * Buổi đã đặt, đã qua giờ mà không có bản ghi thì để "chưa ghi nhận", không tự suy ra là vắng.
 */
export function buildHistory(
  records: AttendanceRecord[],
  bookings: AttendanceBooking[],
  now: number,
): AttendanceHistoryRow[] {
  const classNames = new Map(bookings.map((item) => [item.classSessionId, item.className]));
  const recorded = new Set(records.map((item) => item.classSessionId));
  const unrecorded = bookings.filter(
    (item) =>
      item.status === BookingStatus.CONFIRMED &&
      !recorded.has(item.classSessionId) &&
      vietnamTime(item.sessionDate, item.endTime) <= now,
  );
  return [
    ...records.map((item) => ({
      classSessionId: item.classSessionId,
      className: classNames.get(item.classSessionId) ?? null,
      sessionDate: item.sessionDate,
      startTime: item.startTime,
      status: item.status,
      checkedAt: item.checkedAt,
    })),
    ...unrecorded.map((item) => ({
      classSessionId: item.classSessionId,
      className: item.className,
      sessionDate: item.sessionDate,
      startTime: item.startTime,
      status: null,
      checkedAt: null,
    })),
  ].sort((a, b) => (b.sessionDate + b.startTime).localeCompare(a.sessionDate + a.startTime));
}
