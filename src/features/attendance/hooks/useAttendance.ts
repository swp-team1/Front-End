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

/** Danh sách học viên của buổi, kèm kết quả điểm danh. */
export function useSessionStudents(sessionId: number) {
  return useQuery({
    queryKey: [...ROOT, 'students', sessionId],
    queryFn: ({ signal }) => attendanceApi.listStudents(sessionId, signal),
    staleTime: 0,
  });
}

export function useMarkAttendance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: attendanceApi.mark,
    // Lỗi 409 "đã điểm danh" cũng cần tải lại để thấy bản ghi người khác vừa tạo.
    onSettled: async (_, __, { classSessionId }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ROOT }),
        queryClient.invalidateQueries({
          queryKey: ['schedule', 'session', classSessionId, 'students'],
        }),
      ]);
    },
  });
}

export function useMyAttendance(memberId: number) {
  return useQuery({
    queryKey: [...ROOT, 'me', memberId],
    queryFn: ({ signal }) => attendanceApi.listMyHistory(memberId, signal),
    staleTime: 0,
  });
}
