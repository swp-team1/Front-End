import type { TrainingAssignmentStatus, TrainingPlanStatus } from '@/shared/constants/enums';

/** TrainingPlanResponse. BE chỉ trả id của học viên hoặc lớp, không trả tên. */
export interface TrainingPlan {
  id: number;
  coachId: number;
  memberId: number | null;
  sportClassId: number | null;
  title: string;
  description: string | null;
  goal: string | null;
  startDate: string | null; // YYYY-MM-DD
  endDate: string | null;
  status: TrainingPlanStatus;
}

/** TrainingPlanRequest: chọn đúng một trong hai memberId / sportClassId. */
export interface TrainingPlanRequest {
  memberId: number | null;
  sportClassId: number | null;
  title: string;
  description: string | null;
  goal: string | null;
  startDate: string | null;
  endDate: string | null;
}

/** TrainingAssignmentResponse */
export interface TrainingAssignment {
  id: number;
  trainingPlanId: number;
  memberId: number;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: TrainingAssignmentStatus;
  completedAt: string | null;
}

export interface CreateAssignmentRequest {
  memberId: number;
  title: string;
  description: string | null;
  dueDate: string | null;
}

/** TrainingRecordResponse: nhận xét dạng chữ, BE không trả ngày tạo. */
export interface TrainingRecord {
  id: number;
  trainingPlanId: number;
  memberId: number;
  coachId: number;
  classSessionId: number | null;
  result: string | null;
  coachComment: string | null;
  progressNote: string | null;
}

export interface CreateRecordRequest {
  memberId: number;
  classSessionId: number | null;
  result: string | null;
  coachComment: string | null;
  progressNote: string | null;
}

/** Phần của ClassSessionResponse dùng để chọn lớp và buổi học. */
export interface TrainingSession {
  id: number;
  sportClassId: number;
  sportClassName: string;
  sessionDate: string;
  startTime: string;
}

/** TrainingMemberOptionResponse: một dòng trong ô chọn hội viên. */
export interface TrainingMember {
  id: number;
  fullName: string;
}

export interface TrainingClass {
  id: number;
  name: string;
}
