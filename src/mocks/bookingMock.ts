import {
  AccountStatus,
  BookingCreditStatus,
  BookingStatus,
  ClassSessionStatus,
} from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import {
  bookingIssue,
  canCancelBooking,
  eligibleSubscription,
  shiftDay,
  sessionTimeVN,
  validDateKey,
} from '@/features/booking/bookingRules';
import type {
  BookingMember,
  BookingRecord,
  BookingSession,
  BookingSubscription,
  CreateBookingRequest,
} from '@/features/booking/types';
import { mockListSubscriptionsForMember, mockSearchMembers } from '@/mocks/membershipsMock';

const slots = [
  {
    name: 'Yoga cân bằng',
    discipline: 'Yoga',
    room: 'Studio 1',
    coach: 'Trần Mai Anh',
    start: '09:00:00',
    end: '10:00:00',
    capacity: 12,
    occupied: 4,
  },
  {
    name: 'Pilates cơ bản',
    discipline: 'Pilates',
    room: 'Studio 2',
    coach: 'Lê Minh Thư',
    start: '09:30:00',
    end: '10:30:00',
    capacity: 10,
    occupied: 2,
  },
  {
    name: 'Boxing kỹ thuật',
    discipline: 'Boxing',
    room: 'Phòng B',
    coach: 'Phạm Quốc Huy',
    start: '18:00:00',
    end: '19:00:00',
    capacity: 16,
    occupied: 16,
  },
];
let nextId = 1;
let bookings: BookingRecord[] = [];

export function resetBookingMock() {
  nextId = 1;
  bookings = [];
}

function success<T>(data: T): ApiResponse<T> {
  return { code: 200, message: 'Thành công (mô phỏng)', data };
}

function makeSession(day: string, slotIndex: number): BookingSession {
  const slot = slots[slotIndex]!;
  const id = Number(day.replaceAll('-', '')) * 10 + slotIndex;
  const count =
    bookings.filter(
      (booking) => booking.classSessionId === id && booking.status === BookingStatus.CONFIRMED,
    ).length + slot.occupied;
  return {
    id,
    sportClassId: slotIndex + 1,
    sportClassName: slot.name,
    disciplineName: slot.discipline,
    coachName: slot.coach,
    substituteCoachName: null,
    roomName: slot.room,
    sessionDate: day,
    startTime: slot.start,
    endTime: slot.end,
    capacity: slot.capacity,
    currentBookings: count,
    availableSpots: slot.capacity - count,
    status:
      sessionTimeVN(day, slot.end) <= Date.now()
        ? ClassSessionStatus.COMPLETED
        : ClassSessionStatus.SCHEDULED,
  };
}

export function mockBookingWeek(week: string): ApiResponse<BookingSession[]> {
  return success(
    Array.from({ length: 7 }, (_, offset) => {
      const day = shiftDay(week, offset);
      return slots.map((_, index) => makeSession(day, index));
    }).flat(),
  );
}

export function mockBookingSession(id: number): ApiResponse<BookingSession> {
  const [match, year, month, day, slot] = String(id).match(/^(\d{4})(\d{2})(\d{2})([0-2])$/) ?? [];
  const date = [year, month, day].join('-');
  if (!match || !validDateKey(date)) throw new ApiClientError(404, 'Không tìm thấy buổi học.');
  return success(makeSession(date, Number(slot)));
}

export async function mockBookingMembers(keyword: string): Promise<ApiResponse<BookingMember[]>> {
  const { data } = await mockSearchMembers(keyword);
  return success(data.filter((member) => member.accountStatus === AccountStatus.ACTIVE));
}

export function mockBookingsForMember(memberId: number): ApiResponse<BookingRecord[]> {
  return success(bookings.filter((booking) => booking.memberId === memberId));
}

function creditsUsed(memberId: number, subscriptionId: number) {
  return bookings.filter(
    (booking) =>
      booking.memberId === memberId &&
      booking.subscriptionId === subscriptionId &&
      booking.creditStatus === BookingCreditStatus.DEDUCTED,
  ).length;
}

export async function mockBookingSubscriptions(
  memberId: number,
): Promise<ApiResponse<BookingSubscription[]>> {
  const { data } = await mockListSubscriptionsForMember(memberId);
  return success(
    data.map((subscription) => ({
      ...subscription,
      remainingSessions:
        subscription.remainingSessions === null
          ? null
          : Math.max(0, subscription.remainingSessions - creditsUsed(memberId, subscription.id)),
    })),
  );
}

export async function mockCreateBooking(
  member: BookingMember,
  request: CreateBookingRequest,
): Promise<ApiResponse<BookingRecord>> {
  const { data } = await mockListSubscriptionsForMember(member.id);
  const subscription = data.find((item) => item.id === request.subscriptionId);
  // Re-read the mutable ledger after the last await so competing mock requests use the same state.
  const session = mockBookingSession(request.classSessionId).data;
  const issue = bookingIssue(session, mockBookingsForMember(member.id).data);
  if (issue) throw new ApiClientError(409, issue);
  const used = creditsUsed(member.id, request.subscriptionId);
  if (
    !subscription ||
    !eligibleSubscription(subscription, session) ||
    (subscription.remainingSessions !== null && subscription.remainingSessions <= used)
  ) {
    throw new ApiClientError(409, 'Gói tập không hợp lệ cho buổi này hoặc đã hết số buổi.');
  }
  const booking: BookingRecord = {
    id: nextId++,
    classSessionId: session.id,
    className: session.sportClassName,
    sessionDate: session.sessionDate,
    startTime: session.startTime,
    endTime: session.endTime,
    memberId: member.id,
    memberName: member.fullName,
    subscriptionId: subscription.id,
    status: BookingStatus.CONFIRMED,
    creditStatus:
      subscription.remainingSessions === null
        ? BookingCreditStatus.NOT_APPLICABLE
        : BookingCreditStatus.DEDUCTED,
    bookedAt: new Date().toISOString(),
    cancelledAt: null,
    cancellationReason: null,
  };
  bookings.unshift(booking);
  return success(booking);
}

export function mockCancelBooking(
  memberId: number,
  id: number,
  reason?: string,
): ApiResponse<BookingRecord> {
  const booking = bookings.find((item) => item.id === id && item.memberId === memberId);
  if (!booking) throw new ApiClientError(404, 'Không tìm thấy chỗ đã đặt.');
  if (!canCancelBooking(booking)) throw new ApiClientError(409, 'Chỗ đã hủy hoặc đã quá hạn hủy.');
  const cancelled: BookingRecord = {
    ...booking,
    status: BookingStatus.CANCELLED,
    cancelledAt: new Date().toISOString(),
    cancellationReason: reason ?? null,
    creditStatus:
      booking.creditStatus === BookingCreditStatus.DEDUCTED
        ? BookingCreditStatus.REFUNDED
        : booking.creditStatus,
  };
  bookings = bookings.map((item) => (item.id === id ? cancelled : item));
  return success(cancelled);
}
