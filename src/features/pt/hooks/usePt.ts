import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserRole } from '@/shared/constants/enums';
import { ptApi } from '@/features/pt/api/ptApi';
import type {
  PtAvailabilityCopyRequest,
  PtAvailabilityRequest,
  PtBookingFilters,
  PtBookingRequest,
} from '@/features/pt/types';

const ROOT = ['pt'] as const;

export function usePtCoaches() {
  return useQuery({
    queryKey: [...ROOT, 'coaches'],
    queryFn: ({ signal }) => ptApi.listCoaches(signal),
  });
}

/** Giờ trống thay đổi theo người khác đặt nên luôn lấy mới. */
export function usePtSlots(coachId: number | null, date: string, subscriptionId: number | null) {
  return useQuery({
    queryKey: [...ROOT, 'slots', coachId, date, subscriptionId],
    queryFn: ({ signal }) => ptApi.listSlots(coachId ?? 0, date, subscriptionId ?? 0, signal),
    enabled: coachId !== null && subscriptionId !== null && date !== '',
    staleTime: 0,
  });
}

export function usePtAvailabilities(
  filters: { coachId?: number; fromDate: string; toDate: string },
  enabled = true,
) {
  return useQuery({
    queryKey: [...ROOT, 'availabilities', filters],
    queryFn: ({ signal }) => ptApi.listAvailabilities(filters, signal),
    enabled,
    staleTime: 0,
  });
}

/** Lịch hẹn theo vai trò: hội viên của mình, HLV của mình, nhân viên toàn trung tâm. */
export function usePtBookings(role: UserRole, userId: number, filters: PtBookingFilters) {
  return useQuery({
    queryKey: [...ROOT, 'bookings', role, userId, filters],
    queryFn: ({ signal }) => {
      if (role === UserRole.MEMBER) return ptApi.listMyBookings(userId, signal);
      if (role === UserRole.COACH) return ptApi.listCoachBookings(userId, filters, signal);
      return ptApi.listBookings(filters, signal);
    },
    staleTime: 0,
  });
}

/** Gói của chính hội viên, hoặc của hội viên lễ tân đang đặt hộ. */
export function usePtSubscriptions(memberId: number | null, self: boolean) {
  return useQuery({
    queryKey: [...ROOT, 'subscriptions', memberId, self],
    queryFn: ({ signal }) =>
      self
        ? ptApi.listMySubscriptions(memberId ?? 0, signal)
        : ptApi.listMemberSubscriptions(memberId ?? 0, signal),
    enabled: memberId !== null,
    staleTime: 0,
  });
}

export function usePtUserSearch(
  role: typeof UserRole.MEMBER | typeof UserRole.COACH,
  keyword: string,
  enabled = true,
) {
  return useQuery({
    queryKey: [...ROOT, 'users', role, keyword],
    queryFn: ({ signal }) => ptApi.searchUsers(role, keyword, signal),
    enabled,
  });
}

/** Mọi thao tác ghi làm mới cả nhánh ['pt']: giờ trống, số buổi còn lại và danh sách lịch hẹn. */
function usePtMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ROOT }),
        queryClient.invalidateQueries({ queryKey: ['subscriptions'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard', 'member-subscriptions'] }),
      ]),
  });
}

export const useBookPt = (role: UserRole) =>
  usePtMutation((payload: PtBookingRequest) => ptApi.book(payload, role));
export const useCancelPt = () => usePtMutation(ptApi.cancel);
export const useUpdatePtStatus = () => usePtMutation(ptApi.updateStatus);
export const useCreateAvailability = () =>
  usePtMutation((payload: PtAvailabilityRequest) => ptApi.createAvailability(payload));
export const useCopyAvailability = () =>
  usePtMutation((payload: PtAvailabilityCopyRequest) => ptApi.copyAvailability(payload));
export const useDeleteAvailability = () => usePtMutation(ptApi.deleteAvailability);
