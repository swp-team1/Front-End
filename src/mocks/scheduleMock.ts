import { AttendanceStatus, BookingStatus, ClassSessionStatus } from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import { toDateKeyVN } from '@/shared/utils/format';
import {
  addDaysToDateKey,
  ensureTimeWithSeconds,
  getDayOfWeekFromDateKey,
  getMondayOfDateKey,
  getSessionEditability,
} from '@/features/schedule/constants';
import type {
  ClassScheduleRule,
  ClassSession,
  ClassSessionListQuery,
  ClassSessionRequest,
  CreateScheduleRuleRequest,
  GenerateSessionsParams,
  ScheduleCoachOption,
  ScheduleDisciplineOption,
  ScheduleRoomOption,
  ScheduleSportClassOption,
  SessionStudent,
  WeeklyClassSessionQuery,
} from '@/features/schedule/types';

export const MOCK_SCHEDULE_DISCIPLINES: ScheduleDisciplineOption[] = [
  { id: 1, name: 'Yoga', isActive: true },
  { id: 2, name: 'Boxing & HIIT', isActive: true },
  { id: 3, name: 'Bơi lội', isActive: true },
];

export const MOCK_SCHEDULE_ROOMS: ScheduleRoomOption[] = [
  { id: 1, name: 'Studio A', capacity: 20, isActive: true },
  { id: 2, name: 'Phòng Boxing Tầng 2', capacity: 16, isActive: true },
  { id: 3, name: 'Hồ bơi bốn mùa', capacity: 24, isActive: true },
];

export const MOCK_SCHEDULE_SPORT_CLASSES: ScheduleSportClassOption[] = [
  {
    id: 10,
    name: 'Morning Vinyasa Yoga',
    disciplineId: 1,
    disciplineName: 'Yoga',
    maxCapacity: 20,
    isActive: true,
  },
  {
    id: 11,
    name: 'Boxing Cardio Buổi Tối',
    disciplineId: 2,
    disciplineName: 'Boxing & HIIT',
    maxCapacity: 16,
    isActive: true,
  },
  {
    id: 12,
    name: 'Bơi lội nâng cao',
    disciplineId: 3,
    disciplineName: 'Bơi lội',
    maxCapacity: 20,
    isActive: true,
  },
];

export const MOCK_SCHEDULE_COACHES: ScheduleCoachOption[] = [
  { id: 2, fullName: 'Trần Hoàng Huấn', email: 'coach@sportcenter.vn' },
  { id: 3, fullName: 'Nguyễn Minh Tuấn', email: 'coach.tuan@sportcenter.vn' },
  { id: 4, fullName: 'Trần Lan Anh', email: 'coach.anh@sportcenter.vn' },
];

function createInitialRules(): ClassScheduleRule[] {
  return [
    {
      id: 5,
      sportClassId: 10,
      sportClassName: 'Morning Vinyasa Yoga',
      dayOfWeek: 'MONDAY',
      startTime: '07:00:00',
      endTime: '08:00:00',
      effectiveFrom: '2026-01-01',
      effectiveUntil: '2026-12-31',
      coachId: 4,
      coachName: 'Trần Lan Anh',
      roomId: 1,
      roomName: 'Studio A',
      isActive: true,
      createdAt: '2026-01-15T08:00:00Z',
      updatedAt: '2026-01-15T08:00:00Z',
    },
    {
      id: 6,
      sportClassId: 11,
      sportClassName: 'Boxing Cardio Buổi Tối',
      dayOfWeek: 'WEDNESDAY',
      startTime: '18:00:00',
      endTime: '19:00:00',
      effectiveFrom: '2026-01-01',
      effectiveUntil: '2026-12-31',
      coachId: 2,
      coachName: 'Trần Hoàng Huấn',
      roomId: 2,
      roomName: 'Phòng Boxing Tầng 2',
      isActive: true,
      createdAt: '2026-01-16T08:00:00Z',
      updatedAt: '2026-01-16T08:00:00Z',
    },
  ];
}

function createInitialSessions(): ClassSession[] {
  const todayKey = toDateKeyVN();
  const monday = getMondayOfDateKey(todayKey);
  const sunday = addDaysToDateKey(monday, 6);
  // Đảm bảo buổi #101 luôn thuộc tuần hiện tại và chưa diễn ra để demo & test đặt lịch / chỉnh sửa.
  const upcomingDateInWeek = todayKey < sunday ? addDaysToDateKey(todayKey, 1) : sunday;
  const secondUpcomingDate = upcomingDateInWeek < sunday ? sunday : upcomingDateInWeek;

  return [
    {
      id: 101,
      sportClassId: 10,
      sportClassName: 'Morning Vinyasa Yoga',
      disciplineId: 1,
      disciplineName: 'Yoga',
      scheduleRuleId: 5,
      coachId: 4,
      coachName: 'Trần Lan Anh',
      substituteCoachId: null,
      substituteCoachName: null,
      roomId: 1,
      roomName: 'Studio A',
      sessionDate: upcomingDateInWeek,
      startTime: todayKey === sunday ? '22:00:00' : '07:00:00',
      endTime: todayKey === sunday ? '23:59:00' : '08:00:00',
      capacity: 20,
      currentBookings: 12,
      availableSpots: 8,
      status: ClassSessionStatus.SCHEDULED,
      createdAt: '2026-01-20T08:05:00Z',
      updatedAt: '2026-01-20T08:05:00Z',
    },
    {
      id: 102,
      sportClassId: 11,
      sportClassName: 'Boxing Cardio Buổi Tối',
      disciplineId: 2,
      disciplineName: 'Boxing & HIIT',
      scheduleRuleId: 6,
      coachId: 2,
      coachName: 'Trần Hoàng Huấn',
      substituteCoachId: null,
      substituteCoachName: null,
      roomId: 2,
      roomName: 'Phòng Boxing Tầng 2',
      sessionDate: secondUpcomingDate,
      startTime: '18:00:00',
      endTime: '19:00:00',
      capacity: 16,
      currentBookings: 16,
      availableSpots: 0,
      status: ClassSessionStatus.SCHEDULED,
      createdAt: '2026-01-20T09:00:00Z',
      updatedAt: '2026-01-20T09:00:00Z',
    },
    {
      id: 103,
      sportClassId: 12,
      sportClassName: 'Bơi lội nâng cao',
      disciplineId: 3,
      disciplineName: 'Bơi lội',
      scheduleRuleId: null,
      coachId: 3,
      coachName: 'Nguyễn Minh Tuấn',
      substituteCoachId: 4,
      substituteCoachName: 'Trần Lan Anh',
      roomId: 3,
      roomName: 'Hồ bơi bốn mùa',
      sessionDate: monday,
      startTime: '06:30:00',
      endTime: '07:30:00',
      capacity: 20,
      currentBookings: 9,
      availableSpots: 11,
      status: ClassSessionStatus.COMPLETED,
      createdAt: '2026-01-21T08:00:00Z',
      updatedAt: '2026-01-21T08:00:00Z',
    },
  ];
}

let mockRules: ClassScheduleRule[] = createInitialRules();
let mockSessions: ClassSession[] = createInitialSessions();
let nextRuleId = 20;
let nextSessionId = 200;

export function resetMockScheduleData(): void {
  mockRules = createInitialRules();
  mockSessions = createInitialSessions();
  nextRuleId = 20;
  nextSessionId = 200;
}

/** Helper đồng bộ số lượt đặt chỗ cho mock store Booking khi tạo/hủy booking ở chế độ Mock UI. */
export function adjustMockSessionBookings(sessionId: number, delta: number): ClassSession | null {
  let updated: ClassSession | null = null;
  mockSessions = mockSessions.map((session) => {
    if (session.id !== sessionId) return session;
    const nextBookings = Math.max(0, Math.min(session.capacity, session.currentBookings + delta));
    updated = {
      ...session,
      currentBookings: nextBookings,
      availableSpots: Math.max(session.capacity - nextBookings, 0),
      updatedAt: new Date().toISOString(),
    };
    return updated;
  });
  return updated;
}

export async function mockListScheduleRules(
  sportClassId?: number,
): Promise<ApiResponse<ClassScheduleRule[]>> {
  const items = sportClassId
    ? mockRules.filter((rule) => rule.sportClassId === sportClassId)
    : mockRules;
  return { code: 200, message: 'Success', data: items.map((item) => ({ ...item })) };
}

export async function mockCreateScheduleRule(
  payload: CreateScheduleRuleRequest,
): Promise<ApiResponse<ClassScheduleRule>> {
  const sportClass = MOCK_SCHEDULE_SPORT_CLASSES.find((c) => c.id === payload.sportClassId);
  const coach = MOCK_SCHEDULE_COACHES.find((c) => c.id === payload.coachId);
  const room = MOCK_SCHEDULE_ROOMS.find((r) => r.id === payload.roomId);

  if (!sportClass || !coach || !room) {
    throw new ApiClientError(400, 'Thông tin lớp học, huấn luyện viên hoặc phòng tập không hợp lệ.');
  }
  if (payload.startTime >= payload.endTime) {
    throw new ApiClientError(400, 'Giờ kết thúc phải sau giờ bắt đầu.');
  }
  if (payload.effectiveFrom > payload.effectiveUntil) {
    throw new ApiClientError(400, 'Ngày kết thúc hiệu lực phải sau hoặc bằng ngày bắt đầu.');
  }

  const now = new Date().toISOString();
  const created: ClassScheduleRule = {
    id: nextRuleId++,
    sportClassId: sportClass.id,
    sportClassName: sportClass.name,
    dayOfWeek: payload.dayOfWeek,
    startTime: ensureTimeWithSeconds(payload.startTime),
    endTime: ensureTimeWithSeconds(payload.endTime),
    effectiveFrom: payload.effectiveFrom,
    effectiveUntil: payload.effectiveUntil,
    coachId: coach.id,
    coachName: coach.fullName,
    roomId: room.id,
    roomName: room.name,
    isActive: payload.isActive,
    createdAt: now,
    updatedAt: now,
  };

  mockRules = [created, ...mockRules];
  return { code: 201, message: 'Schedule rule created', data: { ...created } };
}

export async function mockGenerateSessionsFromRule(
  params: GenerateSessionsParams,
): Promise<ApiResponse<ClassSession[]>> {
  const rule = mockRules.find((item) => item.id === params.ruleId);
  if (!rule) {
    throw new ApiClientError(404, 'Không tìm thấy quy tắc lịch học.');
  }
  if (params.fromDate > params.toDate) {
    throw new ApiClientError(400, 'Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.');
  }

  const sportClass = MOCK_SCHEDULE_SPORT_CLASSES.find((c) => c.id === rule.sportClassId);
  const generated: ClassSession[] = [];
  const now = new Date().toISOString();

  let cursor = params.fromDate;
  let guard = 0;
  while (cursor <= params.toDate && guard < 366) {
    if (getDayOfWeekFromDateKey(cursor) === rule.dayOfWeek) {
      const exists = mockSessions.some(
        (s) =>
          s.scheduleRuleId === rule.id &&
          s.sessionDate === cursor &&
          s.startTime === rule.startTime,
      );
      if (!exists) {
        const capacity = sportClass?.maxCapacity ?? 20;
        const session: ClassSession = {
          id: nextSessionId++,
          sportClassId: rule.sportClassId,
          sportClassName: rule.sportClassName,
          disciplineId: sportClass?.disciplineId ?? 1,
          disciplineName: sportClass?.disciplineName ?? 'Yoga',
          scheduleRuleId: rule.id,
          coachId: rule.coachId,
          coachName: rule.coachName,
          substituteCoachId: null,
          substituteCoachName: null,
          roomId: rule.roomId,
          roomName: rule.roomName,
          sessionDate: cursor,
          startTime: rule.startTime,
          endTime: rule.endTime,
          capacity,
          currentBookings: 0,
          availableSpots: capacity,
          status: ClassSessionStatus.SCHEDULED,
          createdAt: now,
          updatedAt: now,
        };
        generated.push(session);
        mockSessions = [...mockSessions, session];
      }
    }
    cursor = addDaysToDateKey(cursor, 1);
    guard += 1;
  }

  return {
    code: 201,
    message: 'Class sessions generated',
    data: generated.map((item) => ({ ...item })),
  };
}

export async function mockDeleteScheduleRule(ruleId: number): Promise<ApiResponse<null>> {
  const exists = mockRules.some((r) => r.id === ruleId);
  if (!exists) {
    throw new ApiClientError(404, 'Không tìm thấy quy tắc lịch học.');
  }
  mockRules = mockRules.filter((r) => r.id !== ruleId);
  return { code: 200, message: 'Schedule rule deleted', data: null };
}

export async function mockListClassSessions(
  query: ClassSessionListQuery = {},
): Promise<ApiResponse<ClassSession[]>> {
  const filtered = mockSessions.filter((s) => {
    if (query.startDate && s.sessionDate < query.startDate) return false;
    if (query.endDate && s.sessionDate > query.endDate) return false;
    if (query.sportClassId && s.sportClassId !== query.sportClassId) return false;
    if (query.disciplineId && s.disciplineId !== query.disciplineId) return false;
    if (query.roomId && s.roomId !== query.roomId) return false;
    if (query.coachId && s.coachId !== query.coachId && s.substituteCoachId !== query.coachId) {
      return false;
    }
    if (query.status && query.status !== 'ALL' && s.status !== query.status) return false;
    return true;
  });

  filtered.sort((a, b) =>
    a.sessionDate !== b.sessionDate
      ? a.sessionDate.localeCompare(b.sessionDate)
      : a.startTime.localeCompare(b.startTime),
  );

  return { code: 200, message: 'Success', data: filtered.map((item) => ({ ...item })) };
}

export async function mockListWeeklyClassSessions(
  query: WeeklyClassSessionQuery = {},
): Promise<ApiResponse<ClassSession[]>> {
  const weekStart = query.weekStart
    ? getMondayOfDateKey(query.weekStart)
    : getMondayOfDateKey(toDateKeyVN());
  const weekEnd = addDaysToDateKey(weekStart, 6);
  return mockListClassSessions({
    startDate: weekStart,
    endDate: weekEnd,
    sportClassId: query.sportClassId,
    disciplineId: query.disciplineId,
    roomId: query.roomId,
    coachId: query.coachId,
  });
}

export async function mockGetClassSessionById(id: number): Promise<ApiResponse<ClassSession>> {
  const found = mockSessions.find((s) => s.id === id);
  if (!found) {
    throw new ApiClientError(404, 'Không tìm thấy buổi học.');
  }
  return { code: 200, message: 'Success', data: { ...found } };
}

export async function mockCreateClassSession(
  payload: ClassSessionRequest,
): Promise<ApiResponse<ClassSession>> {
  const sportClass = MOCK_SCHEDULE_SPORT_CLASSES.find((c) => c.id === payload.sportClassId);
  const coach = MOCK_SCHEDULE_COACHES.find((c) => c.id === payload.coachId);
  const substituteCoach = payload.substituteCoachId
    ? MOCK_SCHEDULE_COACHES.find((c) => c.id === payload.substituteCoachId) ?? null
    : null;
  const room = MOCK_SCHEDULE_ROOMS.find((r) => r.id === payload.roomId);

  if (!sportClass || !coach || !room) {
    throw new ApiClientError(400, 'Thông tin lớp học, huấn luyện viên hoặc phòng tập không hợp lệ.');
  }
  if (payload.startTime >= payload.endTime) {
    throw new ApiClientError(400, 'Giờ kết thúc phải sau giờ bắt đầu.');
  }
  if (payload.capacity > room.capacity) {
    throw new ApiClientError(
      400,
      `Sức chứa không được vượt quá sức chứa phòng tập (${room.capacity}).`,
    );
  }

  const now = new Date().toISOString();
  const created: ClassSession = {
    id: nextSessionId++,
    sportClassId: sportClass.id,
    sportClassName: sportClass.name,
    disciplineId: sportClass.disciplineId,
    disciplineName: sportClass.disciplineName,
    scheduleRuleId: null,
    coachId: coach.id,
    coachName: coach.fullName,
    substituteCoachId: substituteCoach?.id ?? null,
    substituteCoachName: substituteCoach?.fullName ?? null,
    roomId: room.id,
    roomName: room.name,
    sessionDate: payload.sessionDate,
    startTime: ensureTimeWithSeconds(payload.startTime),
    endTime: ensureTimeWithSeconds(payload.endTime),
    capacity: payload.capacity,
    currentBookings: 0,
    availableSpots: payload.capacity,
    status: payload.status,
    createdAt: now,
    updatedAt: now,
  };

  mockSessions = [...mockSessions, created];
  return { code: 201, message: 'Class session created', data: { ...created } };
}

export async function mockUpdateClassSession(
  id: number,
  payload: ClassSessionRequest,
): Promise<ApiResponse<ClassSession>> {
  const existing = mockSessions.find((s) => s.id === id);
  if (!existing) {
    throw new ApiClientError(404, 'Không tìm thấy buổi học.');
  }
  const editability = getSessionEditability(existing);
  if (!editability.canEdit) {
    throw new ApiClientError(
      400,
      editability.reason ?? 'Không thể chỉnh sửa buổi học ở trạng thái hiện tại.',
    );
  }
  const sportClass = MOCK_SCHEDULE_SPORT_CLASSES.find((c) => c.id === payload.sportClassId);
  const coach = MOCK_SCHEDULE_COACHES.find((c) => c.id === payload.coachId);
  const substituteCoach = payload.substituteCoachId
    ? MOCK_SCHEDULE_COACHES.find((c) => c.id === payload.substituteCoachId) ?? null
    : null;
  const room = MOCK_SCHEDULE_ROOMS.find((r) => r.id === payload.roomId);

  if (!sportClass || !coach || !room) {
    throw new ApiClientError(400, 'Thông tin lớp học, huấn luyện viên hoặc phòng tập không hợp lệ.');
  }
  if (payload.startTime >= payload.endTime) {
    throw new ApiClientError(400, 'Giờ kết thúc phải sau giờ bắt đầu.');
  }
  if (payload.capacity < existing.currentBookings) {
    throw new ApiClientError(
      400,
      `Sức chứa không được nhỏ hơn số học viên đã đăng ký (${existing.currentBookings}).`,
    );
  }
  if (payload.capacity > room.capacity) {
    throw new ApiClientError(
      400,
      `Sức chứa không được vượt quá sức chứa phòng tập (${room.capacity}).`,
    );
  }

  const updated: ClassSession = {
    ...existing,
    sportClassId: sportClass.id,
    sportClassName: sportClass.name,
    disciplineId: sportClass.disciplineId,
    disciplineName: sportClass.disciplineName,
    coachId: coach.id,
    coachName: coach.fullName,
    substituteCoachId: substituteCoach?.id ?? null,
    substituteCoachName: substituteCoach?.fullName ?? null,
    roomId: room.id,
    roomName: room.name,
    sessionDate: payload.sessionDate,
    startTime: ensureTimeWithSeconds(payload.startTime),
    endTime: ensureTimeWithSeconds(payload.endTime),
    capacity: payload.capacity,
    availableSpots: Math.max(payload.capacity - existing.currentBookings, 0),
    status: payload.status,
    updatedAt: new Date().toISOString(),
  };

  mockSessions = mockSessions.map((s) => (s.id === id ? updated : s));
  return { code: 200, message: 'Class session updated', data: { ...updated } };
}

export async function mockDeleteClassSession(id: number): Promise<ApiResponse<null>> {
  const existing = mockSessions.find((s) => s.id === id);
  if (!existing) {
    throw new ApiClientError(404, 'Không tìm thấy buổi học.');
  }
  if (existing.currentBookings > 0) {
    throw new ApiClientError(
      409,
      'Không thể xóa buổi học đã có học viên đăng ký. Vui lòng hủy buổi học thay thế.',
    );
  }
  mockSessions = mockSessions.filter((s) => s.id !== id);
  return { code: 200, message: 'Class session deleted', data: null };
}

const MOCK_SESSION_STUDENTS: Record<number, SessionStudent[]> = {
  101: [
    {
      bookingId: 9001,
      memberId: 101,
      memberName: 'Nguyễn Thảo Linh',
      memberEmail: 'thao.linh@sportcore.vn',
      memberPhone: '0912555142',
      bookingStatus: BookingStatus.CONFIRMED,
      bookedAt: '2026-12-01T02:10:00Z',
      attendanceStatus: null,
      checkedAt: null,
    },
    {
      bookingId: 9002,
      memberId: 102,
      memberName: 'Trần Minh Khang',
      memberEmail: 'minh.khang@sportcore.vn',
      memberPhone: '0912555187',
      bookingStatus: BookingStatus.CONFIRMED,
      bookedAt: '2026-12-01T03:05:00Z',
      attendanceStatus: null,
      checkedAt: null,
    },
  ],
  102: [
    {
      bookingId: 9011,
      memberId: 103,
      memberName: 'Lê Ngọc Anh',
      memberEmail: 'ngoc.anh@sportcore.vn',
      memberPhone: '0912555129',
      bookingStatus: BookingStatus.CONFIRMED,
      bookedAt: '2026-12-01T04:00:00Z',
      attendanceStatus: AttendanceStatus.PRESENT,
      checkedAt: '2026-12-01T10:55:00Z',
    },
    {
      bookingId: 9012,
      memberId: 104,
      memberName: 'Phạm Quốc Bảo',
      memberEmail: 'quoc.bao@sportcore.vn',
      memberPhone: '0912555164',
      bookingStatus: BookingStatus.CONFIRMED,
      bookedAt: '2026-12-01T05:20:00Z',
      attendanceStatus: null,
      checkedAt: null,
    },
  ],
  103: [
    {
      bookingId: 9021,
      memberId: 101,
      memberName: 'Nguyễn Thảo Linh',
      memberEmail: 'thao.linh@sportcore.vn',
      memberPhone: '0912555142',
      bookingStatus: BookingStatus.CONFIRMED,
      bookedAt: '2026-11-30T08:15:00Z',
      attendanceStatus: AttendanceStatus.PRESENT,
      checkedAt: '2026-11-30T23:32:00Z',
    },
    {
      bookingId: 9022,
      memberId: 105,
      memberName: 'Vũ Hà My',
      memberEmail: 'ha.my@sportcore.vn',
      memberPhone: '0912555211',
      bookingStatus: BookingStatus.CONFIRMED,
      bookedAt: '2026-11-30T09:00:00Z',
      attendanceStatus: AttendanceStatus.ABSENT,
      checkedAt: '2026-11-30T23:45:00Z',
    },
  ],
};

export async function mockListSessionStudents(
  sessionId: number,
): Promise<ApiResponse<SessionStudent[]>> {
  const exists = mockSessions.some((s) => s.id === sessionId);
  if (!exists) {
    throw new ApiClientError(404, 'Không tìm thấy buổi học.');
  }
  const students = (MOCK_SESSION_STUDENTS[sessionId] ?? [])
    .map((item) => ({ ...item }))
    .sort((a, b) => a.memberName.toLowerCase().localeCompare(b.memberName.toLowerCase()));
  return { code: 200, message: 'Success', data: students };
}
