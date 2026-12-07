import { SupportRequestStatus } from '@/shared/constants/enums';
import type { SupportTicketCategory, SupportTicketPriority } from '@/features/support/types';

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
];

export const EDITABLE_SUPPORT_STATUSES: readonly SupportRequestStatus[] = [
  SupportRequestStatus.OPEN,
  SupportRequestStatus.IN_PROGRESS,
  SupportRequestStatus.RESOLVED,
];
