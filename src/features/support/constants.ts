import { SupportRequestStatus } from '@/shared/constants/enums';
import type {
  SupportMemberOption,
  SupportTicketCategory,
  SupportTicketPriority,
} from '@/features/support/types';

export const SUPPORT_STAFF_OPTIONS: readonly string[] = [
  'Minh Quân (Kỹ thuật cơ sở)',
  'Thu Linh (Lễ tân)',
  'Hoàng Anh (Thu ngân)',
  'Quốc Bảo (Vận hành)',
  'Chưa phân công',
];

export const SUPPORT_MEMBER_OPTIONS: readonly SupportMemberOption[] = [
  { memberCode: '#MB1024', memberName: 'Nguyễn Văn A' },
  { memberCode: '#MB1089', memberName: 'Trần Thị Minh' },
  { memberCode: '#MB0942', memberName: 'Lê Hoàng Nam' },
  { memberCode: '#MB1105', memberName: 'Phạm Quốc Bảo' },
  { memberCode: '#MB0871', memberName: 'Võ Ngọc Hân' },
  { memberCode: '#MB1018', memberName: 'Đoàn Gia Huy' },
  { memberCode: '#MB1120', memberName: 'Nguyễn Thảo Linh' },
  { memberCode: '#MB1134', memberName: 'Trần Minh Khang' },
];

export const SUPPORT_CATEGORY_CONFIG: Record<
  SupportTicketCategory,
  { label: string; badgeClass: string }
> = {
  FREEZE_PLAN: {
    label: 'Bảo lưu gói',
    badgeClass: 'bg-blue-50 text-blue-600',
  },
  LOCKER_ISSUE: {
    label: 'Sự cố tủ đồ',
    badgeClass: 'bg-slate-100 text-slate-700',
  },
  SCHEDULE_CHANGE: {
    label: 'Đổi lịch tập',
    badgeClass: 'bg-sky-50 text-sky-600',
  },
  BILLING: {
    label: 'Thanh toán',
    badgeClass: 'bg-amber-50 text-amber-700',
  },
  OTHER: {
    label: 'Khác',
    badgeClass: 'bg-slate-100 text-slate-600',
  },
};

export const SUPPORT_PRIORITY_CONFIG: Record<
  SupportTicketPriority,
  { label: string; badgeClass: string }
> = {
  HIGH: {
    label: 'Cao',
    badgeClass: 'bg-rose-50 text-rose-600',
  },
  MEDIUM: {
    label: 'Trung bình',
    badgeClass: 'bg-amber-50 text-amber-700',
  },
  LOW: {
    label: 'Thấp',
    badgeClass: 'bg-slate-100 text-slate-600',
  },
};

export const SUPPORT_STATUS_CONFIG: Record<
  SupportRequestStatus,
  { label: string; badgeClass: string }
> = {
  [SupportRequestStatus.OPEN]: {
    label: 'Mới',
    badgeClass: 'bg-blue-50 text-blue-600',
  },
  [SupportRequestStatus.IN_PROGRESS]: {
    label: 'Đang xử lý',
    badgeClass: 'bg-amber-50 text-amber-700',
  },
  [SupportRequestStatus.RESOLVED]: {
    label: 'Đã giải quyết',
    badgeClass: 'bg-emerald-50 text-emerald-700',
  },
  [SupportRequestStatus.CLOSED]: {
    label: 'Đã đóng',
    badgeClass: 'bg-slate-100 text-slate-600',
  },
};

export const SUPPORT_FILTER_TABS: readonly {
  key: SupportRequestStatus | 'ALL';
  label: string;
}[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: SupportRequestStatus.OPEN, label: 'Mới' },
  { key: SupportRequestStatus.IN_PROGRESS, label: 'Đang xử lý' },
  { key: SupportRequestStatus.RESOLVED, label: 'Đã giải quyết' },
  { key: SupportRequestStatus.CLOSED, label: 'Đã đóng' },
];

export const EDITABLE_SUPPORT_STATUSES: readonly SupportRequestStatus[] = [
  SupportRequestStatus.OPEN,
  SupportRequestStatus.IN_PROGRESS,
  SupportRequestStatus.RESOLVED,
  SupportRequestStatus.CLOSED,
];

/** BR30: OPEN → IN_PROGRESS → RESOLVED → CLOSED (không nhảy cóc, không đi lùi). */
export const NEXT_SUPPORT_STATUS: Record<SupportRequestStatus, SupportRequestStatus | null> = {
  [SupportRequestStatus.OPEN]: SupportRequestStatus.IN_PROGRESS,
  [SupportRequestStatus.IN_PROGRESS]: SupportRequestStatus.RESOLVED,
  [SupportRequestStatus.RESOLVED]: SupportRequestStatus.CLOSED,
  [SupportRequestStatus.CLOSED]: null,
};

export function isAllowedSupportStatusTransition(
  current: SupportRequestStatus,
  next: SupportRequestStatus,
): boolean {
  if (current === SupportRequestStatus.CLOSED) {
    return false;
  }
  return next === current || NEXT_SUPPORT_STATUS[current] === next;
}

/** BR30 strict BE API transition: PATCH /status chỉ cho chuyển đúng 1 bước tiếp theo (không giữ nguyên trạng thái). */
export function isStrictNextSupportStatus(
  current: SupportRequestStatus,
  next: SupportRequestStatus,
): boolean {
  return NEXT_SUPPORT_STATUS[current] === next;
}

/** Theo BE SupportRequestService.updateStatus: chỉ ghi nhận resolution khi chuyển IN_PROGRESS -> RESOLVED. */
export function canEditResolutionNote(
  current: SupportRequestStatus,
  next: SupportRequestStatus,
): boolean {
  return current === SupportRequestStatus.IN_PROGRESS && next === SupportRequestStatus.RESOLVED;
}

/** BR30 / AC-62: phải có nội dung kết quả xử lý trước khi chuyển sang RESOLVED (hoặc CLOSED). */
export function requiresResolutionNote(status: SupportRequestStatus): boolean {
  return status === SupportRequestStatus.RESOLVED || status === SupportRequestStatus.CLOSED;
}

export const SUPPORT_API_CATEGORY_META: Record<string, { label: string; badgeClass: string }> = {
  BOOKING: {
    label: 'Đặt lớp / Lịch học',
    badgeClass: 'bg-sky-50 text-sky-700',
  },
  FREEZE_PLAN: {
    label: 'Bảo lưu gói',
    badgeClass: 'bg-blue-50 text-blue-600',
  },
  MEMBERSHIP: {
    label: 'Gói thành viên',
    badgeClass: 'bg-emerald-50 text-emerald-700',
  },
  BILLING: {
    label: 'Thanh toán',
    badgeClass: 'bg-amber-50 text-amber-700',
  },
  LOCKER_ISSUE: {
    label: 'Sự cố tủ đồ',
    badgeClass: 'bg-slate-100 text-slate-700',
  },
  SCHEDULE_CHANGE: {
    label: 'Đổi lịch tập',
    badgeClass: 'bg-cyan-50 text-cyan-700',
  },
  FACILITY: {
    label: 'Cơ sở vật chất',
    badgeClass: 'bg-orange-50 text-orange-700',
  },
  OTHER: {
    label: 'Khác',
    badgeClass: 'bg-slate-100 text-slate-600',
  },
};

export const SUPPORT_API_CATEGORY_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'BOOKING', label: 'Đặt lớp / Lịch học' },
  { value: 'MEMBERSHIP', label: 'Gói thành viên' },
  { value: 'BILLING', label: 'Thanh toán' },
  { value: 'FREEZE_PLAN', label: 'Bảo lưu gói' },
  { value: 'SCHEDULE_CHANGE', label: 'Đổi lịch tập' },
  { value: 'LOCKER_ISSUE', label: 'Sự cố tủ đồ' },
  { value: 'FACILITY', label: 'Cơ sở vật chất' },
  { value: 'OTHER', label: 'Khác' },
];

export const SUPPORT_API_PRIORITY_OPTIONS: readonly { value: SupportTicketPriority; label: string }[] = [
  { value: 'HIGH', label: 'Cao' },
  { value: 'MEDIUM', label: 'Trung bình' },
  { value: 'LOW', label: 'Thấp' },
];

export function getSupportCategoryMeta(category: string): { label: string; badgeClass: string } {
  const normalized = category.trim().toUpperCase();
  return (
    SUPPORT_API_CATEGORY_META[normalized] ?? {
      label: category.trim() || 'Khác',
      badgeClass: 'bg-slate-100 text-slate-600',
    }
  );
}

export function getSupportPriorityMeta(priority: string): { label: string; badgeClass: string } {
  const normalized = priority.trim().toUpperCase() as SupportTicketPriority;
  return (
    SUPPORT_PRIORITY_CONFIG[normalized] ?? {
      label: priority.trim() || 'Trung bình',
      badgeClass: 'bg-slate-100 text-slate-600',
    }
  );
}
