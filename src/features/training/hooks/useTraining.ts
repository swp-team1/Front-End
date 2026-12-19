import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TrainingAssignmentStatus, TrainingPlanStatus } from '@/shared/constants/enums';
import { toDateKeyVN } from '@/shared/utils/format';
import { addDaysToDateKey } from '@/shared/utils/week';
import { trainingApi } from '@/features/training/api/trainingApi';
import type {
  CreateAssignmentRequest,
  CreateRecordRequest,
  TrainingPlanRequest,
} from '@/features/training/types';

const ROOT = ['training'] as const;
/** Lấy các buổi quanh hôm nay để suy ra lớp đang dạy. */
const SESSION_WINDOW_DAYS = 90;

export function usePlans(userId: number, isCoach: boolean) {
  return useQuery({
    queryKey: [...ROOT, 'plans', userId],
    queryFn: ({ signal }) => trainingApi.listPlans(userId, isCoach, signal),
    staleTime: 0,
  });
}

export function useRecords(userId: number, isCoach: boolean) {
  return useQuery({
    queryKey: [...ROOT, 'records', userId],
    queryFn: ({ signal }) => trainingApi.listRecords(userId, isCoach, signal),
    staleTime: 0,
  });
}

export function useMyAssignments(memberId: number) {
  return useQuery({
    queryKey: [...ROOT, 'assignments', memberId],
    queryFn: ({ signal }) => trainingApi.listMyAssignments(memberId, signal),
    staleTime: 0,
  });
}

export function useCoachSessions(coachId: number) {
  const today = toDateKeyVN();
  return useQuery({
    queryKey: [...ROOT, 'coach-sessions', coachId, today],
    queryFn: ({ signal }) =>
      trainingApi.listCoachSessions(
        coachId,
        addDaysToDateKey(today, -SESSION_WINDOW_DAYS),
        addDaysToDateKey(today, SESSION_WINDOW_DAYS),
        signal,
      ),
  });
}

/** staleTime 0: hội viên có thể vừa đặt hoặc hủy buổi của lớp. */
export function useTrainingMembers(sportClassId: number | null) {
  return useQuery({
    queryKey: [...ROOT, 'members', sportClassId],
    queryFn: ({ signal }) => trainingApi.listMembers(sportClassId, signal),
    staleTime: 0,
  });
}

export function useTrainingClasses() {
  return useQuery({
    queryKey: [...ROOT, 'classes'],
    queryFn: ({ signal }) => trainingApi.listClasses(signal),
  });
}

function useTrainingMutation<Input, Output>(mutationFn: (input: Input) => Promise<Output>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ROOT }),
  });
}

export const useSavePlan = (coachId: number, planId: number | null) =>
  useTrainingMutation((payload: TrainingPlanRequest) =>
    trainingApi.savePlan(coachId, planId, payload),
  );

export const useUpdatePlanStatus = (planId: number) =>
  useTrainingMutation((status: TrainingPlanStatus) => trainingApi.updatePlanStatus(planId, status));

export const useCreateAssignment = (planId: number) =>
  useTrainingMutation((payload: CreateAssignmentRequest) =>
    trainingApi.createAssignment(planId, payload),
  );

export const useCreateRecord = (planId: number) =>
  useTrainingMutation((payload: CreateRecordRequest) => trainingApi.createRecord(planId, payload));

export const useUpdateAssignmentStatus = () =>
  useTrainingMutation((input: { id: number; status: TrainingAssignmentStatus }) =>
    trainingApi.updateAssignmentStatus(input.id, input.status),
  );
