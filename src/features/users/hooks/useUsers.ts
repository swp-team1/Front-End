import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UserRole } from '@/shared/constants/enums';
import { usersApi } from '@/features/users/api/usersApi';
import type {
  CreateUserRequest,
  PermissionAction,
  UpdateUserRequest,
  UserListQuery,
} from '@/features/users/types';

export const USER_QUERY_KEYS = {
  all: ['users'] as const,
  list: (query: UserListQuery) => ['users', 'list', query] as const,
  summary: ['users', 'summary'] as const,
  permissions: (role: UserRole) => ['users', 'permissions', role] as const,
  auditLogs: (limit?: number) => ['users', 'audit-logs', limit ?? 'all'] as const,
};

export function useUsersList(query: UserListQuery) {
  return useQuery({
    queryKey: USER_QUERY_KEYS.list(query),
    queryFn: () => usersApi.list(query),
  });
}

export function useUserSummary() {
  return useQuery({
    queryKey: USER_QUERY_KEYS.summary,
    queryFn: () => usersApi.summary(),
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateUserRequest) => usersApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.all });
    },
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateUserRequest) => usersApi.update(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.all });
    },
  });
}

export function useToggleUserStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: number) => usersApi.toggleStatus(userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.all });
    },
  });
}

export function useRolePermissions(role: UserRole) {
  return useQuery({
    queryKey: USER_QUERY_KEYS.permissions(role),
    queryFn: () => usersApi.getRolePermissions(role),
  });
}

export function useUpdateRolePermission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      role: UserRole;
      moduleKey: string;
      action: PermissionAction;
      enabled: boolean;
    }) => usersApi.updateRolePermission(params),
    onSuccess: (updated) => {
      queryClient.setQueryData(USER_QUERY_KEYS.permissions(updated.role), updated);
      void queryClient.invalidateQueries({ queryKey: ['users', 'audit-logs'] });
    },
  });
}

export function useAuditLogs(limit?: number) {
  return useQuery({
    queryKey: USER_QUERY_KEYS.auditLogs(limit),
    queryFn: () => usersApi.getAuditLogs(limit),
  });
}
