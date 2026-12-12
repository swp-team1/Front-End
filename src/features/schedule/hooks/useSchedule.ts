import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { scheduleApi } from '@/features/schedule/api/scheduleApi';
import type {
  ClassSessionListQuery,
  ClassSessionRequest,
  CreateScheduleRuleRequest,
  GenerateSessionsParams,
  WeeklyClassSessionQuery,
} from '@/features/schedule/types';

export const SCHEDULE_QUERY_KEYS = {
  all: ['schedule'] as const,
  rules: (sportClassId?: number) => ['schedule', 'rules', sportClassId ?? 'all'] as const,
  sessions: (query: ClassSessionListQuery) => ['schedule', 'sessions', query] as const,
  weekly: (query: WeeklyClassSessionQuery) => ['schedule', 'weekly', query] as const,
  sessionDetail: (id: number) => ['schedule', 'session', id] as const,
  sessionStudents: (sessionId: number) => ['schedule', 'session', sessionId, 'students'] as const,
  disciplines: () => ['schedule', 'disciplines'] as const,
  rooms: () => ['schedule', 'rooms'] as const,
  sportClasses: () => ['schedule', 'sport-classes'] as const,
  coaches: () => ['schedule', 'coaches'] as const,
  myBookings: (memberId: number) => ['schedule', 'my-bookings', memberId] as const,
};

export function useScheduleRules(sportClassId?: number, enabled = true) {
  return useQuery({
    queryKey: SCHEDULE_QUERY_KEYS.rules(sportClassId),
    queryFn: ({ signal }) => scheduleApi.listScheduleRules(sportClassId, signal),
    enabled,
  });
}

export function useClassSessions(query: ClassSessionListQuery, enabled = true) {
  return useQuery({
    queryKey: SCHEDULE_QUERY_KEYS.sessions(query),
    queryFn: ({ signal }) => scheduleApi.listClassSessions(query, signal),
    enabled,
  });
}

export function useWeeklyClassSessions(query: WeeklyClassSessionQuery, enabled = true) {
  return useQuery({
    queryKey: SCHEDULE_QUERY_KEYS.weekly(query),
    queryFn: ({ signal }) => scheduleApi.listWeeklyClassSessions(query, signal),
    enabled,
  });
}

export function useClassSessionDetail(id: number | null) {
  return useQuery({
    queryKey: SCHEDULE_QUERY_KEYS.sessionDetail(id ?? -1),
    queryFn: ({ signal }) => scheduleApi.getClassSessionById(id as number, signal),
    enabled: id !== null,
  });
}

/** FR-26: Danh sách học viên đã xác nhận của buổi học (MANAGER, RECEPTIONIST, hoặc COACH dạy buổi đó). */
export function useSessionStudents(sessionId: number | null, enabled = true) {
  return useQuery({
    queryKey: SCHEDULE_QUERY_KEYS.sessionStudents(sessionId ?? -1),
    queryFn: ({ signal }) => scheduleApi.listSessionStudents(sessionId as number, signal),
    enabled: sessionId !== null && enabled,
    staleTime: 0,
  });
}

export function useScheduleDisciplines() {
  return useQuery({
    queryKey: SCHEDULE_QUERY_KEYS.disciplines(),
    queryFn: ({ signal }) => scheduleApi.listDisciplines(signal),
    staleTime: 5 * 60 * 1000,
  });
}

export function useScheduleRooms() {
  return useQuery({
    queryKey: SCHEDULE_QUERY_KEYS.rooms(),
    queryFn: ({ signal }) => scheduleApi.listRooms(signal),
    staleTime: 5 * 60 * 1000,
  });
}

export function useScheduleSportClasses() {
  return useQuery({
    queryKey: SCHEDULE_QUERY_KEYS.sportClasses(),
    queryFn: ({ signal }) => scheduleApi.listSportClasses(signal),
    staleTime: 5 * 60 * 1000,
  });
}

export function useScheduleCoaches(enabled: boolean) {
  return useQuery({
    queryKey: SCHEDULE_QUERY_KEYS.coaches(),
    queryFn: ({ signal }) => scheduleApi.listCoaches(signal),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

/** Buổi học viên đã đặt. staleTime 0 để vừa đặt xong quay lại lịch là thấy ngay. */
export function useMyBookedSessionIds(memberId: number, enabled: boolean) {
  return useQuery({
    queryKey: SCHEDULE_QUERY_KEYS.myBookings(memberId),
    queryFn: ({ signal }) => scheduleApi.listMyBookedSessionIds(memberId, signal),
    enabled,
    staleTime: 0,
  });
}

export function useCreateScheduleRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateScheduleRuleRequest) => scheduleApi.createScheduleRule(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_KEYS.all });
    },
  });
}

export function useGenerateSessionsFromRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: GenerateSessionsParams) => scheduleApi.generateSessionsFromRule(params),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_KEYS.all });
    },
  });
}

export function useDeleteScheduleRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ruleId: number) => scheduleApi.deleteScheduleRule(ruleId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_KEYS.all });
    },
  });
}

export function useCreateClassSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ClassSessionRequest) => scheduleApi.createClassSession(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_KEYS.all });
    },
  });
}

export function useUpdateClassSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: ClassSessionRequest }) =>
      scheduleApi.updateClassSession(id, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(SCHEDULE_QUERY_KEYS.sessionDetail(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_KEYS.all });
    },
  });
}

export function useDeleteClassSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => scheduleApi.deleteClassSession(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_KEYS.all });
    },
  });
}
