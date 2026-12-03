import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import type { AccountStatus, UserRole } from '@/shared/constants/enums';
import type { ApiResponse, PaginatedData } from '@/shared/types/api';
import {
  mockCreateUser,
  mockFetchAuditLogs,
  mockFetchUsers,
  mockUpdateUserRole,
  mockUpdateUserStatus,
} from '@/mocks/usersMock';
import type {
  AuditLogItem,
  CreateUserRequest,
  UserItem,
  UserListQuery,
  UserListResponse,
} from '@/features/users/types';

export const usersApi = {
  // GET /api/v1/users?role=&status=&keyword=&page=&size=  (Manager, Receptionist)
  async list(query: UserListQuery): Promise<UserListResponse> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockFetchUsers(query));
    }
    const { data } = await httpClient.get<ApiResponse<UserListResponse>>('/api/v1/users', {
      params: query, // axios tự bỏ các tham số undefined
    });
    return unwrapApiResponse(data);
  },

  // POST /api/v1/users  (Manager) — BR01 email trùng, BR17 do BE kiểm tra
  async create(payload: CreateUserRequest): Promise<UserItem> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockCreateUser(payload));
    }
    const { data } = await httpClient.post<ApiResponse<UserItem>>('/api/v1/users', payload);
    return unwrapApiResponse(data);
  },

  // PATCH /api/v1/users/{id}/role  (Manager) — BE ghi audit log ROLE_CHANGE
  async updateRole(userId: number, role: UserRole): Promise<UserItem> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockUpdateUserRole(userId, role));
    }
    const { data } = await httpClient.patch<ApiResponse<UserItem>>(`/api/v1/users/${userId}/role`, {
      role,
    });
    return unwrapApiResponse(data);
  },

  // PATCH /api/v1/users/{id}/status  (Manager) — BR18: INACTIVE/LOCKED không đăng nhập được
  async updateStatus(userId: number, accountStatus: AccountStatus): Promise<UserItem> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockUpdateUserStatus(userId, accountStatus));
    }
    const { data } = await httpClient.patch<ApiResponse<UserItem>>(
      `/api/v1/users/${userId}/status`,
      { accountStatus },
    );
    return unwrapApiResponse(data);
  },

  // GET /api/v1/audit-logs  (Manager) — BE CHƯA CÓ, path theo BE_Design §3
  async getAuditLogs(limit: number): Promise<AuditLogItem[]> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockFetchAuditLogs(limit));
    }
    const { data } = await httpClient.get<ApiResponse<PaginatedData<AuditLogItem>>>(
      '/api/v1/audit-logs',
      { params: { page: 0, size: limit } },
    );
    return unwrapApiResponse(data).items;
  },
};
