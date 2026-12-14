import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { classesApi } from '@/features/classes/api/classesApi';
import {
  BOOKING_QUERY_ROOT,
  CLASSES_QUERY_KEYS,
  DISCIPLINES_QUERY_ROOT,
  ROOMS_QUERY_ROOT,
  SCHEDULE_QUERY_ROOT,
  SPORT_CLASSES_QUERY_ROOT,
} from '@/features/classes/constants';
import type {
  DisciplinePayload,
  RoomPayload,
  SportClassListParams,
  SportClassPayload,
} from '@/features/classes/types';

// ============================================================
// Disciplines Hooks
// ============================================================

export function useDisciplines(activeOnly = false) {
  return useQuery({
    queryKey: CLASSES_QUERY_KEYS.disciplines(activeOnly),
    queryFn: () => classesApi.listDisciplines(activeOnly),
  });
}

export function useCreateDiscipline() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: DisciplinePayload) => classesApi.createDiscipline(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DISCIPLINES_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: BOOKING_QUERY_ROOT });
    },
  });
}

export function useUpdateDiscipline() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: DisciplinePayload }) =>
      classesApi.updateDiscipline(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DISCIPLINES_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: SPORT_CLASSES_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: BOOKING_QUERY_ROOT });
    },
  });
}

export function useDeleteDiscipline() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => classesApi.deleteDiscipline(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DISCIPLINES_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: SPORT_CLASSES_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: BOOKING_QUERY_ROOT });
    },
  });
}

// ============================================================
// Rooms Hooks
// ============================================================

export function useRooms(activeOnly = false) {
  return useQuery({
    queryKey: CLASSES_QUERY_KEYS.rooms(activeOnly),
    queryFn: () => classesApi.listRooms(activeOnly),
  });
}

export function useCreateRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: RoomPayload) => classesApi.createRoom(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ROOMS_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: BOOKING_QUERY_ROOT });
    },
  });
}

export function useUpdateRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: RoomPayload }) =>
      classesApi.updateRoom(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ROOMS_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: BOOKING_QUERY_ROOT });
    },
  });
}

export function useDeleteRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => classesApi.deleteRoom(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ROOMS_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: BOOKING_QUERY_ROOT });
    },
  });
}

// ============================================================
// Sport Classes Hooks
// ============================================================

export function useSportClasses(params?: SportClassListParams) {
  return useQuery({
    queryKey: CLASSES_QUERY_KEYS.sportClasses(params),
    queryFn: () => classesApi.listSportClasses(params),
  });
}

export function useFutureScheduledSessions(sportClassId: number | null) {
  return useQuery({
    queryKey: CLASSES_QUERY_KEYS.futureSessions(sportClassId ?? -1),
    queryFn: () => classesApi.listFutureScheduledSessions(sportClassId!),
    enabled: sportClassId !== null,
    staleTime: 0,
    retry: false,
  });
}

export function useFutureScheduledSessionsByRoom(roomId: number | null) {
  return useQuery({
    queryKey: CLASSES_QUERY_KEYS.roomFutureSessions(roomId ?? -1),
    queryFn: () => classesApi.listFutureScheduledSessionsByRoom(roomId!),
    enabled: roomId !== null,
    staleTime: 0,
    retry: false,
  });
}

export function useCreateSportClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SportClassPayload) => classesApi.createSportClass(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SPORT_CLASSES_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: BOOKING_QUERY_ROOT });
    },
  });
}

export function useUpdateSportClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: SportClassPayload }) =>
      classesApi.updateSportClass(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SPORT_CLASSES_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: BOOKING_QUERY_ROOT });
    },
  });
}

export function useDeleteSportClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => classesApi.deleteSportClass(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SPORT_CLASSES_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: SCHEDULE_QUERY_ROOT });
      void queryClient.invalidateQueries({ queryKey: BOOKING_QUERY_ROOT });
    },
  });
}
