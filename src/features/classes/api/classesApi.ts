import { ClassSessionStatus } from '@/shared/constants/enums';
import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import type { ApiResponse } from '@/shared/types/api';
import { toDateKeyVN } from '@/shared/utils/format';
import { isUpcomingSessionVN } from '@/features/classes/constants';
import type {
  Discipline,
  DisciplinePayload,
  FutureClassSessionSummary,
  Room,
  RoomPayload,
  SportClass,
  SportClassListParams,
  SportClassPayload,
} from '@/features/classes/types';
import {
  mockCreateDiscipline,
  mockCreateRoom,
  mockCreateSportClass,
  mockDeleteDiscipline,
  mockDeleteRoom,
  mockDeleteSportClass,
  mockGetDiscipline,
  mockGetRoom,
  mockGetSportClass,
  mockListDisciplines,
  mockListFutureScheduledSessions,
  mockListFutureScheduledSessionsByRoom,
  mockListRooms,
  mockListSportClasses,
  mockUpdateDiscipline,
  mockUpdateRoom,
  mockUpdateSportClass,
} from '@/mocks/classesMock';

const DISCIPLINES_BASE_PATH = '/api/v1/disciplines';
const ROOMS_BASE_PATH = '/api/v1/rooms';
const SPORT_CLASSES_BASE_PATH = '/api/v1/sport-classes';
const CLASS_SESSIONS_BASE_PATH = '/api/v1/class-sessions';

function normalizeDescription(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const classesApi = {
  // ============================================================
  // Disciplines (/api/v1/disciplines)
  // ============================================================

  async listDisciplines(activeOnly = false): Promise<Discipline[]> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockListDisciplines(activeOnly));
    }
    const { data } = await httpClient.get<ApiResponse<Discipline[]>>(DISCIPLINES_BASE_PATH, {
      params: { activeOnly },
    });
    return unwrapApiResponse(data);
  },

  async getDiscipline(id: number): Promise<Discipline> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockGetDiscipline(id));
    }
    const { data } = await httpClient.get<ApiResponse<Discipline>>(
      `${DISCIPLINES_BASE_PATH}/${id}`,
    );
    return unwrapApiResponse(data);
  },

  async createDiscipline(payload: DisciplinePayload): Promise<Discipline> {
    const body: DisciplinePayload = {
      name: payload.name.trim(),
      description: normalizeDescription(payload.description),
      isActive: payload.isActive ?? true,
    };
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockCreateDiscipline(body));
    }
    const { data } = await httpClient.post<ApiResponse<Discipline>>(DISCIPLINES_BASE_PATH, body);
    return unwrapApiResponse(data);
  },

  async updateDiscipline(id: number, payload: DisciplinePayload): Promise<Discipline> {
    const body: DisciplinePayload = {
      name: payload.name.trim(),
      description: normalizeDescription(payload.description),
      isActive: payload.isActive,
    };
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockUpdateDiscipline(id, body));
    }
    const { data } = await httpClient.put<ApiResponse<Discipline>>(
      `${DISCIPLINES_BASE_PATH}/${id}`,
      body,
    );
    return unwrapApiResponse(data);
  },

  async deleteDiscipline(id: number): Promise<void> {
    if (USE_MOCK_API) {
      await mockDeleteDiscipline(id);
      return;
    }
    await httpClient.delete<ApiResponse<null>>(`${DISCIPLINES_BASE_PATH}/${id}`);
  },

  // ============================================================
  // Rooms (/api/v1/rooms)
  // ============================================================

  async listRooms(activeOnly = false): Promise<Room[]> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockListRooms(activeOnly));
    }
    const { data } = await httpClient.get<ApiResponse<Room[]>>(ROOMS_BASE_PATH, {
      params: { activeOnly },
    });
    return unwrapApiResponse(data);
  },

  async getRoom(id: number): Promise<Room> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockGetRoom(id));
    }
    const { data } = await httpClient.get<ApiResponse<Room>>(`${ROOMS_BASE_PATH}/${id}`);
    return unwrapApiResponse(data);
  },

  async createRoom(payload: RoomPayload): Promise<Room> {
    const body: RoomPayload = {
      name: payload.name.trim(),
      description: normalizeDescription(payload.description),
      capacity: payload.capacity,
      isActive: payload.isActive ?? true,
    };
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockCreateRoom(body));
    }
    const { data } = await httpClient.post<ApiResponse<Room>>(ROOMS_BASE_PATH, body);
    return unwrapApiResponse(data);
  },

  async updateRoom(id: number, payload: RoomPayload): Promise<Room> {
    const body: RoomPayload = {
      name: payload.name.trim(),
      description: normalizeDescription(payload.description),
      capacity: payload.capacity,
      isActive: payload.isActive,
    };
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockUpdateRoom(id, body));
    }
    const { data } = await httpClient.put<ApiResponse<Room>>(`${ROOMS_BASE_PATH}/${id}`, body);
    return unwrapApiResponse(data);
  },

  async deleteRoom(id: number): Promise<void> {
    if (USE_MOCK_API) {
      await mockDeleteRoom(id);
      return;
    }
    await httpClient.delete<ApiResponse<null>>(`${ROOMS_BASE_PATH}/${id}`);
  },

  // ============================================================
  // Sport Classes (/api/v1/sport-classes)
  // ============================================================

  async listSportClasses(params?: SportClassListParams): Promise<SportClass[]> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockListSportClasses(params));
    }
    const queryParams: Record<string, boolean | number> = {
      activeOnly: Boolean(params?.activeOnly),
    };
    if (params?.disciplineId !== undefined) {
      queryParams.disciplineId = params.disciplineId;
    }
    const { data } = await httpClient.get<ApiResponse<SportClass[]>>(SPORT_CLASSES_BASE_PATH, {
      params: queryParams,
    });
    return unwrapApiResponse(data);
  },

  async getSportClass(id: number): Promise<SportClass> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockGetSportClass(id));
    }
    const { data } = await httpClient.get<ApiResponse<SportClass>>(
      `${SPORT_CLASSES_BASE_PATH}/${id}`,
    );
    return unwrapApiResponse(data);
  },

  async createSportClass(payload: SportClassPayload): Promise<SportClass> {
    const body: SportClassPayload = {
      name: payload.name.trim(),
      description: normalizeDescription(payload.description),
      disciplineId: payload.disciplineId,
      maxCapacity: payload.maxCapacity,
      isActive: payload.isActive ?? true,
    };
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockCreateSportClass(body));
    }
    const { data } = await httpClient.post<ApiResponse<SportClass>>(SPORT_CLASSES_BASE_PATH, body);
    return unwrapApiResponse(data);
  },

  async updateSportClass(id: number, payload: SportClassPayload): Promise<SportClass> {
    const body: SportClassPayload = {
      name: payload.name.trim(),
      description: normalizeDescription(payload.description),
      disciplineId: payload.disciplineId,
      maxCapacity: payload.maxCapacity,
      isActive: payload.isActive,
    };
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockUpdateSportClass(id, body));
    }
    const { data } = await httpClient.put<ApiResponse<SportClass>>(
      `${SPORT_CLASSES_BASE_PATH}/${id}`,
      body,
    );
    return unwrapApiResponse(data);
  },

  async deleteSportClass(id: number): Promise<void> {
    if (USE_MOCK_API) {
      await mockDeleteSportClass(id);
      return;
    }
    await httpClient.delete<ApiResponse<null>>(`${SPORT_CLASSES_BASE_PATH}/${id}`);
  },

  async listFutureScheduledSessions(sportClassId: number): Promise<FutureClassSessionSummary[]> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockListFutureScheduledSessions(sportClassId));
    }
    const { data } = await httpClient.get<ApiResponse<FutureClassSessionSummary[]>>(
      CLASS_SESSIONS_BASE_PATH,
      {
        params: {
          sportClassId,
          startDate: toDateKeyVN(),
          status: ClassSessionStatus.SCHEDULED,
        },
      },
    );
    return unwrapApiResponse(data).filter((session) =>
      isUpcomingSessionVN(session.sessionDate, session.startTime),
    );
  },

  async listFutureScheduledSessionsByRoom(roomId: number): Promise<FutureClassSessionSummary[]> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockListFutureScheduledSessionsByRoom(roomId));
    }
    const { data } = await httpClient.get<ApiResponse<FutureClassSessionSummary[]>>(
      CLASS_SESSIONS_BASE_PATH,
      {
        params: {
          roomId,
          startDate: toDateKeyVN(),
          status: ClassSessionStatus.SCHEDULED,
        },
      },
    );
    return unwrapApiResponse(data).filter((session) =>
      isUpcomingSessionVN(session.sessionDate, session.startTime),
    );
  },
};
