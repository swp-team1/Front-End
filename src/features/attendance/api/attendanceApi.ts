import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import { BookingStatus } from '@/shared/constants/enums';
import type { ApiResponse } from '@/shared/types/api';
import { buildHistory } from '@/features/attendance/attendanceRules';
import type {
  AttendanceBooking,
  AttendanceHistoryRow,
  AttendanceRecord,
  AttendanceSession,
  CheckInRequest,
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

  /** GET /api/v1/bookings (MANAGER, RECEPTIONIST): danh sách học viên đã đặt buổi. */
  async listRoster(sessionId: number, signal?: AbortSignal): Promise<AttendanceBooking[]> {
    if (USE_MOCK_API) {
      const { mockAttendanceRoster } = await import('@/mocks/attendanceMock');
      return unwrapApiResponse(await mockAttendanceRoster(sessionId));
    }
    const params = { classSessionId: sessionId, status: BookingStatus.CONFIRMED };
    return get('/api/v1/bookings', params, signal);
  },

  /** GET /api/v1/attendance/sessions/{id} (RECEPTIONIST, COACH phụ trách) */
  async listForSession(sessionId: number, signal?: AbortSignal): Promise<AttendanceRecord[]> {
    if (USE_MOCK_API) {
      const { mockSessionAttendance } = await import('@/mocks/attendanceMock');
      return unwrapApiResponse(await mockSessionAttendance(sessionId));
    }
    return get(`/api/v1/attendance/sessions/${sessionId}`, undefined, signal);
  },

  /** POST /api/v1/attendance/check-in → BE luôn ghi PRESENT */
  async checkIn(payload: CheckInRequest): Promise<AttendanceRecord> {
    if (USE_MOCK_API) {
      const { mockCheckIn } = await import('@/mocks/attendanceMock');
      return unwrapApiResponse(await mockCheckIn(payload));
    }
    const { data } = await httpClient.post<ApiResponse<AttendanceRecord>>(
      '/api/v1/attendance/check-in',
      payload,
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
