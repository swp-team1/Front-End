import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supportApi } from '@/features/support/api/supportApi';
import type {
  CreateSupportTicketRequest,
  SupportTicketListQuery,
  UpdateSupportTicketRequest,
} from '@/features/support/types';

export const SUPPORT_QUERY_KEYS = {
  all: ['support-tickets'] as const,
  list: (query: SupportTicketListQuery) => ['support-tickets', 'list', query] as const,
};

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
