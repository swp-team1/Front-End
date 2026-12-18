import { expect, it } from 'vitest';
import {
  BookingCreditStatus,
  BookingStatus,
  ClassSessionStatus,
  PackageType,
  SubscriptionStatus,
} from '@/shared/constants/enums';
import {
  bookingIssue,
  canCancelBooking,
  eligibleSubscription,
  missingSubscriptionReason,
  pickSubscription,
  sessionTimeVN,
} from '@/features/booking/bookingRules';
import type { BookingRecord, BookingSession, BookingSubscription } from '@/features/booking/types';

const session: BookingSession = {
  id: 33,
  sportClassId: 9,
  sportClassName: 'Yoga',
  disciplineName: 'Yoga',
  coachName: 'HLV A',
  substituteCoachName: null,
  roomName: 'Studio 1',
  sessionDate: '2026-12-11',
  startTime: '09:00:00',
  endTime: '10:00:00',
  availableSpots: 1,
  currentBookings: 9,
  capacity: 10,
  status: ClassSessionStatus.SCHEDULED,
};
const booking: BookingRecord = {
  id: 10,
  classSessionId: 34,
  className: 'Pilates',
  sessionDate: session.sessionDate,
  startTime: '09:30:00',
  endTime: '10:30:00',
  memberId: 4,
  memberName: 'Hội viên A',
  subscriptionId: 8,
  status: BookingStatus.CONFIRMED,
  creditStatus: BookingCreditStatus.DEDUCTED,
  bookedAt: '2026-12-09T00:00:00Z',
  cancelledAt: null,
  cancellationReason: null,
};
const subscription: BookingSubscription = {
  id: 8,
  membershipPackageName: 'Gói tháng',
  status: SubscriptionStatus.ACTIVE,
  startDate: session.sessionDate,
  endDate: session.sessionDate,
  remainingSessions: 1,
};

it('BR07 cho phép đúng 12h theo giờ VN và chặn muộn hơn 1ms', () => {
  const cutoff = Date.parse('2026-12-10T14:00:00Z');
  const item = { ...booking, startTime: '09:00' };
  expect(sessionTimeVN(item.sessionDate, item.startTime)).toBe(Date.parse('2026-12-11T02:00:00Z'));
  expect(canCancelBooking(item, cutoff)).toBe(true);
  expect(canCancelBooking(item, cutoff + 1)).toBe(false);
  expect(canCancelBooking({ ...item, status: BookingStatus.CANCELLED }, cutoff)).toBe(false);
  expect(canCancelBooking({ ...item, sessionDate: '2026-02-30' }, cutoff)).toBe(false);
});

it('kiểm tra ngày hiệu lực, trạng thái gói ACTIVE/SCHEDULED, hết lượt và gói không giới hạn', () => {
  expect(eligibleSubscription(subscription, session)).toBe(true);
  expect(eligibleSubscription({ ...subscription, remainingSessions: null }, session)).toBe(true);
  expect(eligibleSubscription({ ...subscription, remainingSessions: 0 }, session)).toBe(false);
  expect(
    eligibleSubscription({ ...subscription, status: SubscriptionStatus.SCHEDULED }, session),
  ).toBe(true);
  expect(
    eligibleSubscription(
      { ...subscription, status: SubscriptionStatus.SCHEDULED, remainingSessions: 0 },
      session,
    ),
  ).toBe(false);
  expect(
    eligibleSubscription({ ...subscription, status: SubscriptionStatus.PENDING_PAYMENT }, session),
  ).toBe(false);
  expect(eligibleSubscription({ ...subscription, endDate: '2026-12-10' }, session)).toBe(false);
  expect(eligibleSubscription({ ...subscription, startDate: '2026-12-12' }, session)).toBe(false);
});

it('BR26 ưu tiên gói ACTIVE trước SCHEDULED, cùng trạng thái chọn gói hết hạn sớm nhất', () => {
  const late = { ...subscription, id: 1, endDate: '2027-03-01', remainingSessions: null };
  const soon = { ...subscription, id: 2, endDate: '2026-12-20', remainingSessions: 3 };
  const soonSameEndHigherId = { ...subscription, id: 9, endDate: '2026-12-20', remainingSessions: 5 };
  const soonest = { ...subscription, id: 3, endDate: '2026-12-15', remainingSessions: 0 };
  const scheduledEarlier = {
    ...subscription,
    id: 4,
    status: SubscriptionStatus.SCHEDULED,
    endDate: '2026-12-12',
    remainingSessions: 5,
  };
  expect(
    pickSubscription([scheduledEarlier, late, soonSameEndHigherId, soon, soonest], session)?.id,
  ).toBe(2);
  expect(pickSubscription([scheduledEarlier, soonest], session)?.id).toBe(4);
  expect(pickSubscription([soonest], session)).toBeUndefined();
});

it('PT01 không dùng gói PT 1-1 để đặt lớp nhóm, kể cả khi gói PT hết hạn sớm hơn', () => {
  const pt = {
    ...subscription,
    id: 7,
    endDate: '2026-12-12',
    packageType: PackageType.PERSONAL_TRAINING,
  };
  const group = { ...subscription, id: 8, packageType: PackageType.GROUP_CLASS };
  expect(eligibleSubscription(pt, session)).toBe(false);
  expect(pickSubscription([pt, group], session)?.id).toBe(8);
  expect(pickSubscription([pt], session)).toBeUndefined();
  // BE cũ không trả packageType: coi là gói nhóm.
  expect(eligibleSubscription({ ...subscription, packageType: undefined }, session)).toBe(true);
  expect(missingSubscriptionReason([pt], session)).toMatch(/Gói PT 1-1 chỉ dùng/);
});

it('nói rõ vì sao không có gói dùng được', () => {
  const futureRenewal = {
    ...subscription,
    status: SubscriptionStatus.SCHEDULED,
    startDate: '2026-12-15',
    endDate: '2027-01-15',
  };
  expect(missingSubscriptionReason([{ ...subscription, remainingSessions: 0 }], session)).toMatch(
    /hết số buổi/,
  );
  expect(
    missingSubscriptionReason(
      [{ ...subscription, status: SubscriptionStatus.SCHEDULED, remainingSessions: 0 }],
      session,
    ),
  ).toMatch(/hết số buổi/);
  expect(missingSubscriptionReason([futureRenewal], session)).toMatch(/bắt đầu từ 15\/12\/2026/);
  expect(
    missingSubscriptionReason(
      [{ ...subscription, status: SubscriptionStatus.PENDING_PAYMENT }],
      session,
    ),
  ).toMatch(/chờ thanh toán/);
  expect(missingSubscriptionReason([], session)).toMatch(/Không có gói tập/);
});

it('phân biệt trùng buổi, chồng giờ, giáp mép và chỗ đã hủy', () => {
  const now = Date.parse('2026-12-10T00:00:00Z');
  expect(bookingIssue(session, [booking], now)).toMatch(/trùng giờ/);
  expect(bookingIssue(session, [{ ...booking, classSessionId: 33 }], now)).toMatch(/đã đặt buổi/);
  expect(bookingIssue(session, [{ ...booking, startTime: '10:00' }], now)).toBeNull();
  expect(bookingIssue(session, [{ ...booking, status: BookingStatus.CANCELLED }], now)).toBeNull();
  expect(bookingIssue({ ...session, availableSpots: 0 }, [], now)).toMatch(/hết chỗ/);
  expect(bookingIssue({ ...session, status: ClassSessionStatus.CANCELLED }, [], now)).toMatch(
    /không còn mở/,
  );
  expect(bookingIssue(session, [], Date.parse('2026-12-11T02:00:00Z'))).toMatch(/đã bắt đầu/);
});
