import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import type { ApiResponse } from '@/shared/types/api';
import { buildHistory } from '@/features/attendance/attendanceRules';
import type {
  AttendanceBooking,
  AttendanceHistoryRow,
  AttendanceRecord,
  AttendanceSession,
  MarkAttendanceRequest,
  SessionStudent,
} from '@/features/attendance/types';

async function get<T>(
  url: string,
  params?: Record<string, string | number>,
  signal?: AbortSignal,
): Promise<T> {
  const { data } = await httpClient.get<ApiResponse<T>>(url, { params, signal });
  return unwrapApiResponse(data);
}

export const attendanceApi = {
  /** GET /api/v1/class-sessions. Coach truyền coachId để chỉ lấy buổi mình dạy chính hoặc dạy thay. */
  async listSessions(
    dateKey: string,
    coachId?: number,
    signal?: AbortSignal,
  ): Promise<AttendanceSession[]> {
    if (USE_MOCK_API) {
      const { mockAttendanceSessions } = await import('@/mocks/attendanceMock');
      return unwrapApiResponse(await mockAttendanceSessions(dateKey, coachId));
    }
    const params = { startDate: dateKey, endDate: dateKey, ...(coachId && { coachId }) };
    return get('/api/v1/class-sessions', params, signal);
  },

  /**
   * GET /api/v1/class-sessions/{id}/students (FR-26, BR11).
   * Manager, lễ tân xem mọi buổi; Coach chỉ buổi mình dạy chính hoặc dạy thay, buổi khác BE trả 403.
   * Kết quả đã có sẵn trạng thái điểm danh nên không cần gọi thêm /attendance/sessions/{id}.
   */
  async listStudents(sessionId: number, signal?: AbortSignal): Promise<SessionStudent[]> {
    if (USE_MOCK_API) {
      const { mockSessionStudents } = await import('@/mocks/attendanceMock');
      return unwrapApiResponse(await mockSessionStudents(sessionId));
    }
    return get(`/api/v1/class-sessions/${sessionId}/students`, undefined, signal);
  },

  /**
   * PUT /api/v1/attendance/sessions/{sessionId}/members/{memberId} (FR-13, FR-37, BR10).
   * Ghi có mặt hoặc vắng. BE chỉ cho ghi một lần: ghi lại trả 409, chưa có chức năng sửa.
   */
  async mark({
    classSessionId,
    memberId,
    status,
  }: MarkAttendanceRequest): Promise<AttendanceRecord> {
    if (USE_MOCK_API) {
      const { mockMarkAttendance } = await import('@/mocks/attendanceMock');
      return unwrapApiResponse(await mockMarkAttendance({ classSessionId, memberId, status }));
    }
    const { data } = await httpClient.put<ApiResponse<AttendanceRecord>>(
      `/api/v1/attendance/sessions/${classSessionId}/members/${memberId}`,
      { status },
    );
    return unwrapApiResponse(data);
  },

  /** GET /api/v1/attendance/me ghép GET /api/v1/bookings/me (MEMBER) */
  async listMyHistory(memberId: number, signal?: AbortSignal): Promise<AttendanceHistoryRow[]> {
    let records: AttendanceRecord[];
    let bookings: AttendanceBooking[];
    if (USE_MOCK_API) {
      const { mockMyAttendance, mockMyAttendanceBookings } = await import('@/mocks/attendanceMock');
      records = unwrapApiResponse(await mockMyAttendance(memberId));
      bookings = unwrapApiResponse(await mockMyAttendanceBookings(memberId));
    } else {
      [records, bookings] = await Promise.all([
        get<AttendanceRecord[]>('/api/v1/attendance/me', undefined, signal),
        get<AttendanceBooking[]>('/api/v1/bookings/me', undefined, signal),
      ]);
    }
    return buildHistory(records, bookings, Date.now());
  },
};
