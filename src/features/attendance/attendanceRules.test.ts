import { expect, it } from 'vitest';
import { AttendanceStatus, BookingStatus, ClassSessionStatus } from '@/shared/constants/enums';
import { countPerWeek } from '@/shared/utils/week';
import {
  buildHistory,
  canCheckIn,
  checkInClosedReason,
} from '@/features/attendance/attendanceRules';
import type {
  AttendanceBooking,
  AttendanceRecord,
  AttendanceSession,
} from '@/features/attendance/types';

const session: AttendanceSession = {
  id: 1,
  sportClassName: 'Yoga',
  coachName: 'HLV A',
  substituteCoachName: null,
  roomName: 'Studio A',
  sessionDate: '2026-12-11',
  startTime: '07:00:00',
  endTime: '08:00:00',
  capacity: 10,
  currentBookings: 2,
  status: ClassSessionStatus.SCHEDULED,
};
const booking: AttendanceBooking = {
  id: 9,
  classSessionId: 1,
  className: 'Yoga',
  sessionDate: '2026-12-11',
  startTime: '07:00:00',
  endTime: '08:00:00',
  memberId: 4,
  memberName: 'Hội viên A',
  status: BookingStatus.CONFIRMED,
};
const record: AttendanceRecord = {
  id: 5,
  classSessionId: 1,
  sessionDate: '2026-12-11',
  startTime: '07:00:00',
  memberId: 4,
  memberName: 'Hội viên A',
  status: AttendanceStatus.PRESENT,
  checkedAt: '2026-12-11T00:01:00Z',
};
const afterClass = Date.parse('2026-12-11T09:00:00+07:00');

it('BR10: chỉ mở điểm danh đúng ngày và buổi còn SCHEDULED', () => {
  expect(canCheckIn(session, '2026-12-11')).toBe(true);
  expect(canCheckIn(session, '2026-12-10')).toBe(false);
  expect(canCheckIn({ ...session, status: ClassSessionStatus.CANCELLED }, '2026-12-11')).toBe(
    false,
  );
  expect(checkInClosedReason(session, '2026-12-10')).toMatch(/Chưa tới ngày/);
  expect(checkInClosedReason(session, '2026-12-12')).toMatch(/Đã qua ngày/);
});

it('ghép tên lớp từ chỗ đã đặt và không trùng dòng', () => {
  expect(buildHistory([record], [booking], afterClass)).toEqual([
    expect.objectContaining({ className: 'Yoga', status: AttendanceStatus.PRESENT }),
  ]);
});

it('buổi đã qua không có bản ghi là "chưa ghi nhận", không tự tính vắng', () => {
  expect(buildHistory([], [booking], afterClass)[0]).toMatchObject({ status: null });
  expect(buildHistory([], [booking], afterClass - 3 * 60 * 60 * 1000)).toEqual([]);
  expect(buildHistory([], [{ ...booking, status: BookingStatus.CANCELLED }], afterClass)).toEqual(
    [],
  );
});

it('đếm theo tuần từ Thứ 2 tới Chủ nhật', () => {
  const weeks = countPerWeek(['2026-12-06', '2026-12-07', '2026-12-13'], '2026-12-11', 2);
  expect(weeks).toEqual([
    { weekStart: '2026-11-30', count: 1 },
    { weekStart: '2026-12-07', count: 2 },
  ]);
});
