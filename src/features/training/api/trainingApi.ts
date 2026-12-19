import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import type { TrainingAssignmentStatus, TrainingPlanStatus } from '@/shared/constants/enums';
import type { ApiResponse } from '@/shared/types/api';
import type {
  CreateAssignmentRequest,
  CreateRecordRequest,
  TrainingAssignment,
  TrainingClass,
  TrainingMember,
  TrainingPlan,
  TrainingPlanRequest,
  TrainingRecord,
  TrainingSession,
} from '@/features/training/types';

const PATH = '/api/v1/training';
// BE trả 403 khi học viên không thuộc giáo án: hiện lỗi tại form, không chuyển sang trang /403.
const FORM = {
  formForbiddenMessages: [
    'Coach is not assigned to the target sport class',
    'Member is not assigned to this training plan',
    'Member is not enrolled in the target sport class',
  ],
} as const;

async function get<T>(
  url: string,
  params?: Record<string, string | number | boolean>,
  signal?: AbortSignal,
): Promise<T> {
  const { data } = await httpClient.get<ApiResponse<T>>(url, { params, signal });
  return unwrapApiResponse(data);
}

const mock = () => import('@/mocks/trainingMock');

export const trainingApi = {
  /** COACH: GET /training/plans/mine. MEMBER: GET /training/plans/me (chỉ ACTIVE, COMPLETED) */
  async listPlans(userId: number, isCoach: boolean, signal?: AbortSignal): Promise<TrainingPlan[]> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await (await mock()).mockListPlans(userId, isCoach));
    }
    return get(`${PATH}/plans/${isCoach ? 'mine' : 'me'}`, undefined, signal);
  },

  /** COACH: POST /training/plans → DRAFT, hoặc PUT /training/plans/{id} */
  async savePlan(
    coachId: number,
    planId: number | null,
    payload: TrainingPlanRequest,
  ): Promise<TrainingPlan> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await (await mock()).mockSavePlan(coachId, planId, payload));
    }
    const { data } =
      planId === null
        ? await httpClient.post<ApiResponse<TrainingPlan>>(`${PATH}/plans`, payload, FORM)
        : await httpClient.put<ApiResponse<TrainingPlan>>(`${PATH}/plans/${planId}`, payload, FORM);
    return unwrapApiResponse(data);
  },

  /** COACH: PATCH /training/plans/{id}/status */
  async updatePlanStatus(planId: number, status: TrainingPlanStatus): Promise<TrainingPlan> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await (await mock()).mockUpdatePlanStatus(planId, status));
    }
    const { data } = await httpClient.patch<ApiResponse<TrainingPlan>>(
      `${PATH}/plans/${planId}/status`,
      { status },
    );
    return unwrapApiResponse(data);
  },

  /**
   * COACH: GET /training/members → hội viên đang hoạt động.
   * Có sportClassId → chỉ hội viên có lượt đặt CONFIRMED của lớp, và Coach phải dạy lớp đó.
   */
  async listMembers(sportClassId: number | null, signal?: AbortSignal): Promise<TrainingMember[]> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await (await mock()).mockListTrainingMembers(sportClassId));
    }
    const { data } = await httpClient.get<ApiResponse<TrainingMember[]>>(`${PATH}/members`, {
      params: sportClassId === null ? undefined : { sportClassId },
      signal,
      ...FORM,
    });
    return unwrapApiResponse(data);
  },

  /** COACH: POST /training/plans/{id}/assignments */
  async createAssignment(
    planId: number,
    payload: CreateAssignmentRequest,
  ): Promise<TrainingAssignment> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await (await mock()).mockCreateAssignment(planId, payload));
    }
    const { data } = await httpClient.post<ApiResponse<TrainingAssignment>>(
      `${PATH}/plans/${planId}/assignments`,
      payload,
      FORM,
    );
    return unwrapApiResponse(data);
  },

  /** MEMBER: GET /training/assignments/me */
  async listMyAssignments(memberId: number, signal?: AbortSignal): Promise<TrainingAssignment[]> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await (await mock()).mockListAssignments(memberId));
    }
    return get(`${PATH}/assignments/me`, undefined, signal);
  },

  /** MEMBER: PATCH /training/assignments/{id}/status, chỉ tiến lên */
  async updateAssignmentStatus(
    id: number,
    status: TrainingAssignmentStatus,
  ): Promise<TrainingAssignment> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await (await mock()).mockUpdateAssignmentStatus(id, status));
    }
    const { data } = await httpClient.patch<ApiResponse<TrainingAssignment>>(
      `${PATH}/assignments/${id}/status`,
      { status },
    );
    return unwrapApiResponse(data);
  },

  /** COACH: POST /training/plans/{id}/records */
  async createRecord(planId: number, payload: CreateRecordRequest): Promise<TrainingRecord> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await (await mock()).mockCreateRecord(planId, payload));
    }
    const { data } = await httpClient.post<ApiResponse<TrainingRecord>>(
      `${PATH}/plans/${planId}/records`,
      payload,
      FORM,
    );
    return unwrapApiResponse(data);
  },

  /** COACH: GET /training/records/coach. MEMBER: GET /training/records/me */
  async listRecords(
    userId: number,
    isCoach: boolean,
    signal?: AbortSignal,
  ): Promise<TrainingRecord[]> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await (await mock()).mockListRecords(userId, isCoach));
    }
    return get(`${PATH}/records/${isCoach ? 'coach' : 'me'}`, undefined, signal);
  },

  /** COACH: GET /class-sessions?coachId= để biết mình dạy lớp nào và có những buổi nào. */
  async listCoachSessions(
    coachId: number,
    startDate: string,
    endDate: string,
    signal?: AbortSignal,
  ): Promise<TrainingSession[]> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await (await mock()).mockListCoachSessions(startDate, endDate));
    }
    return get('/api/v1/class-sessions', { coachId, startDate, endDate }, signal);
  },

  /** MEMBER: GET /sport-classes để đổi sportClassId thành tên lớp. */
  async listClasses(signal?: AbortSignal): Promise<TrainingClass[]> {
    if (USE_MOCK_API) return unwrapApiResponse(await (await mock()).mockListTrainingClasses());
    return get('/api/v1/sport-classes', undefined, signal);
  },
};
