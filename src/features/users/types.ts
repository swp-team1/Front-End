import type {
  AccountStatus,
  SubscriptionStatus,
  UserRole,
} from '@/shared/constants/enums';
import type { PaginatedData } from '@/shared/types/api';

export type UserTab = 'members' | 'coaches' | 'staff' | 'roles' | 'audit';

export interface UserItem {
  id: number;
  code: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  accountStatus: AccountStatus;
  membershipStatus: SubscriptionStatus | null;
  joinedDate: string; // YYYY-MM-DD (timezone-less DATE)
  avatarColor: string;
}

export interface UserSummaryStats {
  totalMembers: number;
  activeMembers: number;
  totalCoaches: number;
  totalStaff: number;
}

export interface UserListQuery {
  tab: 'members' | 'coaches' | 'staff';
  search?: string;
  role?: UserRole | 'ALL';
  status?: SubscriptionStatus | AccountStatus | 'ALL';
  page: number;
  size: number;
}

export type UserListResponse = PaginatedData<UserItem>;

export interface CreateUserRequest {
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  accountStatus: AccountStatus;
  membershipStatus: SubscriptionStatus | null;
}

export interface UpdateUserRequest extends CreateUserRequest {
  id: number;
}

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete';

export interface PermissionRow {
  moduleKey: string;
  moduleLabel: string;
  permissions: Record<PermissionAction, boolean>;
}

export interface RolePermissionMatrix {
  role: UserRole;
  rows: PermissionRow[];
}

export type AuditLogTone = 'blue' | 'emerald' | 'violet' | 'amber';

export interface AuditLogItem {
  id: number;
  actorName: string;
  action: string;
  ipAddress: string;
  target: string;
  createdAt: string; // UTC ISO-8601 TIMESTAMPTZ
  tone: AuditLogTone;
}
