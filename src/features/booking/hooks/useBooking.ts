import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bookingApi } from '@/features/booking/api/bookingApi';
import type {
  BookingMember,
  BookingRecord,
  BookingViewer,
  CreateBookingRequest,
} from '@/features/booking/types';

// staleTime 0: số chỗ, số buổi còn lại đổi theo thao tác của người khác nên mở lại là tải lại.
const queryOptions = { retry: false, staleTime: 0 } as const;

export function useBookingData(
  viewer: BookingViewer,
  memberId: number | undefined,
  weekStart: string,
  sessionId: number | undefined,
  keyword: string | null,
) {
  const actor = [viewer.role, viewer.id] as const;
  const week = useQuery({
    queryKey: ['booking', 'schedule', ...actor, 'week', weekStart],
    queryFn: ({ signal }) => bookingApi.week(weekStart, signal),
    ...queryOptions,
  });
  const session = useQuery({
    queryKey: ['booking', 'schedule', ...actor, 'session', sessionId],
    queryFn: ({ signal }) => bookingApi.session(sessionId!, signal),
    enabled: sessionId !== undefined,
    ...queryOptions,
  });
  const members = useQuery({
    queryKey: ['booking', 'members', ...actor, keyword],
    queryFn: ({ signal }) => bookingApi.members(keyword ?? '', signal),
    enabled: keyword !== null,
    ...queryOptions,
  });
  const subscriptions = useQuery({
    queryKey: ['subscriptions', 'booking', ...actor, memberId],
    queryFn: ({ signal }) => bookingApi.subscriptions(viewer, memberId!, signal),
    enabled: memberId !== undefined,
    ...queryOptions,
  });
  const bookings = useQuery({
    queryKey: ['booking', 'records', ...actor, memberId],
    queryFn: ({ signal }) => bookingApi.bookings(viewer, memberId!, signal),
    enabled: memberId !== undefined,
    ...queryOptions,
  });
  return { week, session, members, subscriptions, bookings };
}

export function useBookingActions(viewer: BookingViewer) {
  const client = useQueryClient();
  function refresh() {
    return Promise.all([
      client.invalidateQueries({ queryKey: ['booking'] }),
      client.invalidateQueries({ queryKey: ['schedule'] }),
      client.invalidateQueries({ queryKey: ['subscriptions'] }),
    ]);
  }
  const create = useMutation({
    mutationFn: ({ member, payload }: { member: BookingMember; payload: CreateBookingRequest }) =>
      bookingApi.create(viewer, member, payload),
    retry: false,
    onSettled: refresh,
  });
  const cancel = useMutation({
    mutationFn: ({
      memberId,
      booking,
      reason,
    }: {
      memberId: number;
      booking: BookingRecord;
      reason: string;
    }) => bookingApi.cancel(viewer, memberId, booking, reason),
    retry: false,
    onSettled: refresh,
  });
  return { create, cancel };
}
