import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import { AccountStatus, UserRole } from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse, type PaginatedData } from '@/shared/types/api';
import {
  mapSupportRequestDto,
  type CreateSupportRequestDto,
  type CreateSupportTicketRequest,
  type StaffSupportListParams,
  type SupportRequestRecord,
  type SupportRequestResponseDto,
  type SupportTicketItem,
  type SupportTicketListQuery,
  type SupportUserOption,
  type UpdateSupportStatusRequestDto,
  type UpdateSupportTicketRequest,
} from '@/features/support/types';

interface UserSummaryDto {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
}

function assertRealApiMode() {
  if (USE_MOCK_API) {
    throw new ApiClientError(
      501,
      'Endpoint hỗ trợ API thật chỉ hoạt động khi VITE_USE_MOCK=false.',
    );
  }
}

async function loadSupportMock() {
  if (!USE_MOCK_API) {
    throw new ApiClientError(501, 'Phương thức mock không khả dụng ở chế độ API thật.');
  }
  return import('@/mocks/supportMock');
}

function mapUserSummary(dto: UserSummaryDto): SupportUserOption {
  return {
    id: dto.id,
    fullName: dto.fullName,
    email: dto.email,
    phone: dto.phone,
    role: dto.role,
  };
}

export const supportApi = {
  // --------------------------------------------------------------------------
  // Legacy Mock-Mode Methods (VITE_USE_MOCK=true)
  // --------------------------------------------------------------------------
  async list(query: SupportTicketListQuery): Promise<SupportTicketItem[]> {
    const { mockFetchSupportTickets } = await loadSupportMock();
    return unwrapApiResponse(await mockFetchSupportTickets(query));
  },

  async create(payload: CreateSupportTicketRequest): Promise<SupportTicketItem> {
    const { mockCreateSupportTicket } = await loadSupportMock();
    return unwrapApiResponse(await mockCreateSupportTicket(payload));
  },

  async update(payload: UpdateSupportTicketRequest): Promise<SupportTicketItem> {
    const { mockUpdateSupportTicket } = await loadSupportMock();
    return unwrapApiResponse(await mockUpdateSupportTicket(payload));
  },

  // --------------------------------------------------------------------------
  // Real Back-End API Methods (VITE_USE_MOCK=false) — 7 endpoints §17
  // --------------------------------------------------------------------------

  /** 17.1 POST /api/v1/support-requests (MEMBER) */
  async createMyRequest(payload: CreateSupportRequestDto): Promise<SupportRequestRecord> {
    assertRealApiMode();
    const { data } = await httpClient.post<ApiResponse<SupportRequestResponseDto>>(
      '/api/v1/support-requests',
      payload,
    );
    return mapSupportRequestDto(unwrapApiResponse(data));
  },

  /** 17.2 POST /api/v1/support-requests/members/{memberId} (MANAGER, RECEPTIONIST) */
  async createForMember(
    memberId: number,
    payload: CreateSupportRequestDto,
  ): Promise<SupportRequestRecord> {
    assertRealApiMode();
    const { data } = await httpClient.post<ApiResponse<SupportRequestResponseDto>>(
      `/api/v1/support-requests/members/${memberId}`,
      payload,
    );
    return mapSupportRequestDto(unwrapApiResponse(data));
  },

  /** 17.3 GET /api/v1/support-requests/me (MEMBER) */
  async listMyRequests(signal?: AbortSignal): Promise<SupportRequestRecord[]> {
    assertRealApiMode();
    const { data } = await httpClient.get<ApiResponse<SupportRequestResponseDto[]>>(
      '/api/v1/support-requests/me',
      { signal },
    );
    return unwrapApiResponse(data).map(mapSupportRequestDto);
  },

  /** 17.4 GET /api/v1/support-requests (MANAGER, RECEPTIONIST) */
  async listStaffRequests(
    params: StaffSupportListParams = {},
    signal?: AbortSignal,
  ): Promise<SupportRequestRecord[]> {
    assertRealApiMode();
    const queryParams: Record<string, string> = {};
    if (params.status && params.status !== 'ALL') {
      queryParams.status = params.status;
    }
    if (params.category && params.category !== 'ALL') {
      queryParams.category = params.category;
    }
    if (params.priority && params.priority !== 'ALL') {
      queryParams.priority = params.priority;
    }

    const { data } = await httpClient.get<ApiResponse<SupportRequestResponseDto[]>>(
      '/api/v1/support-requests',
      { params: queryParams, signal },
    );
    return unwrapApiResponse(data).map(mapSupportRequestDto);
  },

  /** 17.5 GET /api/v1/support-requests/{requestId} (Authenticated) */
  async getRequestById(requestId: number, signal?: AbortSignal): Promise<SupportRequestRecord> {
    assertRealApiMode();
    const { data } = await httpClient.get<ApiResponse<SupportRequestResponseDto>>(
      `/api/v1/support-requests/${requestId}`,
      { signal },
    );
    return mapSupportRequestDto(unwrapApiResponse(data));
  },

  /** 17.6 PATCH /api/v1/support-requests/{requestId}/assign?staffId=... (MANAGER, RECEPTIONIST) */
  async assignRequest(requestId: number, staffId?: number): Promise<SupportRequestRecord> {
    assertRealApiMode();
    const { data } = await httpClient.patch<ApiResponse<SupportRequestResponseDto>>(
      `/api/v1/support-requests/${requestId}/assign`,
      undefined,
      { params: staffId !== undefined ? { staffId } : undefined },
    );
    return mapSupportRequestDto(unwrapApiResponse(data));
  },

  /** 17.7 PATCH /api/v1/support-requests/{requestId}/status (MANAGER, RECEPTIONIST) */
  async updateRequestStatus(
    requestId: number,
    payload: UpdateSupportStatusRequestDto,
  ): Promise<SupportRequestRecord> {
    assertRealApiMode();
    const { data } = await httpClient.patch<ApiResponse<SupportRequestResponseDto>>(
      `/api/v1/support-requests/${requestId}/status`,
      payload,
    );
    return mapSupportRequestDto(unwrapApiResponse(data));
  },

  /** GET /api/v1/users?role=MEMBER&status=ACTIVE — tra cứu học viên khi lễ tân/quản lý tạo hộ */
  async searchMembers(keyword: string, signal?: AbortSignal): Promise<SupportUserOption[]> {
    assertRealApiMode();
    const { data } = await httpClient.get<ApiResponse<PaginatedData<UserSummaryDto>>>(
      '/api/v1/users',
      {
        params: {
          role: UserRole.MEMBER,
          status: AccountStatus.ACTIVE,
          keyword: keyword.trim() || undefined,
          page: 0,
          size: 20,
        },
        signal,
      },
    );
    return unwrapApiResponse(data).items.map(mapUserSummary);
  },

  /** GET /api/v1/users?role=RECEPTIONIST|MANAGER&status=ACTIVE — danh sách nhân viên có thể phân công */
  async listAssignableStaff(signal?: AbortSignal): Promise<SupportUserOption[]> {
    assertRealApiMode();
    const [receptionistsRes, managersRes] = await Promise.all([
      httpClient.get<ApiResponse<PaginatedData<UserSummaryDto>>>('/api/v1/users', {
        params: { role: UserRole.RECEPTIONIST, status: AccountStatus.ACTIVE, page: 0, size: 50 },
        signal,
      }),
      httpClient.get<ApiResponse<PaginatedData<UserSummaryDto>>>('/api/v1/users', {
        params: { role: UserRole.MANAGER, status: AccountStatus.ACTIVE, page: 0, size: 50 },
        signal,
      }),
    ]);

    const seen = new Map<number, SupportUserOption>();
    for (const item of [
      ...unwrapApiResponse(receptionistsRes.data).items,
      ...unwrapApiResponse(managersRes.data).items,
    ]) {
      if (!seen.has(item.id)) {
        seen.set(item.id, mapUserSummary(item));
      }
    }
    return Array.from(seen.values());
  },
};
