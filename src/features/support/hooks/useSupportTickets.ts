import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supportApi } from '@/features/support/api/supportApi';
import type {
  CreateSupportRequestDto,
  CreateSupportTicketRequest,
  StaffSupportListParams,
  SupportTicketListQuery,
  UpdateSupportStatusRequestDto,
  UpdateSupportTicketRequest,
} from '@/features/support/types';

export const SUPPORT_QUERY_KEYS = {
  all: ['support-tickets'] as const,
  list: (query: SupportTicketListQuery) => ['support-tickets', 'list', query] as const,
  staffList: (params: StaffSupportListParams) => ['support-tickets', 'staff', params] as const,
  myList: () => ['support-tickets', 'me'] as const,
  detail: (requestId: number) => ['support-tickets', 'detail', requestId] as const,
  memberLookup: (keyword: string) => ['support-tickets', 'members', keyword] as const,
  staffLookup: () => ['support-tickets', 'staff-users'] as const,
};

// ----------------------------------------------------------------------------
// Legacy Mock-Mode Hooks
// ----------------------------------------------------------------------------

export function useSupportTickets(query: SupportTicketListQuery) {
  return useQuery({
    queryKey: SUPPORT_QUERY_KEYS.list(query),
    queryFn: () => supportApi.list(query),
  });
}

export function useCreateSupportTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSupportTicketRequest) => supportApi.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SUPPORT_QUERY_KEYS.all });
    },
  });
}

export function useUpdateSupportTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateSupportTicketRequest) => supportApi.update(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SUPPORT_QUERY_KEYS.all });
    },
  });
}

// ----------------------------------------------------------------------------
// Real Back-End API Hooks
// ----------------------------------------------------------------------------

export function useStaffSupportRequests(params: StaffSupportListParams) {
  return useQuery({
    queryKey: SUPPORT_QUERY_KEYS.staffList(params),
    staleTime: 0,
    queryFn: ({ signal }) => supportApi.listStaffRequests(params, signal),
  });
}

export function useMySupportRequests() {
  return useQuery({
    queryKey: SUPPORT_QUERY_KEYS.myList(),
    staleTime: 0,
    queryFn: ({ signal }) => supportApi.listMyRequests(signal),
  });
}

export function useSupportRequestDetail(requestId: number | null) {
  return useQuery({
    queryKey: SUPPORT_QUERY_KEYS.detail(requestId ?? -1),
    staleTime: 0,
    queryFn: ({ signal }) => supportApi.getRequestById(requestId as number, signal),
    enabled: requestId !== null,
  });
}

export function useSupportMemberLookup(keyword: string, enabled: boolean) {
  return useQuery({
    queryKey: SUPPORT_QUERY_KEYS.memberLookup(keyword),
    queryFn: ({ signal }) => supportApi.searchMembers(keyword, signal),
    enabled,
  });
}

export function useSupportAssignableStaff(enabled: boolean) {
  return useQuery({
    queryKey: SUPPORT_QUERY_KEYS.staffLookup(),
    queryFn: ({ signal }) => supportApi.listAssignableStaff(signal),
    enabled,
  });
}

export function useCreateMySupportRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSupportRequestDto) => supportApi.createMyRequest(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SUPPORT_QUERY_KEYS.all });
    },
  });
}

export function useCreateMemberSupportRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, payload }: { memberId: number; payload: CreateSupportRequestDto }) =>
      supportApi.createForMember(memberId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SUPPORT_QUERY_KEYS.all });
    },
  });
}

export function useAssignSupportRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ requestId, staffId }: { requestId: number; staffId?: number }) =>
      supportApi.assignRequest(requestId, staffId),
    onSuccess: (updated) => {
      queryClient.setQueryData(SUPPORT_QUERY_KEYS.detail(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: SUPPORT_QUERY_KEYS.all });
    },
  });
}

export function useUpdateSupportRequestStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      requestId,
      payload,
    }: {
      requestId: number;
      payload: UpdateSupportStatusRequestDto;
    }) => supportApi.updateRequestStatus(requestId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(SUPPORT_QUERY_KEYS.detail(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: SUPPORT_QUERY_KEYS.all });
    },
  });
}
