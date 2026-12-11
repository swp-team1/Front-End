import type { SupportRequestStatus, UserRole } from '@/shared/constants/enums';

export type SupportTicketCategory =
  | 'FREEZE_PLAN'
  | 'LOCKER_ISSUE'
  | 'SCHEDULE_CHANGE'
  | 'BILLING'
  | 'OTHER';

export type SupportTicketPriority = 'HIGH' | 'MEDIUM' | 'LOW';

/** Legacy mock-mode model */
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

// ============================================================================
// Real Back-End DTOs — synced with SupportRequestController (/api/v1/support-requests)
// ============================================================================

/** Response DTO from all 7 /api/v1/support-requests endpoints */
export interface SupportRequestResponseDto {
  id: number;
  memberId: number;
  memberName: string;
  subject: string;
  description: string;
  category: string;
  priority: string;
  status: SupportRequestStatus;
  resolution: string | null;
  handledById: number | null;
  assignedStaffId: number | null;
  assignedStaffName: string | null;
  createdAt: string;
  updatedAt: string;
}

/** POST /api/v1/support-requests & POST /api/v1/support-requests/members/{memberId} */
export interface CreateSupportRequestDto {
  subject: string;
  description: string;
  category: string;
  priority: string;
}

/** PATCH /api/v1/support-requests/{requestId}/status */
export interface UpdateSupportStatusRequestDto {
  status: SupportRequestStatus;
  resolution?: string | null;
  assignedStaffId?: number | null;
}

/** Query params for GET /api/v1/support-requests (MANAGER / RECEPTIONIST) */
export interface StaffSupportListParams {
  status?: SupportRequestStatus | 'ALL';
  category?: string;
  priority?: string;
}

/** User lookup option from GET /api/v1/users for selecting memberId / assignedStaffId */
export interface SupportUserOption {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
}

/** Mapped real-API domain record with formatted display codes */
export interface SupportRequestRecord extends SupportRequestResponseDto {
  ticketCode: string;
  memberCode: string;
}

export function mapSupportRequestDto(dto: SupportRequestResponseDto): SupportRequestRecord {
  return {
    ...dto,
    ticketCode: `#TK-${dto.id}`,
    memberCode: `#MB${dto.memberId}`,
  };
}
