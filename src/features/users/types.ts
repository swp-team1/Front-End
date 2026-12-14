import type { AccountStatus, UserRole } from '@/shared/constants/enums';
import type { PaginatedData } from '@/shared/types/api';

export type UserTab = 'members' | 'coaches' | 'staff' | 'audit';

// Khớp UserSummaryResponse của BE (GET /api/v1/users)
export interface UserItem {
  id: number;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  lastLoginAt: string | null; // UTC ISO-8601
}

// Tham số của GET /api/v1/users. Bỏ trống = không lọc (không gửi 'ALL')
export interface UserListQuery {
  role?: UserRole;
  status?: AccountStatus;
  keyword?: string;
  page: number; // bắt đầu từ 0
  size: number;
}

export type UserListResponse = PaginatedData<UserItem>;

// Khớp CreateUserRequest của BE (POST /api/v1/users: Manager mọi vai trò, Lễ tân chỉ MEMBER - FR-07)
export interface CreateUserRequest {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  accountStatus?: AccountStatus;
  fitnessGoal?: string;
  experienceLevel?: string;
  specialization?: string;
  bio?: string;
}

// Khớp AuditLogResponse của BE (GET /api/v1/audit-logs, chỉ Manager - FR-15)
export interface AuditLogItem {
  id: number;
  actorId: number | null;
  actorEmail: string | null;
  actorName: string | null;
  action: string;
  entityType: string;
  entityId: number | null;
  oldData: Record<string, unknown> | null;
  newData: Record<string, unknown> | null;
  createdAt: string; // UTC ISO-8601
}

export interface AuditLogQuery {
  action?: string;
  entityType?: string;
  actorId?: number;
  from?: string; // UTC ISO-8601
  through?: string; // UTC ISO-8601
  page: number; // bắt đầu từ 0
  size: number;
}

export type AuditLogListResponse = PaginatedData<AuditLogItem>;
