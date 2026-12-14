import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AccountStatus, UserRole } from '@/shared/constants/enums';
import { usersApi } from '@/features/users/api/usersApi';
import type { AuditLogQuery, CreateUserRequest, UserListQuery } from '@/features/users/types';

export const USER_QUERY_KEYS = {
  all: ['users'] as const,
  list: (query: UserListQuery) => ['users', 'list', query] as const,
  auditLogs: (query: AuditLogQuery) => ['users', 'audit-logs', query] as const,
};

export function useUsersList(query: UserListQuery, enabled = true) {
  return useQuery({
    staleTime: 0,
    queryKey: USER_QUERY_KEYS.list(query),
    queryFn: () => usersApi.list(query),
    enabled,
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

export function useUpdateUserRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { userId: number; role: UserRole }) =>
      usersApi.updateRole(params.userId, params.role),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.all });
    },
  });
}

export function useUpdateUserStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { userId: number; accountStatus: AccountStatus }) =>
      usersApi.updateStatus(params.userId, params.accountStatus),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.all });
    },
  });
}

export function useAuditLogs(query: AuditLogQuery, enabled = true) {
  return useQuery({
    staleTime: 0,
    queryKey: USER_QUERY_KEYS.auditLogs(query),
    queryFn: () => usersApi.getAuditLogs(query),
    enabled,
  });
}
