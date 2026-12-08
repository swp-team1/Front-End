import type { SupportRequestStatus } from '@/shared/constants/enums';

export type SupportTicketCategory =
  'FREEZE_PLAN' | 'LOCKER_ISSUE' | 'SCHEDULE_CHANGE' | 'BILLING' | 'OTHER';

export type SupportTicketPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface SupportTicketItem {
  id: number;
  ticketCode: string;
  memberCode: string;
  memberName: string;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  assignedStaff: string;
  description: string;
  resolutionNote: string;
  status: SupportRequestStatus;
  createdAt: string;
  createdDisplay: string;
}

export interface SupportTicketListQuery {
  status?: SupportRequestStatus | 'ALL';
  keyword?: string;
}

export interface CreateSupportTicketRequest {
  memberCode: string;
  memberName: string;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  assignedStaff: string;
  description: string;
  resolutionNote?: string;
  status: SupportRequestStatus;
}

export interface UpdateSupportTicketRequest {
  id: number;
  memberCode: string;
  memberName: string;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  assignedStaff: string;
  description: string;
  resolutionNote?: string;
  status: SupportRequestStatus;
}

export interface SupportMemberOption {
  memberCode: string;
  memberName: string;
}
