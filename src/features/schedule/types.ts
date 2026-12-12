import type { AttendanceStatus, BookingStatus, ClassSessionStatus } from '@/shared/constants/enums';

export type DayOfWeek =
  | 'MONDAY'
  | 'TUESDAY'
  | 'WEDNESDAY'
  | 'THURSDAY'
  | 'FRIDAY'
  | 'SATURDAY'
  | 'SUNDAY';

/** GET / POST /api/v1/class-schedule-rules */
export interface ClassScheduleRule {
  id: number;
  sportClassId: number;
  sportClassName: string;
  dayOfWeek: DayOfWeek;
  startTime: string; // HH:mm:ss (LocalTime)
  endTime: string; // HH:mm:ss (LocalTime)
  effectiveFrom: string; // YYYY-MM-DD (LocalDate)
  effectiveUntil: string; // YYYY-MM-DD (LocalDate)
  coachId: number;
  coachName: string;
  roomId: number;
  roomName: string;
  isActive: boolean;
  createdAt: string; // UTC ISO TIMESTAMPTZ
  updatedAt: string; // UTC ISO TIMESTAMPTZ
}

/** POST /api/v1/class-schedule-rules */
export interface CreateScheduleRuleRequest {
  sportClassId: number;
  dayOfWeek: DayOfWeek;
  startTime: string; // HH:mm:ss
  endTime: string; // HH:mm:ss
  effectiveFrom: string; // YYYY-MM-DD
  effectiveUntil: string; // YYYY-MM-DD
  coachId: number;
  roomId: number;
  isActive: boolean;
}

/** POST /api/v1/class-schedule-rules/{ruleId}/generate */
export interface GenerateSessionsParams {
  ruleId: number;
  fromDate: string; // YYYY-MM-DD
  toDate: string; // YYYY-MM-DD
}

/** GET / POST / PUT /api/v1/class-sessions (khớp contract ClassSessionResponse của BE & Booking) */
export interface ClassSessionResponse {
  id: number;
  sportClassId: number;
  sportClassName: string;
  disciplineId: number;
  disciplineName: string;
  scheduleRuleId: number | null;
  coachId: number;
  coachName: string;
  substituteCoachId: number | null;
  substituteCoachName: string | null;
  roomId: number;
  roomName: string;
  sessionDate: string; // YYYY-MM-DD (LocalDate)
  startTime: string; // HH:mm:ss (LocalTime)
  endTime: string; // HH:mm:ss (LocalTime)
  capacity: number;
  currentBookings: number;
  availableSpots: number;
  status: ClassSessionStatus;
  createdAt: string; // UTC ISO TIMESTAMPTZ
  updatedAt: string; // UTC ISO TIMESTAMPTZ
}

export type ClassSession = ClassSessionResponse;

/** Query params for GET /api/v1/class-sessions */
export interface ClassSessionListQuery {
  startDate?: string;
  endDate?: string;
  sportClassId?: number;
  disciplineId?: number;
  roomId?: number;
  coachId?: number;
  status?: ClassSessionStatus | 'ALL';
}

/** Query params for GET /api/v1/class-sessions/weekly */
export interface WeeklyClassSessionQuery {
  weekStart?: string; // YYYY-MM-DD (Monday)
  sportClassId?: number;
  disciplineId?: number;
  roomId?: number;
  coachId?: number;
}

/** Body for POST /api/v1/class-sessions & PUT /api/v1/class-sessions/{id} */
export interface ClassSessionRequest {
  sportClassId: number;
  coachId: number;
  substituteCoachId: number | null;
  roomId: number;
  sessionDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm:ss
  endTime: string; // HH:mm:ss
  capacity: number;
  status: ClassSessionStatus;
}

/** Lightweight lookup options for filters & Manager forms */
export interface ScheduleDisciplineOption {
  id: number;
  name: string;
  isActive: boolean;
}

export interface ScheduleRoomOption {
  id: number;
  name: string;
  capacity: number;
  isActive: boolean;
}

export interface ScheduleSportClassOption {
  id: number;
  name: string;
  disciplineId: number;
  disciplineName: string;
  maxCapacity: number;
  isActive: boolean;
}

export interface ScheduleCoachOption {
  id: number;
  fullName: string;
  email: string;
}

/** GET /api/v1/class-sessions/{id}/students (FR-26: COACH dạy buổi đó, MANAGER, RECEPTIONIST) */
export interface SessionStudent {
  bookingId: number;
  memberId: number;
  memberName: string;
  memberEmail: string | null;
  memberPhone: string | null;
  bookingStatus: BookingStatus;
  bookedAt: string; // UTC ISO TIMESTAMPTZ
  attendanceStatus: AttendanceStatus | null;
  checkedAt: string | null; // UTC ISO TIMESTAMPTZ
}
