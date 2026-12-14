import { useQuery } from '@tanstack/react-query';
import type { PaymentStatus } from '@/shared/constants/enums';
import { dashboardApi } from '@/features/dashboard/api/dashboardApi';

// staleTime 0: vừa thanh toán hoặc đặt buổi ở trang khác rồi quay về thì tải lại ngay,
// trong lúc tải vẫn hiện số cũ.
const FRESH = { staleTime: 0 } as const;

export function usePaymentQueue(status: PaymentStatus) {
  return useQuery({
    queryKey: ['dashboard', 'payments', status],
    queryFn: ({ signal }) => dashboardApi.listPayments(status, signal),
    ...FRESH,
  });
}

export function useOpenSupport() {
  return useQuery({
    queryKey: ['dashboard', 'support'],
    queryFn: ({ signal }) => dashboardApi.listOpenSupport(signal),
    ...FRESH,
  });
}

export function useWeekSessions(weekStart: string, coachId?: number) {
  return useQuery({
    queryKey: ['dashboard', 'week', weekStart, coachId ?? 'all'],
    queryFn: ({ signal }) => dashboardApi.listWeekSessions(weekStart, coachId, signal),
    ...FRESH,
  });
}

export function useSession(id: number | undefined) {
  return useQuery({
    queryKey: ['dashboard', 'session', id],
    queryFn: ({ signal }) => dashboardApi.getSession(id as number, signal),
    enabled: id !== undefined,
    ...FRESH,
  });
}

export function useRevenueOverview() {
  return useQuery({
    queryKey: ['dashboard', 'revenue'],
    queryFn: ({ signal }) => dashboardApi.getRevenueOverview(signal),
    ...FRESH,
  });
}

export function useOccupancy(weekStart: string) {
  return useQuery({
    queryKey: ['dashboard', 'occupancy', weekStart],
    queryFn: ({ signal }) => dashboardApi.listOccupancy(weekStart, signal),
    ...FRESH,
  });
}

export function useMySubscriptions(memberId: number) {
  return useQuery({
    queryKey: ['subscriptions', 'dashboard', 'me', memberId],
    queryFn: ({ signal }) => dashboardApi.listMySubscriptions(memberId, signal),
    ...FRESH,
  });
}

export function useMyPayments(memberId: number) {
  return useQuery({
    queryKey: ['payments', 'dashboard', 'me', memberId],
    queryFn: ({ signal }) => dashboardApi.listMyPayments(memberId, signal),
    ...FRESH,
  });
}

export function useMyBookings(memberId: number) {
  return useQuery({
    queryKey: ['dashboard', 'my-bookings', memberId],
    queryFn: ({ signal }) => dashboardApi.listMyBookings(memberId, signal),
    ...FRESH,
  });
}

export function useMemberSearch(keyword: string) {
  return useQuery({
    queryKey: ['dashboard', 'members', keyword],
    queryFn: ({ signal }) => dashboardApi.searchMembers(keyword, signal),
    enabled: keyword !== '',
    ...FRESH,
  });
}

export function useMemberSubscriptions(memberId: number) {
  return useQuery({
    queryKey: ['dashboard', 'member-subscriptions', memberId],
    queryFn: ({ signal }) => dashboardApi.listMemberSubscriptions(memberId, signal),
    ...FRESH,
  });
}
