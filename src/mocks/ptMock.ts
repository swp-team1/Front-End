import {
  PackageType,
  PtBookingStatus,
  PtCreditStatus,
  SubscriptionStatus,
  UserRole,
} from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import { toDateKeyVN } from '@/shared/utils/format';
import { addDaysToDateKey, vietnamTime } from '@/shared/utils/week';
import type {
  PtAvailability,
  PtAvailabilityCopyRequest,
  PtAvailabilityRequest,
  PtBooking,
  PtBookingFilters,
  PtBookingRequest,
  PtCoach,
  PtSubscription,
  PtUserOption,
} from '@/features/pt/types';

// Dữ liệu giả cho trang PT. Điều kiện và câu lỗi chép theo PtBookingService, PtAvailabilityService (BE 2f18c53).
// Khác BE: mock không xét lịch dạy lớp nhóm của HLV khi tính giờ trống.

const success = <T>(data: T): ApiResponse<T> => ({ code: 200, message: 'Success', data });
const wait = () => new Promise((resolve) => setTimeout(resolve, 120));
const GRID = 15;
const CUTOFF_MS = 12 * 60 * 60 * 1000;

const COACHES: PtCoach[] = [
  {
    coachId: 2,
    fullName: 'Trần Hoàng Huấn',
    specialization: 'Sức mạnh, giảm mỡ',
    bio: 'Tám năm huấn luyện tạ tự do và kỹ thuật squat, deadlift.',
  },
  {
    coachId: 5,
    fullName: 'Đỗ Minh Khôi',
    specialization: 'Phục hồi sau chấn thương',
    bio: 'Bài tập vai, gối và lưng dưới cho người mới quay lại tập.',
  },
];

const USERS: (PtUserOption & { role: UserRole })[] = [
  {
    id: 4,
    fullName: 'Phạm Văn Học Viên',
    email: 'member@sportcore.vn',
    phone: '0901000004',
    role: UserRole.MEMBER,
  },
  {
    id: 101,
    fullName: 'Nguyễn Thảo Linh',
    email: 'linh@example.com',
    phone: '0901000101',
    role: UserRole.MEMBER,
  },
  {
    id: 102,
    fullName: 'Trần Minh Khang',
    email: 'khang@example.com',
    phone: null,
    role: UserRole.MEMBER,
  },
  {
    id: 2,
    fullName: 'Trần Hoàng Huấn',
    email: 'coach@sportcore.vn',
    phone: null,
    role: UserRole.COACH,
  },
  {
    id: 5,
    fullName: 'Đỗ Minh Khôi',
    email: 'khoi@sportcore.vn',
    phone: null,
    role: UserRole.COACH,
  },
];

type MockSubscription = PtSubscription & { sessionLimit: number };

let availabilities: PtAvailability[] = [];
let bookings: PtBooking[] = [];
let subscriptions: MockSubscription[] = [];
let nextId = 1;

const today = () => toDateKeyVN();
const coachName = (id: number) => COACHES.find((c) => c.coachId === id)?.fullName ?? `HLV #${id}`;
const userName = (id: number) => USERS.find((u) => u.id === id)?.fullName ?? `Hội viên #${id}`;
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const clock = (total: number) =>
  `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}:00`;
const overlaps = (aStart: string, aEnd: string, bStart: string, bEnd: string) =>
  minutes(aStart) < minutes(bEnd) && minutes(bStart) < minutes(aEnd);

function window(coachId: number, date: string, start: string, end: string): PtAvailability {
  return {
    id: nextId++,
    coachId,
    coachName: coachName(coachId),
    availableDate: date,
    startTime: start,
    endTime: end,
  };
}

function booking(
  memberId: number,
  coachId: number,
  subscriptionId: number,
  date: string,
  start: string,
  status: PtBookingStatus,
): PtBooking {
  const credit =
    status === PtBookingStatus.CANCELLED
      ? PtCreditStatus.REFUNDED
      : status === PtBookingStatus.NO_SHOW
        ? PtCreditStatus.FORFEITED
        : PtCreditStatus.DEDUCTED;
  return {
    id: nextId++,
    memberId,
    memberName: userName(memberId),
    coachId,
    coachName: coachName(coachId),
    subscriptionId,
    bookingDate: date,
    startTime: start,
    endTime: clock(minutes(start) + 60),
    status,
    creditStatus: credit,
    bookedAt: new Date(vietnamTime(addDaysToDateKey(date, -2), '09:00')).toISOString(),
    completedAt:
      status === PtBookingStatus.COMPLETED
        ? new Date(vietnamTime(date, start)).toISOString()
        : null,
    cancelledAt:
      status === PtBookingStatus.CANCELLED
        ? new Date(vietnamTime(addDaysToDateKey(date, -1), '20:00')).toISOString()
        : null,
    cancellationReason: status === PtBookingStatus.CANCELLED ? 'Bận việc gia đình' : null,
    notes: null,
  };
}

export function resetPtMock() {
  nextId = 1;
  const day = today();
  availabilities = [];
  for (let offset = -7; offset < 21; offset += 1) {
    const date = addDaysToDateKey(day, offset);
    availabilities.push(
      window(2, date, '06:00:00', '09:00:00'),
      window(2, date, '17:00:00', '20:00:00'),
    );
    availabilities.push(window(5, date, '08:00:00', '11:00:00'));
  }
  subscriptions = [
    {
      id: 901,
      memberId: 4,
      membershipPackageName: 'PT 1-1 · 10 buổi',
      status: SubscriptionStatus.ACTIVE,
      startDate: addDaysToDateKey(day, -10),
      endDate: addDaysToDateKey(day, 50),
      remainingSessions: 6,
      sessionLimit: 10,
      packageType: PackageType.PERSONAL_TRAINING,
      sessionDurationMinutes: 60,
    },
    {
      id: 902,
      memberId: 4,
      membershipPackageName: 'Gói tháng không giới hạn',
      status: SubscriptionStatus.ACTIVE,
      startDate: addDaysToDateKey(day, -5),
      endDate: addDaysToDateKey(day, 25),
      remainingSessions: null,
      sessionLimit: 0,
      packageType: PackageType.GROUP_CLASS,
      sessionDurationMinutes: null,
    },
    {
      id: 903,
      memberId: 101,
      membershipPackageName: 'PT 1-1 · 5 buổi 45 phút',
      status: SubscriptionStatus.ACTIVE,
      startDate: addDaysToDateKey(day, -3),
      endDate: addDaysToDateKey(day, 30),
      remainingSessions: 2,
      sessionLimit: 5,
      packageType: PackageType.PERSONAL_TRAINING,
      sessionDurationMinutes: 45,
    },
  ];
  bookings = [
    booking(4, 2, 901, addDaysToDateKey(day, 2), '06:00:00', PtBookingStatus.CONFIRMED),
    booking(4, 2, 901, addDaysToDateKey(day, -3), '17:00:00', PtBookingStatus.COMPLETED),
    booking(4, 5, 901, addDaysToDateKey(day, -6), '08:00:00', PtBookingStatus.CANCELLED),
    // Buổi hôm qua chưa ghi kết quả: HLV ghi Đã tập hoặc Vắng mặt.
    booking(101, 2, 903, addDaysToDateKey(day, -1), '17:00:00', PtBookingStatus.CONFIRMED),
  ];
}
resetPtMock();

export async function mockPtCoaches() {
  await wait();
  const day = today();
  return success(
    COACHES.filter((c) =>
      availabilities.some((a) => a.coachId === c.coachId && a.availableDate >= day),
    ),
  );
}

export async function mockPtUsers(role: UserRole, keyword: string) {
  await wait();
  const q = keyword.trim().toLowerCase();
  return success(
    USERS.filter(
      (u) =>
        u.role === role &&
        (!q ||
          u.fullName.toLowerCase().includes(q) ||
          u.email.includes(q) ||
          (u.phone ?? '').includes(q)),
    ).map(({ role: _role, ...user }) => user),
  );
}

export async function mockPtSubscriptions(memberId: number) {
  await wait();
  return success(
    subscriptions.filter((s) => s.memberId === memberId).map(({ sessionLimit: _limit, ...s }) => s),
  );
}

export async function mockListAvailabilities(filters: {
  coachId?: number;
  fromDate: string;
  toDate: string;
}) {
  await wait();
  return success(
    availabilities
      .filter(
        (a) =>
          (filters.coachId === undefined || a.coachId === filters.coachId) &&
          a.availableDate >= filters.fromDate &&
          a.availableDate <= filters.toDate,
      )
      .sort((a, b) => (a.availableDate + a.startTime).localeCompare(b.availableDate + b.startTime)),
  );
}

function validateWindow(date: string, start: string, end: string) {
  if (date < today()) throw new ApiClientError(400, 'Availability date must not be in the past');
  if (minutes(end) <= minutes(start))
    throw new ApiClientError(400, 'endTime must be after startTime');
  if (minutes(start) % GRID || minutes(end) % GRID) {
    throw new ApiClientError(400, 'Times must be aligned to 15-minute steps');
  }
}

export async function mockCreateAvailability(payload: PtAvailabilityRequest) {
  await wait();
  const coachId = payload.coachId ?? 2;
  validateWindow(payload.availableDate, payload.startTime, payload.endTime);
  const clash = availabilities.some(
    (a) =>
      a.coachId === coachId &&
      a.availableDate === payload.availableDate &&
      overlaps(a.startTime, a.endTime, payload.startTime, payload.endTime),
  );
  if (clash) throw new ApiClientError(409, 'Availability overlaps an existing window');
  const created = window(coachId, payload.availableDate, payload.startTime, payload.endTime);
  availabilities.push(created);
  return success(created);
}

export async function mockCopyAvailability(payload: PtAvailabilityCopyRequest) {
  await wait();
  const coachId = payload.coachId ?? 2;
  const source = availabilities.filter(
    (a) => a.coachId === coachId && a.availableDate === payload.sourceDate,
  );
  if (source.length === 0) throw new ApiClientError(400, 'Source date has no availability to copy');
  const created: PtAvailability[] = [];
  let skipped = 0;
  for (const date of new Set(payload.targetDates)) {
    for (const item of source) {
      const clash = availabilities.some(
        (a) =>
          a.coachId === coachId &&
          a.availableDate === date &&
          overlaps(a.startTime, a.endTime, item.startTime, item.endTime),
      );
      if (date < today() || date === payload.sourceDate || clash) {
        skipped += 1;
        continue;
      }
      const copy = window(coachId, date, item.startTime, item.endTime);
      availabilities.push(copy);
      created.push(copy);
    }
  }
  return success({ created, skipped });
}

export async function mockDeleteAvailability(id: number) {
  await wait();
  const target = availabilities.find((a) => a.id === id);
  if (!target) throw new ApiClientError(404, `Availability not found with identifier: ${id}`);
  const busy = bookings.some(
    (b) =>
      b.status === PtBookingStatus.CONFIRMED &&
      b.coachId === target.coachId &&
      b.bookingDate === target.availableDate &&
      overlaps(b.startTime, b.endTime, target.startTime, target.endTime),
  );
  if (busy) {
    throw new ApiClientError(
      409,
      'Cancel the confirmed PT appointments in this window before removing it',
    );
  }
  availabilities = availabilities.filter((a) => a.id !== id);
  return success(null);
}

const durationOf = (subscription: MockSubscription | undefined) =>
  subscription?.sessionDurationMinutes ?? 60;

function coachFree(coachId: number, date: string, start: string, end: string) {
  return !bookings.some(
    (b) =>
      b.status === PtBookingStatus.CONFIRMED &&
      b.coachId === coachId &&
      b.bookingDate === date &&
      overlaps(b.startTime, b.endTime, start, end),
  );
}

export async function mockPtSlots(coachId: number, date: string, subscriptionId: number) {
  await wait();
  const duration = durationOf(subscriptions.find((s) => s.id === subscriptionId));
  const now = Date.now();
  const slots: { startTime: string; endTime: string }[] = [];
  for (const a of availabilities.filter((x) => x.coachId === coachId && x.availableDate === date)) {
    for (let start = minutes(a.startTime); start + duration <= minutes(a.endTime); start += GRID) {
      const startTime = clock(start);
      const endTime = clock(start + duration);
      if (vietnamTime(date, startTime) > now && coachFree(coachId, date, startTime, endTime)) {
        slots.push({ startTime, endTime });
      }
    }
  }
  return success(slots.sort((a, b) => a.startTime.localeCompare(b.startTime)));
}

export async function mockListPtBookings(filters: PtBookingFilters) {
  await wait();
  return success(
    bookings
      .filter(
        (b) =>
          (filters.memberId === undefined || b.memberId === filters.memberId) &&
          (filters.coachId === undefined || b.coachId === filters.coachId) &&
          (filters.status === undefined || b.status === filters.status) &&
          (filters.fromDate === undefined || b.bookingDate >= filters.fromDate) &&
          (filters.toDate === undefined || b.bookingDate <= filters.toDate),
      )
      .sort((a, b) => (b.bookingDate + b.startTime).localeCompare(a.bookingDate + a.startTime)),
  );
}

export async function mockBookPt(payload: PtBookingRequest) {
  await wait();
  const memberId = payload.memberId ?? 4;
  if (memberId === payload.coachId)
    throw new ApiClientError(400, 'Member and coach must be different users');
  if (!COACHES.some((c) => c.coachId === payload.coachId))
    throw new ApiClientError(400, 'Active coach not found');
  const sub = subscriptions.find((s) => s.id === payload.subscriptionId && s.memberId === memberId);
  if (!sub)
    throw new ApiClientError(
      404,
      `Subscription not found with identifier: ${payload.subscriptionId}`,
    );
  if (sub.packageType !== PackageType.PERSONAL_TRAINING) {
    throw new ApiClientError(409, 'Subscription is not a personal training package');
  }
  if (sub.status !== SubscriptionStatus.ACTIVE && sub.status !== SubscriptionStatus.SCHEDULED) {
    throw new ApiClientError(409, 'Subscription is not paid and active');
  }
  if (sub.remainingSessions === null || sub.remainingSessions <= 0) {
    throw new ApiClientError(409, 'Subscription has no remaining sessions');
  }
  if (payload.bookingDate < sub.startDate || payload.bookingDate > sub.endDate) {
    throw new ApiClientError(409, 'Subscription is not valid on the booking date');
  }
  const start = minutes(payload.startTime);
  if (start % GRID) throw new ApiClientError(400, 'startTime must be aligned to 15-minute steps');
  const end = start + durationOf(sub);
  if (end > 24 * 60) throw new ApiClientError(400, 'Session must end before midnight');
  const endTime = clock(end);
  if (vietnamTime(payload.bookingDate, payload.startTime) <= Date.now()) {
    throw new ApiClientError(409, 'PT session start time must be in the future');
  }
  const inside = availabilities.some(
    (a) =>
      a.coachId === payload.coachId &&
      a.availableDate === payload.bookingDate &&
      minutes(a.startTime) <= start &&
      end <= minutes(a.endTime),
  );
  if (!inside) throw new ApiClientError(409, "Requested time is outside the coach's availability");
  if (!coachFree(payload.coachId, payload.bookingDate, payload.startTime, endTime)) {
    throw new ApiClientError(409, 'Coach is not free at the requested time');
  }
  const memberBusy = bookings.some(
    (b) =>
      b.status === PtBookingStatus.CONFIRMED &&
      b.memberId === memberId &&
      b.bookingDate === payload.bookingDate &&
      overlaps(b.startTime, b.endTime, payload.startTime, endTime),
  );
  if (memberBusy) throw new ApiClientError(409, 'Member already has another booking at this time');

  sub.remainingSessions -= 1;
  const created: PtBooking = {
    ...booking(
      memberId,
      payload.coachId,
      sub.id,
      payload.bookingDate,
      payload.startTime,
      PtBookingStatus.CONFIRMED,
    ),
    endTime,
    bookedAt: new Date().toISOString(),
    notes: payload.notes?.trim() || null,
  };
  bookings.push(created);
  return success(created);
}

export async function mockCancelPt(id: number, role: UserRole, reason?: string) {
  await wait();
  const target = bookings.find((b) => b.id === id);
  if (!target) throw new ApiClientError(404, `PT booking not found with identifier: ${id}`);
  if (target.status !== PtBookingStatus.CONFIRMED) {
    throw new ApiClientError(409, 'Only confirmed PT bookings can be cancelled');
  }
  const now = Date.now();
  if (role === UserRole.COACH || role === UserRole.MANAGER) {
    if (now >= vietnamTime(target.bookingDate, target.endTime)) {
      throw new ApiClientError(
        409,
        'A PT session cannot be cancelled after it has ended; mark it COMPLETED or NO_SHOW',
      );
    }
  } else if (vietnamTime(target.bookingDate, target.startTime) - now < CUTOFF_MS) {
    throw new ApiClientError(
      409,
      'PT bookings can only be cancelled at least 12h before the start',
    );
  }
  const sub = subscriptions.find((s) => s.id === target.subscriptionId);
  if (sub && sub.remainingSessions !== null) {
    sub.remainingSessions = Math.min(sub.sessionLimit, sub.remainingSessions + 1);
  }
  Object.assign(target, {
    status: PtBookingStatus.CANCELLED,
    creditStatus: PtCreditStatus.REFUNDED,
    cancelledAt: new Date().toISOString(),
    cancellationReason: reason?.trim() || null,
  });
  return success({ ...target });
}

export async function mockUpdatePtStatus(id: number, status: 'COMPLETED' | 'NO_SHOW') {
  await wait();
  const target = bookings.find((b) => b.id === id);
  if (!target) throw new ApiClientError(404, `PT booking not found with identifier: ${id}`);
  if (target.status !== PtBookingStatus.CONFIRMED) {
    throw new ApiClientError(409, 'Only confirmed PT bookings can be updated');
  }
  if (Date.now() < vietnamTime(target.bookingDate, target.startTime)) {
    throw new ApiClientError(409, 'PT session has not started yet');
  }
  Object.assign(target, {
    status,
    creditStatus:
      status === PtBookingStatus.NO_SHOW ? PtCreditStatus.FORFEITED : PtCreditStatus.DEDUCTED,
    completedAt: new Date().toISOString(),
  });
  return success({ ...target });
}
