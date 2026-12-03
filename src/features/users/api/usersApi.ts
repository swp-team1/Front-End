import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import type { UserRole } from '@/shared/constants/enums';
import type { ApiResponse } from '@/shared/types/api';
import {
  mockCreateUser,
  mockFetchAuditLogs,
  mockFetchRolePermissions,
  mockFetchUsers,
  mockFetchUserSummary,
  mockToggleUserStatus,
  mockUpdateRolePermission,
  mockUpdateUser,
} from '@/mocks/usersMock';
import type {
  AuditLogItem,
  CreateUserRequest,
  PermissionAction,
  RolePermissionMatrix,
  UpdateUserRequest,
  UserItem,
  UserListQuery,
  UserListResponse,
  UserSummaryStats,
} from '@/features/users/types';

export const usersApi = {
  async list(query: UserListQuery): Promise<UserListResponse> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockFetchUsers(query));
    }
    const { data } = await httpClient.get<ApiResponse<UserListResponse>>('/api/v1/users', {
      params: query,
    });
    return unwrapApiResponse(data);
  },

  async summary(): Promise<UserSummaryStats> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockFetchUserSummary());
    }
    const { data } = await httpClient.get<ApiResponse<UserSummaryStats>>('/api/v1/users/summary');
    return unwrapApiResponse(data);
  },

  async create(payload: CreateUserRequest): Promise<UserItem> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockCreateUser(payload));
    }
    const { data } = await httpClient.post<ApiResponse<UserItem>>('/api/v1/users', payload);
    return unwrapApiResponse(data);
  },

  async update(payload: UpdateUserRequest): Promise<UserItem> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockUpdateUser(payload));
    }
    const { data } = await httpClient.put<ApiResponse<UserItem>>(
      `/api/v1/users/${payload.id}`,
      payload,
    );
    return unwrapApiResponse(data);
  },

  async toggleStatus(userId: number): Promise<UserItem> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockToggleUserStatus(userId));
    }
    const { data } = await httpClient.patch<ApiResponse<UserItem>>(
      `/api/v1/users/${userId}/toggle-status`,
    );
    return unwrapApiResponse(data);
  },

  async getRolePermissions(role: UserRole): Promise<RolePermissionMatrix> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockFetchRolePermissions(role));
    }
    const { data } = await httpClient.get<ApiResponse<RolePermissionMatrix>>(
      `/api/v1/roles/${role}/permissions`,
    );
    return unwrapApiResponse(data);
  },

  async updateRolePermission(params: {
    role: UserRole;
    moduleKey: string;
    action: PermissionAction;
    enabled: boolean;
  }): Promise<RolePermissionMatrix> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockUpdateRolePermission(params));
    }
    const { data } = await httpClient.patch<ApiResponse<RolePermissionMatrix>>(
      `/api/v1/roles/${params.role}/permissions`,
      {
        moduleKey: params.moduleKey,
        action: params.action,
        enabled: params.enabled,
      },
    );
    return unwrapApiResponse(data);
  },

  async getAuditLogs(limit?: number): Promise<AuditLogItem[]> {
    if (USE_MOCK_API) {
      return unwrapApiResponse(await mockFetchAuditLogs(limit));
    }
    const { data } = await httpClient.get<ApiResponse<AuditLogItem[]>>('/api/v1/audit-logs', {
      params: limit ? { limit } : undefined,
    });
    return unwrapApiResponse(data);
  },
};
