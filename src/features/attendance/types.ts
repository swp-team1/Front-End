import type { AttendanceStatus, BookingStatus, ClassSessionStatus } from '@/shared/constants/enums';

/** AttendanceResponse: BE chỉ trả các bản ghi đã điểm danh, không có tên lớp. */
export interface AttendanceRecord {
  id: number;
  classSessionId: number;
  sessionDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm:ss
  memberId: number;
  memberName: string;
  status: AttendanceStatus;
  checkedAt: string | null; // UTC
}

/** Phần của ClassSessionResponse mà trang điểm danh dùng. */
export interface AttendanceSession {
  id: number;
  sportClassName: string;
  coachName: string;
  substituteCoachName: string | null;
  roomName: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  capacity: number;
  currentBookings: number;
  status: ClassSessionStatus;
}

/** Phần của BookingResponse dùng để dựng danh sách lớp và ghép tên lớp vào lịch sử. */
export interface AttendanceBooking {
  id: number;
  classSessionId: number;
  className: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  memberId: number;
  memberName: string;
  status: BookingStatus;
}

/**
 * SessionStudentResponse của GET /api/v1/class-sessions/{id}/students (FR-26).
 * Mỗi dòng là một chỗ CONFIRMED, kèm kết quả điểm danh nếu đã ghi.
 */
export interface SessionStudent {
  bookingId: number;
  memberId: number;
  memberName: string;
  memberEmail: string | null;
  memberPhone: string | null;
  fitnessGoal?: string | null;
  bookingStatus: BookingStatus;
  bookedAt: string;
  attendanceStatus: AttendanceStatus | null;
  checkedAt: string | null; // UTC
}

/** PUT /api/v1/attendance/sessions/{sessionId}/members/{memberId}, body { status } */
export interface MarkAttendanceRequest {
  classSessionId: number;
  memberId: number;
  status: AttendanceStatus;
}

/** Một dòng trong lịch sử của học viên. status null: buổi đã qua nhưng chưa ai ghi nhận. */
export interface AttendanceHistoryRow {
  classSessionId: number;
  className: string | null;
  sessionDate: string;
  startTime: string;
  status: AttendanceStatus | null;
  checkedAt: string | null;
}
