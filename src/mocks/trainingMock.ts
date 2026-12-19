import { TrainingAssignmentStatus, TrainingPlanStatus } from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import { toDateKeyVN } from '@/shared/utils/format';
import { addDaysToDateKey } from '@/shared/utils/week';
import { canAssign, canRecord } from '@/features/training/trainingRules';
import type {
  CreateAssignmentRequest,
  CreateRecordRequest,
  TrainingAssignment,
  TrainingClass,
  TrainingMember,
  TrainingPlan,
  TrainingPlanRequest,
  TrainingRecord,
  TrainingSession,
} from '@/features/training/types';

const COACH_ID = 2;
const MEMBER_ID = 4;
const CLASSES: TrainingClass[] = [
  { id: 21, name: 'Functional Strength' },
  { id: 22, name: 'Yoga phục hồi' },
];
/** Cùng người với attendanceMock, xếp theo tên như BE. */
const MEMBERS: TrainingMember[] = [
  { id: 101, fullName: 'Nguyễn Thảo Linh' },
  { id: 104, fullName: 'Phạm Quốc Bảo' },
  { id: MEMBER_ID, fullName: 'Phạm Văn Học Viên' },
  { id: 102, fullName: 'Trần Minh Khang' },
];
/** Hội viên đã đặt buổi của lớp 21, dùng thay cho kiểm tra booking CONFIRMED của BE. */
const ENROLLED = [MEMBER_ID, 101, 102];

const day = (offset: number) => addDaysToDateKey(toDateKeyVN(), offset);
const ago = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
const success = <T>(data: T): ApiResponse<T> => ({ code: 200, message: 'Success', data });
// Chỉ giả lập độ trễ mạng khi demo. Test vẫn chạy bất đồng bộ qua cùng API và cache.
const wait = () =>
  import.meta.env.MODE === 'test'
    ? Promise.resolve()
    : new Promise<void>((resolve) => setTimeout(resolve, 120));

let nextId = 100;
let plans: TrainingPlan[] = [];
let assignments: TrainingAssignment[] = [];
let records: TrainingRecord[] = [];

export function resetTrainingMock() {
  nextId = 100;
  plans = [
    {
      id: 1,
      coachId: COACH_ID,
      memberId: MEMBER_ID,
      sportClassId: null,
      title: 'Nền tảng sức mạnh 4 tuần',
      description: [
        'Khởi động 8 phút trước mỗi buổi. Tăng 2,5 kg khi làm đủ số lần ở mọi hiệp.',
        '# Thân dưới\n- Back Squat | hiệp: 4 | lần: 8 | tạ: 40 kg | nghỉ: 120 giây | ghi chú: gối theo hướng mũi chân\n- Romanian Deadlift | hiệp: 3 | lần: 10 | tạ: 35 kg | nghỉ: 90 giây\n- Plank | hiệp: 3 | lần: 45 giây | nghỉ: 60 giây',
        '# Thân trên\n- Bench Press | hiệp: 4 | lần: 8 | tạ: 30 kg | nghỉ: 120 giây\n- Bent-over Row | hiệp: 4 | lần: 10 | tạ: 25 kg | nghỉ: 90 giây',
      ].join('\n\n'),
      goal: 'Squat 60 kg đúng kỹ thuật',
      startDate: day(-20),
      endDate: day(8),
      status: TrainingPlanStatus.ACTIVE,
    },
    {
      id: 2,
      coachId: COACH_ID,
      memberId: null,
      sportClassId: CLASSES[0].id,
      title: 'Giáo án tháng của lớp sáng',
      description: 'Nội dung đang soạn.',
      goal: null,
      startDate: null,
      endDate: null,
      status: TrainingPlanStatus.DRAFT,
    },
  ];
  const { ASSIGNED, IN_PROGRESS, COMPLETED } = TrainingAssignmentStatus;
  assignments = (
    [
      ['Plank 3 hiệp 45 giây', 3, ASSIGNED, null],
      ['Đi bộ nhanh 30 phút', -1, IN_PROGRESS, null],
      ['Giãn cơ hông 10 phút', -5, COMPLETED, ago(6)],
      ['Squat không tạ 3 hiệp 15 lần', -8, COMPLETED, ago(8)],
      ['Chống đẩy 3 hiệp 10 lần', -15, COMPLETED, ago(15)],
    ] as const
  ).map(([title, due, status, completedAt]) => ({
    id: nextId++,
    trainingPlanId: 1,
    memberId: MEMBER_ID,
    title,
    description: null,
    dueDate: day(due),
    status,
    completedAt,
  }));
  records = [
    {
      id: nextId++,
      trainingPlanId: 1,
      memberId: MEMBER_ID,
      coachId: COACH_ID,
      classSessionId: null,
      result: 'Squat 45 kg, 4 hiệp 8 lần.',
      coachComment: 'Lưng thẳng hơn tuần trước. Xuống sâu thêm một chút.',
      progressNote: 'Đã đạt 75% mục tiêu 60 kg.',
    },
  ];
}
resetTrainingMock();

function findPlan(id: number): TrainingPlan {
  const plan = plans.find((item) => item.id === id);
  if (!plan) throw new ApiClientError(404, `Training plan not found with identifier: ${id}`);
  return plan;
}

/** Cùng kiểm tra và câu lỗi với TrainingService.ensurePlanIncludesMember của BE. */
function assertMemberInPlan(plan: TrainingPlan, memberId: number) {
  if (plan.memberId !== null && plan.memberId !== memberId) {
    throw new ApiClientError(403, 'Member is not assigned to this training plan');
  }
  if (plan.sportClassId !== null && !ENROLLED.includes(memberId)) {
    throw new ApiClientError(403, 'Member is not enrolled in the target sport class');
  }
}

export async function mockListPlans(userId: number, isCoach: boolean) {
  await wait();
  if (isCoach) return success(plans.filter((plan) => plan.coachId === userId));
  return success(
    plans.filter(
      (plan) =>
        canRecord(plan.status) && // học viên chỉ thấy ACTIVE và COMPLETED
        (plan.memberId === userId || (plan.sportClassId !== null && ENROLLED.includes(userId))),
    ),
  );
}

export async function mockSavePlan(
  coachId: number,
  planId: number | null,
  payload: TrainingPlanRequest,
) {
  await wait();
  if (planId === null) {
    if (payload.memberId !== null && !MEMBERS.some((item) => item.id === payload.memberId)) {
      throw new ApiClientError(404, `Member not found with identifier: ${payload.memberId}`);
    }
    const created = { id: nextId++, coachId, ...payload, status: TrainingPlanStatus.DRAFT };
    plans = [created, ...plans];
    return success<TrainingPlan>(created);
  }
  const plan = findPlan(planId);
  if (plan.status === TrainingPlanStatus.ARCHIVED) {
    throw new ApiClientError(409, 'Archived training plans cannot be edited');
  }
  const updated: TrainingPlan = { ...plan, ...payload };
  plans = plans.map((item) => (item.id === planId ? updated : item));
  return success(updated);
}

export async function mockUpdatePlanStatus(planId: number, status: TrainingPlanStatus) {
  await wait();
  const updated: TrainingPlan = { ...findPlan(planId), status };
  plans = plans.map((item) => (item.id === planId ? updated : item));
  return success(updated);
}

export async function mockCreateAssignment(planId: number, payload: CreateAssignmentRequest) {
  await wait();
  const plan = findPlan(planId);
  if (!canAssign(plan.status)) {
    throw new ApiClientError(409, 'Assignments cannot be added to a completed plan');
  }
  assertMemberInPlan(plan, payload.memberId);
  const created: TrainingAssignment = {
    id: nextId++,
    trainingPlanId: planId,
    ...payload,
    status: TrainingAssignmentStatus.ASSIGNED,
    completedAt: null,
  };
  assignments = [...assignments, created];
  return success(created);
}

export async function mockListAssignments(memberId: number) {
  await wait();
  return success(
    assignments.filter(
      (item) => item.memberId === memberId && canRecord(findPlan(item.trainingPlanId).status),
    ),
  );
}

export async function mockUpdateAssignmentStatus(id: number, status: TrainingAssignmentStatus) {
  await wait();
  const current = assignments.find((item) => item.id === id);
  if (!current) {
    throw new ApiClientError(404, `Training assignment not found with identifier: ${id}`);
  }
  if (findPlan(current.trainingPlanId).status !== TrainingPlanStatus.ACTIVE) {
    throw new ApiClientError(409, 'Only active plan assignments can be updated');
  }
  const updated: TrainingAssignment = {
    ...current,
    status,
    completedAt: status === TrainingAssignmentStatus.COMPLETED ? new Date().toISOString() : null,
  };
  assignments = assignments.map((item) => (item.id === id ? updated : item));
  return success(updated);
}

export async function mockCreateRecord(planId: number, payload: CreateRecordRequest) {
  await wait();
  const plan = findPlan(planId);
  if (!canRecord(plan.status)) {
    throw new ApiClientError(409, 'Records require an active or completed training plan');
  }
  assertMemberInPlan(plan, payload.memberId);
  const created: TrainingRecord = {
    id: nextId++,
    trainingPlanId: planId,
    coachId: plan.coachId,
    ...payload,
  };
  records = [created, ...records];
  return success(created);
}

export async function mockListRecords(userId: number, isCoach: boolean) {
  await wait();
  return success(
    records.filter((item) => (isCoach ? item.coachId === userId : item.memberId === userId)),
  );
}

/** Coach demo dạy lớp 21, mỗi tuần một buổi. */
export async function mockListCoachSessions(startDate: string, endDate: string) {
  await wait();
  const sessions: TrainingSession[] = [-14, -7, 0, 7].map((offset, index) => ({
    id: 900 + index,
    sportClassId: CLASSES[0].id,
    sportClassName: CLASSES[0].name,
    sessionDate: day(offset),
    startTime: '07:00:00',
  }));
  return success(
    sessions.filter((item) => item.sessionDate >= startDate && item.sessionDate <= endDate),
  );
}

export async function mockListTrainingMembers(sportClassId: number | null) {
  await wait();
  if (sportClassId === null) return success(MEMBERS);
  // Coach demo chỉ dạy lớp 21.
  if (sportClassId !== CLASSES[0].id) {
    throw new ApiClientError(403, 'Coach is not assigned to the target sport class');
  }
  return success(MEMBERS.filter((item) => ENROLLED.includes(item.id)));
}

export async function mockListTrainingClasses() {
  await wait();
  return success(CLASSES);
}
