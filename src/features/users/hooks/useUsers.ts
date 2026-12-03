import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AccountStatus, UserRole } from '@/shared/constants/enums';
import { usersApi } from '@/features/users/api/usersApi';
import type { CreateUserRequest, UserListQuery } from '@/features/users/types';

export const USER_QUERY_KEYS = {
  all: ['users'] as const,
  list: (query: UserListQuery) => ['users', 'list', query] as const,
  auditLogs: (limit: number) => ['users', 'audit-logs', limit] as const,
};

export function useUsersList(query: UserListQuery) {
  return useQuery({
    queryKey: USER_QUERY_KEYS.list(query),
    queryFn: () => usersApi.list(query),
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

export function useAuditLogs(limit: number, enabled = true) {
  return useQuery({
    queryKey: USER_QUERY_KEYS.auditLogs(limit),
    queryFn: () => usersApi.getAuditLogs(limit),
    enabled,
  });
}
