import { TrainingAssignmentStatus, TrainingPlanStatus } from '@/shared/constants/enums';
import type { StatusTone } from '@/shared/components/StatusBadge';
import type { TrainingAssignment } from '@/features/training/types';

export const PLAN_STATUS: Record<TrainingPlanStatus, { label: string; tone: StatusTone }> = {
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  ACTIVE: { label: 'Đang áp dụng', tone: 'success' },
  COMPLETED: { label: 'Đã hoàn thành', tone: 'info' },
  ARCHIVED: { label: 'Đã lưu trữ', tone: 'neutral' },
};

export const ASSIGNMENT_STATUS: Record<
  TrainingAssignmentStatus,
  { label: string; tone: StatusTone }
> = {
  ASSIGNED: { label: 'Chưa làm', tone: 'neutral' },
  IN_PROGRESS: { label: 'Đang làm', tone: 'info' },
  COMPLETED: { label: 'Đã xong', tone: 'success' },
};

/** Khớp isAllowedPlanTransition của BE. Lưu trữ là một chiều nên cần xác nhận. */
export const NEXT_PLAN_STATUS: Record<TrainingPlanStatus, TrainingPlanStatus | null> = {
  DRAFT: TrainingPlanStatus.ACTIVE,
  ACTIVE: TrainingPlanStatus.COMPLETED,
  COMPLETED: null,
  ARCHIVED: null,
};

/** BE chỉ nhận bài tập mới khi giáo án là DRAFT hoặc ACTIVE. */
export const canAssign = (status: TrainingPlanStatus) =>
  status === TrainingPlanStatus.DRAFT || status === TrainingPlanStatus.ACTIVE;

/** BE chỉ nhận nhận xét khi giáo án là ACTIVE hoặc COMPLETED. */
export const canRecord = (status: TrainingPlanStatus) =>
  status === TrainingPlanStatus.ACTIVE || status === TrainingPlanStatus.COMPLETED;

export function isOverdue(assignment: TrainingAssignment, todayKey: string): boolean {
  return (
    assignment.status !== TrainingAssignmentStatus.COMPLETED &&
    assignment.dueDate !== null &&
    assignment.dueDate < todayKey
  );
}

/** Câu từ chối của TrainingService (BE) → tiếng Việt. */
export const TRAINING_ERRORS: Record<string, string> = {
  'Member not found': 'Không có hội viên nào mang mã này.',
  'Active sport class not found': 'Lớp này không còn hoạt động.',
  'Coach is not assigned to the target sport class': 'Bạn chưa được phân công dạy lớp này.',
  'Member is not enrolled in the target sport class':
    'Hội viên này chưa đặt buổi nào của lớp nên không thuộc giáo án.',
  'Member is not assigned to this training plan': 'Giáo án này không dành cho hội viên đó.',
  'Training plan end date must not precede its start date':
    'Ngày kết thúc không được trước ngày bắt đầu.',
  'A training plan target cannot be changed after creation':
    'Không đổi được học viên hoặc lớp của giáo án đã tạo.',
  'Archived training plans cannot be edited': 'Giáo án đã lưu trữ nên không sửa được.',
  'Assignments cannot be added to a completed plan':
    'Giáo án đã kết thúc nên không giao thêm bài được.',
  'Records require an active or completed training plan':
    'Cần kích hoạt giáo án trước khi ghi nhận xét.',
  'Session does not belong to this training plan': 'Buổi học không thuộc lớp của giáo án.',
  'Only active plan assignments can be updated':
    'Giáo án không còn áp dụng nên không cập nhật được bài tập.',
  'Assignment progress cannot move backwards': 'Bài tập đã cập nhật ở nơi khác. Tải lại để xem.',
};
