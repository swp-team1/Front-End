import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { attendanceApi } from '@/features/attendance/api/attendanceApi';

const ROOT = ['attendance'] as const;

export function useAttendanceSessions(dateKey: string, coachId?: number) {
  return useQuery({
    queryKey: [...ROOT, 'sessions', dateKey, coachId ?? 'all'],
    queryFn: ({ signal }) => attendanceApi.listSessions(dateKey, coachId, signal),
    staleTime: 0,
  });
}

/** Coach không có quyền gọi GET /bookings nên truyền enabled = false. */
export function useRoster(sessionId: number, enabled: boolean) {
  return useQuery({
    queryKey: [...ROOT, 'roster', sessionId],
    queryFn: ({ signal }) => attendanceApi.listRoster(sessionId, signal),
    enabled,
    staleTime: 0,
  });
}

export function useSessionAttendance(sessionId: number) {
  return useQuery({
    queryKey: [...ROOT, 'session', sessionId],
    queryFn: ({ signal }) => attendanceApi.listForSession(sessionId, signal),
    staleTime: 0,
  });
}

export function useCheckIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: attendanceApi.checkIn,
    // Lỗi 409 "đã điểm danh" cũng cần tải lại để thấy bản ghi người khác vừa tạo.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ROOT }),
  });
}

export function useMyAttendance(memberId: number) {
  return useQuery({
    queryKey: [...ROOT, 'me', memberId],
    queryFn: ({ signal }) => attendanceApi.listMyHistory(memberId, signal),
    staleTime: 0,
  });
}
