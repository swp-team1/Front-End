import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import { AccountStatus, BookingStatus, UserRole } from '@/shared/constants/enums';
import type { ApiResponse, PaginatedData } from '@/shared/types/api';
import { ensureTimeWithSeconds } from '@/features/schedule/constants';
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

/** Phần của BookingResponse (GET /api/v1/bookings/me) cần để đánh dấu buổi đã đặt trên lịch. */
interface MyBookingDto {
  classSessionId: number;
  status: BookingStatus;
}

interface UserSummaryDto {
  id: number;
  fullName: string;
  email: string;
}

export const scheduleApi = {
  // --------------------------------------------------------------------------
  // ClassScheduleRuleController (/api/v1/class-schedule-rules) — §8
  // --------------------------------------------------------------------------

  /** 8.1 GET /api/v1/class-schedule-rules */
  async listScheduleRules(
    sportClassId?: number,
    signal?: AbortSignal,
  ): Promise<ClassScheduleRule[]> {
    if (USE_MOCK_API) {
      const { mockListScheduleRules } = await import('@/mocks/scheduleMock');
      return unwrapApiResponse(await mockListScheduleRules(sportClassId));
    }
    const { data } = await httpClient.get<ApiResponse<ClassScheduleRule[]>>(
      '/api/v1/class-schedule-rules',
      { params: sportClassId ? { sportClassId } : undefined, signal },
    );
    return unwrapApiResponse(data);
  },

  /** 8.2 POST /api/v1/class-schedule-rules (MANAGER) */
  async createScheduleRule(payload: CreateScheduleRuleRequest): Promise<ClassScheduleRule> {
    const normalized: CreateScheduleRuleRequest = {
      ...payload,
      startTime: ensureTimeWithSeconds(payload.startTime),
      endTime: ensureTimeWithSeconds(payload.endTime),
    };
    if (USE_MOCK_API) {
      const { mockCreateScheduleRule } = await import('@/mocks/scheduleMock');
      return unwrapApiResponse(await mockCreateScheduleRule(normalized));
    }
    const { data } = await httpClient.post<ApiResponse<ClassScheduleRule>>(
      '/api/v1/class-schedule-rules',
      normalized,
    );
    return unwrapApiResponse(data);
  },

  /** 8.3 POST /api/v1/class-schedule-rules/{ruleId}/generate (MANAGER) */
  async generateSessionsFromRule(params: GenerateSessionsParams): Promise<ClassSession[]> {
    if (USE_MOCK_API) {
      const { mockGenerateSessionsFromRule } = await import('@/mocks/scheduleMock');
      return unwrapApiResponse(await mockGenerateSessionsFromRule(params));
    }
    const { data } = await httpClient.post<ApiResponse<ClassSession[]>>(
      `/api/v1/class-schedule-rules/${params.ruleId}/generate`,
      undefined,
      { params: { fromDate: params.fromDate, toDate: params.toDate } },
    );
    return unwrapApiResponse(data);
  },

  /** 8.4 DELETE /api/v1/class-schedule-rules/{ruleId} (MANAGER) */
  async deleteScheduleRule(ruleId: number): Promise<void> {
    if (USE_MOCK_API) {
      const { mockDeleteScheduleRule } = await import('@/mocks/scheduleMock');
      unwrapApiResponse(await mockDeleteScheduleRule(ruleId));
      return;
    }
    const { data } = await httpClient.delete<ApiResponse<null>>(
      `/api/v1/class-schedule-rules/${ruleId}`,
    );
    unwrapApiResponse(data);
  },

  // --------------------------------------------------------------------------
  // ClassSessionController (/api/v1/class-sessions) — §9
  // --------------------------------------------------------------------------

  /** 9.1 GET /api/v1/class-sessions */
  async listClassSessions(
    query: ClassSessionListQuery = {},
    signal?: AbortSignal,
  ): Promise<ClassSession[]> {
    if (USE_MOCK_API) {
      const { mockListClassSessions } = await import('@/mocks/scheduleMock');
      return unwrapApiResponse(await mockListClassSessions(query));
    }
    const params: Record<string, string | number> = {};
    if (query.startDate) params.startDate = query.startDate;
    if (query.endDate) params.endDate = query.endDate;
    if (query.sportClassId) params.sportClassId = query.sportClassId;
    if (query.disciplineId) params.disciplineId = query.disciplineId;
    if (query.roomId) params.roomId = query.roomId;
    if (query.coachId) params.coachId = query.coachId;
    if (query.status && query.status !== 'ALL') params.status = query.status;

    const { data } = await httpClient.get<ApiResponse<ClassSession[]>>('/api/v1/class-sessions', {
      params,
      signal,
    });
    return unwrapApiResponse(data);
  },

  /** 9.2 GET /api/v1/class-sessions/weekly */
  async listWeeklyClassSessions(
    query: WeeklyClassSessionQuery = {},
    signal?: AbortSignal,
  ): Promise<ClassSession[]> {
    if (USE_MOCK_API) {
      const { mockListWeeklyClassSessions } = await import('@/mocks/scheduleMock');
      return unwrapApiResponse(await mockListWeeklyClassSessions(query));
    }
    const params: Record<string, string | number> = {};
    if (query.weekStart) params.weekStart = query.weekStart;
    if (query.sportClassId) params.sportClassId = query.sportClassId;
    if (query.disciplineId) params.disciplineId = query.disciplineId;
    if (query.roomId) params.roomId = query.roomId;
    if (query.coachId) params.coachId = query.coachId;

    const { data } = await httpClient.get<ApiResponse<ClassSession[]>>(
      '/api/v1/class-sessions/weekly',
      { params, signal },
    );
    return unwrapApiResponse(data);
  },

  /** 9.3 GET /api/v1/class-sessions/{id} */
  async getClassSessionById(id: number, signal?: AbortSignal): Promise<ClassSession> {
    if (USE_MOCK_API) {
      const { mockGetClassSessionById } = await import('@/mocks/scheduleMock');
      return unwrapApiResponse(await mockGetClassSessionById(id));
    }
    const { data } = await httpClient.get<ApiResponse<ClassSession>>(
      `/api/v1/class-sessions/${id}`,
      { signal },
    );
    return unwrapApiResponse(data);
  },

  /** 9.4 POST /api/v1/class-sessions (MANAGER) */
  async createClassSession(payload: ClassSessionRequest): Promise<ClassSession> {
    const normalized: ClassSessionRequest = {
      ...payload,
      startTime: ensureTimeWithSeconds(payload.startTime),
      endTime: ensureTimeWithSeconds(payload.endTime),
    };
    if (USE_MOCK_API) {
      const { mockCreateClassSession } = await import('@/mocks/scheduleMock');
      return unwrapApiResponse(await mockCreateClassSession(normalized));
    }
    const { data } = await httpClient.post<ApiResponse<ClassSession>>(
      '/api/v1/class-sessions',
      normalized,
    );
    return unwrapApiResponse(data);
  },

  /** 9.5 PUT /api/v1/class-sessions/{id} (MANAGER) */
  async updateClassSession(id: number, payload: ClassSessionRequest): Promise<ClassSession> {
    const normalized: ClassSessionRequest = {
      ...payload,
      startTime: ensureTimeWithSeconds(payload.startTime),
      endTime: ensureTimeWithSeconds(payload.endTime),
    };
    if (USE_MOCK_API) {
      const { mockUpdateClassSession } = await import('@/mocks/scheduleMock');
      return unwrapApiResponse(await mockUpdateClassSession(id, normalized));
    }
    const { data } = await httpClient.put<ApiResponse<ClassSession>>(
      `/api/v1/class-sessions/${id}`,
      normalized,
    );
    return unwrapApiResponse(data);
  },

  /** 9.6 DELETE /api/v1/class-sessions/{id} (MANAGER) */
  async deleteClassSession(id: number): Promise<void> {
    if (USE_MOCK_API) {
      const { mockDeleteClassSession } = await import('@/mocks/scheduleMock');
      unwrapApiResponse(await mockDeleteClassSession(id));
      return;
    }
    const { data } = await httpClient.delete<ApiResponse<null>>(`/api/v1/class-sessions/${id}`);
    unwrapApiResponse(data);
  },

  /** 9.7 GET /api/v1/class-sessions/{id}/students (FR-26: MANAGER, RECEPTIONIST, hoặc COACH phụ trách buổi) */
  async listSessionStudents(sessionId: number, signal?: AbortSignal): Promise<SessionStudent[]> {
    if (USE_MOCK_API) {
      const { mockListSessionStudents } = await import('@/mocks/scheduleMock');
      return unwrapApiResponse(await mockListSessionStudents(sessionId));
    }
    const { data } = await httpClient.get<ApiResponse<SessionStudent[]>>(
      `/api/v1/class-sessions/${sessionId}/students`,
      { signal },
    );
    return unwrapApiResponse(data);
  },

  // --------------------------------------------------------------------------
  // Reference Lookups for Filters & Manager Forms (§5.1, §6.1, §7.1, §2.3)
  // --------------------------------------------------------------------------

  async listDisciplines(signal?: AbortSignal): Promise<ScheduleDisciplineOption[]> {
    if (USE_MOCK_API) {
      const { MOCK_SCHEDULE_DISCIPLINES } = await import('@/mocks/scheduleMock');
      return MOCK_SCHEDULE_DISCIPLINES;
    }
    const { data } = await httpClient.get<ApiResponse<ScheduleDisciplineOption[]>>(
      '/api/v1/disciplines',
      { params: { activeOnly: true }, signal },
    );
    return unwrapApiResponse(data);
  },

  async listRooms(signal?: AbortSignal): Promise<ScheduleRoomOption[]> {
    if (USE_MOCK_API) {
      const { MOCK_SCHEDULE_ROOMS } = await import('@/mocks/scheduleMock');
      return MOCK_SCHEDULE_ROOMS;
    }
    const { data } = await httpClient.get<ApiResponse<ScheduleRoomOption[]>>('/api/v1/rooms', {
      params: { activeOnly: true },
      signal,
    });
    return unwrapApiResponse(data);
  },

  async listSportClasses(signal?: AbortSignal): Promise<ScheduleSportClassOption[]> {
    if (USE_MOCK_API) {
      const { MOCK_SCHEDULE_SPORT_CLASSES } = await import('@/mocks/scheduleMock');
      return MOCK_SCHEDULE_SPORT_CLASSES;
    }
    const { data } = await httpClient.get<ApiResponse<ScheduleSportClassOption[]>>(
      '/api/v1/sport-classes',
      { params: { activeOnly: true }, signal },
    );
    return unwrapApiResponse(data);
  },

  /** GET /api/v1/bookings/me (MEMBER): id các buổi học viên đang giữ chỗ. */
  async listMyBookedSessionIds(memberId: number, signal?: AbortSignal): Promise<number[]> {
    let bookings: MyBookingDto[];
    if (USE_MOCK_API) {
      const { mockBookingsForMember } = await import('@/mocks/bookingMock');
      bookings = unwrapApiResponse(mockBookingsForMember(memberId));
    } else {
      const { data } = await httpClient.get<ApiResponse<MyBookingDto[]>>('/api/v1/bookings/me', {
        signal,
      });
      bookings = unwrapApiResponse(data);
    }
    return bookings
      .filter((booking) => booking.status === BookingStatus.CONFIRMED)
      .map((booking) => booking.classSessionId);
  },

  /** Chỉ gọi với MANAGER / RECEPTIONIST vì GET /api/v1/users yêu cầu quyền nhân viên (§2.3). */
  async listCoaches(signal?: AbortSignal): Promise<ScheduleCoachOption[]> {
    if (USE_MOCK_API) {
      const { MOCK_SCHEDULE_COACHES } = await import('@/mocks/scheduleMock');
      return MOCK_SCHEDULE_COACHES;
    }
    const { data } = await httpClient.get<ApiResponse<PaginatedData<UserSummaryDto>>>(
      '/api/v1/users',
      {
        params: {
          role: UserRole.COACH,
          status: AccountStatus.ACTIVE,
          page: 0,
          size: 50,
        },
        signal,
      },
    );
    return unwrapApiResponse(data).items.map((item) => ({
      id: item.id,
      fullName: item.fullName,
      email: item.email,
    }));
  },
};
