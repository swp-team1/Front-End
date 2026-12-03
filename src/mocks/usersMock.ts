import {
  AccountStatus,
  SubscriptionStatus,
  USER_ROLE_LABELS,
  UserRole,
} from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import type {
  AuditLogItem,
  CreateUserRequest,
  PermissionAction,
  RolePermissionMatrix,
  UpdateUserRequest,
  UserItem,
  UserListQuery,
  UserListResponse,
  UserSummaryStats,
} from '@/features/users/types';

const AVATAR_COLORS = [
  'bg-emerald-100 text-emerald-700',
  'bg-sky-100 text-sky-700',
  'bg-violet-100 text-violet-700',
  'bg-amber-100 text-amber-700',
  'bg-rose-100 text-rose-700',
  'bg-teal-100 text-teal-700',
];

let mockUsers: UserItem[] = [
  {
    id: 101,
    code: 'SC-1386',
    fullName: 'Nguyễn Thảo Linh',
    email: 'thao.linh@sportcore.vn',
    phone: '0912 555 0142',
    role: UserRole.MEMBER,
    accountStatus: AccountStatus.ACTIVE,
    membershipStatus: SubscriptionStatus.ACTIVE,
    joinedDate: '2026-12-01',
    avatarColor: AVATAR_COLORS[0],
  },
  {
    id: 102,
    code: 'SC-1362',
    fullName: 'Trần Minh Khang',
    email: 'minh.khang@sportcore.vn',
    phone: '0912 555 0187',
    role: UserRole.MEMBER,
    accountStatus: AccountStatus.ACTIVE,
    membershipStatus: SubscriptionStatus.ACTIVE,
    joinedDate: '2026-11-14',
    avatarColor: AVATAR_COLORS[1],
  },
  {
    id: 103,
    code: 'SC-1348',
    fullName: 'Lê Ngọc Anh',
    email: 'ngoc.anh@sportcore.vn',
    phone: '0912 555 0129',
    role: UserRole.MEMBER,
    accountStatus: AccountStatus.ACTIVE,
    membershipStatus: SubscriptionStatus.EXPIRED,
    joinedDate: '2026-10-28',
    avatarColor: AVATAR_COLORS[4],
  },
  {
    id: 104,
    code: 'SC-1324',
    fullName: 'Phạm Quốc Bảo',
    email: 'quoc.bao@sportcore.vn',
    phone: '0912 555 0164',
    role: UserRole.MEMBER,
    accountStatus: AccountStatus.ACTIVE,
    membershipStatus: SubscriptionStatus.ACTIVE,
    joinedDate: '2026-10-09',
    avatarColor: AVATAR_COLORS[2],
  },
  {
    id: 105,
    code: 'SC-1310',
    fullName: 'Vũ Hà My',
    email: 'ha.my@sportcore.vn',
    phone: '0912 555 0211',
    role: UserRole.MEMBER,
    accountStatus: AccountStatus.INACTIVE,
    membershipStatus: SubscriptionStatus.PENDING_PAYMENT,
    joinedDate: '2026-09-22',
    avatarColor: AVATAR_COLORS[3],
  },
  {
    id: 106,
    code: 'SC-1295',
    fullName: 'Đỗ Tuấn Kiệt',
    email: 'tuan.kiet@sportcore.vn',
    phone: '0912 555 0254',
    role: UserRole.MEMBER,
    accountStatus: AccountStatus.ACTIVE,
    membershipStatus: SubscriptionStatus.ACTIVE,
    joinedDate: '2026-09-10',
    avatarColor: AVATAR_COLORS[5],
  },
  {
    id: 201,
    code: 'HLV-024',
    fullName: 'Trần Hoàng Huấn',
    email: 'hoang.huan@sportcore.vn',
    phone: '0901 222 0011',
    role: UserRole.COACH,
    accountStatus: AccountStatus.ACTIVE,
    membershipStatus: null,
    joinedDate: '2026-06-15',
    avatarColor: AVATAR_COLORS[2],
  },
  {
    id: 202,
    code: 'HLV-021',
    fullName: 'Bùi Thị Lan Phương',
    email: 'lan.phuong@sportcore.vn',
    phone: '0901 222 0024',
    role: UserRole.COACH,
    accountStatus: AccountStatus.ACTIVE,
    membershipStatus: null,
    joinedDate: '2026-05-03',
    avatarColor: AVATAR_COLORS[0],
  },
  {
    id: 203,
    code: 'HLV-018',
    fullName: 'Ngô Đức Mạnh',
    email: 'duc.manh@sportcore.vn',
    phone: '0901 222 0039',
    role: UserRole.COACH,
    accountStatus: AccountStatus.INACTIVE,
    membershipStatus: null,
    joinedDate: '2026-03-19',
    avatarColor: AVATAR_COLORS[3],
  },
  {
    id: 301,
    code: 'NV-012',
    fullName: 'Nguyễn Minh Quản',
    email: 'manager@sportcore.vn',
    phone: '0901 000 0001',
    role: UserRole.CENTER_MANAGER,
    accountStatus: AccountStatus.ACTIVE,
    membershipStatus: null,
    joinedDate: '2025-11-01',
    avatarColor: AVATAR_COLORS[0],
  },
  {
    id: 302,
    code: 'NV-009',
    fullName: 'Lê Thị Lễ Tân',
    email: 'reception@sportcore.vn',
    phone: '0901 000 0003',
    role: UserRole.RECEPTIONIST,
    accountStatus: AccountStatus.ACTIVE,
    membershipStatus: null,
    joinedDate: '2026-01-12',
    avatarColor: AVATAR_COLORS[1],
  },
  {
    id: 303,
    code: 'NV-007',
    fullName: 'Hoàng Phương Nhi',
    email: 'phuong.nhi@sportcore.vn',
    phone: '0901 000 0008',
    role: UserRole.RECEPTIONIST,
    accountStatus: AccountStatus.ACTIVE,
    membershipStatus: null,
    joinedDate: '2026-02-20',
    avatarColor: AVATAR_COLORS[4],
  },
];

let mockPermissions: Record<UserRole, RolePermissionMatrix> = {
  [UserRole.RECEPTIONIST]: {
    role: UserRole.RECEPTIONIST,
    rows: [
      {
        moduleKey: 'members',
        moduleLabel: 'Thành viên',
        permissions: { view: true, create: true, edit: true, delete: false },
      },
      {
        moduleKey: 'classes',
        moduleLabel: 'Lớp học & đặt lịch',
        permissions: { view: true, create: true, edit: true, delete: false },
      },
      {
        moduleKey: 'memberships',
        moduleLabel: 'Gói thành viên',
        permissions: { view: true, create: false, edit: false, delete: false },
      },
      {
        moduleKey: 'payments',
        moduleLabel: 'Thanh toán',
        permissions: { view: true, create: true, edit: false, delete: false },
      },
    ],
  },
  [UserRole.CENTER_MANAGER]: {
    role: UserRole.CENTER_MANAGER,
    rows: [
      {
        moduleKey: 'members',
        moduleLabel: 'Thành viên',
        permissions: { view: true, create: true, edit: true, delete: true },
      },
      {
        moduleKey: 'classes',
        moduleLabel: 'Lớp học & đặt lịch',
        permissions: { view: true, create: true, edit: true, delete: true },
      },
      {
        moduleKey: 'memberships',
        moduleLabel: 'Gói thành viên',
        permissions: { view: true, create: true, edit: true, delete: true },
      },
      {
        moduleKey: 'payments',
        moduleLabel: 'Thanh toán',
        permissions: { view: true, create: true, edit: true, delete: true },
      },
    ],
  },
  [UserRole.COACH]: {
    role: UserRole.COACH,
    rows: [
      {
        moduleKey: 'members',
        moduleLabel: 'Thành viên',
        permissions: { view: true, create: false, edit: false, delete: false },
      },
      {
        moduleKey: 'classes',
        moduleLabel: 'Lớp học & đặt lịch',
        permissions: { view: true, create: false, edit: true, delete: false },
      },
      {
        moduleKey: 'memberships',
        moduleLabel: 'Gói thành viên',
        permissions: { view: false, create: false, edit: false, delete: false },
      },
      {
        moduleKey: 'payments',
        moduleLabel: 'Thanh toán',
        permissions: { view: false, create: false, edit: false, delete: false },
      },
    ],
  },
  [UserRole.MEMBER]: {
    role: UserRole.MEMBER,
    rows: [
      {
        moduleKey: 'members',
        moduleLabel: 'Thành viên',
        permissions: { view: false, create: false, edit: false, delete: false },
      },
      {
        moduleKey: 'classes',
        moduleLabel: 'Lớp học & đặt lịch',
        permissions: { view: true, create: true, edit: false, delete: false },
      },
      {
        moduleKey: 'memberships',
        moduleLabel: 'Gói thành viên',
        permissions: { view: true, create: true, edit: false, delete: false },
      },
      {
        moduleKey: 'payments',
        moduleLabel: 'Thanh toán',
        permissions: { view: true, create: false, edit: false, delete: false },
      },
    ],
  },
};

let mockAuditLogs: AuditLogItem[] = [
  {
    id: 1,
    actorName: 'Nguyễn Minh Quản',
    action: 'Cập nhật giá Gói VIP 12 tháng',
    ipAddress: '192.168.1.24',
    target: 'Gói VIP',
    createdAt: '2026-12-01T02:42:00Z',
    tone: 'blue',
  },
  {
    id: 2,
    actorName: 'Lê Thị Lễ Tân',
    action: 'Thêm thành viên Nguyễn Thảo Linh',
    ipAddress: '192.168.1.18',
    target: 'SC-1386',
    createdAt: '2026-12-01T02:18:00Z',
    tone: 'emerald',
  },
  {
    id: 3,
    actorName: 'Nguyễn Minh Quản',
    action: 'Cập nhật phân quyền Nhân viên lễ tân',
    ipAddress: '192.168.1.24',
    target: 'Nhân viên lễ tân',
    createdAt: '2026-12-01T01:56:00Z',
    tone: 'violet',
  },
  {
    id: 4,
    actorName: 'Lê Thị Lễ Tân',
    action: 'Gia hạn gói tập cho Trần Minh Khang',
    ipAddress: '192.168.1.18',
    target: 'SC-1362',
    createdAt: '2026-11-30T09:15:00Z',
    tone: 'emerald',
  },
  {
    id: 5,
    actorName: 'Nguyễn Minh Quản',
    action: 'Tạm khóa tài khoản HLV Ngô Đức Mạnh',
    ipAddress: '192.168.1.24',
    target: 'HLV-018',
    createdAt: '2026-11-30T07:30:00Z',
    tone: 'amber',
  },
];

function delay(ms = 120): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getTabRoles(tab: UserListQuery['tab']): UserRole[] {
  if (tab === 'members') return [UserRole.MEMBER];
  if (tab === 'coaches') return [UserRole.COACH];
  return [UserRole.CENTER_MANAGER, UserRole.RECEPTIONIST];
}

export async function mockFetchUsers(
  query: UserListQuery,
): Promise<ApiResponse<UserListResponse>> {
  await delay();
  const allowedTabRoles = getTabRoles(query.tab);
  const keyword = query.search?.trim().toLowerCase() ?? '';

  const filtered = mockUsers.filter((user) => {
    if (!allowedTabRoles.includes(user.role)) return false;
    if (query.role && query.role !== 'ALL' && user.role !== query.role) return false;

    if (query.status && query.status !== 'ALL') {
      const effectiveStatus =
        user.role === UserRole.MEMBER ? user.membershipStatus : user.accountStatus;
      if (effectiveStatus !== query.status) return false;
    }

    if (keyword) {
      const haystack = `${user.fullName} ${user.email} ${user.phone} ${user.code}`.toLowerCase();
      if (!haystack.includes(keyword)) return false;
    }

    return true;
  });

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / query.size));
  const safePage = Math.min(Math.max(1, query.page), totalPages);
  const startIndex = (safePage - 1) * query.size;
  const items = filtered.slice(startIndex, startIndex + query.size);

  return {
    code: 200,
    message: 'Success',
    data: {
      items,
      page: safePage,
      size: query.size,
      totalItems,
      totalPages,
    },
  };
}

export async function mockFetchUserSummary(): Promise<ApiResponse<UserSummaryStats>> {
  await delay(80);
  const members = mockUsers.filter((u) => u.role === UserRole.MEMBER);
  const activeMembers = members.filter(
    (u) => u.membershipStatus === SubscriptionStatus.ACTIVE && u.accountStatus === AccountStatus.ACTIVE,
  );
  const coaches = mockUsers.filter((u) => u.role === UserRole.COACH);
  const staff = mockUsers.filter(
    (u) => u.role === UserRole.CENTER_MANAGER || u.role === UserRole.RECEPTIONIST,
  );

  return {
    code: 200,
    message: 'Success',
    data: {
      totalMembers: members.length,
      activeMembers: activeMembers.length,
      totalCoaches: coaches.length,
      totalStaff: staff.length,
    },
  };
}

export async function mockCreateUser(
  payload: CreateUserRequest,
): Promise<ApiResponse<UserItem>> {
  await delay(150);
  const normalizedEmail = payload.email.trim().toLowerCase();
  if (mockUsers.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    throw new ApiClientError(400, 'Email đã tồn tại trong hệ thống', [
      { field: 'email', message: 'Email này đã được sử dụng bởi tài khoản khác' },
    ]);
  }

  const nextId = Math.max(...mockUsers.map((u) => u.id), 100) + 1;
  const prefix =
    payload.role === UserRole.MEMBER
      ? 'SC'
      : payload.role === UserRole.COACH
        ? 'HLV'
        : 'NV';
  const code = `${prefix}-${1400 + nextId}`;
  const today = new Date().toISOString().slice(0, 10);

  const created: UserItem = {
    id: nextId,
    code,
    fullName: payload.fullName.trim(),
    email: normalizedEmail,
    phone: payload.phone.trim(),
    role: payload.role,
    accountStatus: payload.accountStatus,
    membershipStatus:
      payload.role === UserRole.MEMBER
        ? (payload.membershipStatus ?? SubscriptionStatus.ACTIVE)
        : null,
    joinedDate: today,
    avatarColor: AVATAR_COLORS[nextId % AVATAR_COLORS.length],
  };

  mockUsers = [created, ...mockUsers];
  mockAuditLogs = [
    {
      id: Date.now(),
      actorName: 'Nguyễn Minh Quản',
      action: `Thêm ${USER_ROLE_LABELS[created.role].toLowerCase()} ${created.fullName}`,
      ipAddress: '192.168.1.24',
      target: created.code,
      createdAt: new Date().toISOString(),
      tone: 'emerald',
    },
    ...mockAuditLogs,
  ];

  return {
    code: 201,
    message: 'Tạo người dùng thành công',
    data: created,
  };
}

export async function mockUpdateUser(
  payload: UpdateUserRequest,
): Promise<ApiResponse<UserItem>> {
  await delay(150);
  const existing = mockUsers.find((u) => u.id === payload.id);
  if (!existing) {
    throw new ApiClientError(404, 'Không tìm thấy người dùng');
  }

  const normalizedEmail = payload.email.trim().toLowerCase();
  if (mockUsers.some((u) => u.id !== payload.id && u.email.toLowerCase() === normalizedEmail)) {
    throw new ApiClientError(400, 'Email đã tồn tại trong hệ thống', [
      { field: 'email', message: 'Email này đã được sử dụng bởi tài khoản khác' },
    ]);
  }

  const updated: UserItem = {
    ...existing,
    fullName: payload.fullName.trim(),
    email: normalizedEmail,
    phone: payload.phone.trim(),
    role: payload.role,
    accountStatus: payload.accountStatus,
    membershipStatus:
      payload.role === UserRole.MEMBER
        ? (payload.membershipStatus ?? SubscriptionStatus.ACTIVE)
        : null,
  };

  mockUsers = mockUsers.map((u) => (u.id === updated.id ? updated : u));
  mockAuditLogs = [
    {
      id: Date.now(),
      actorName: 'Nguyễn Minh Quản',
      action: `Cập nhật thông tin ${updated.fullName}`,
      ipAddress: '192.168.1.24',
      target: updated.code,
      createdAt: new Date().toISOString(),
      tone: 'blue',
    },
    ...mockAuditLogs,
  ];

  return {
    code: 200,
    message: 'Cập nhật người dùng thành công',
    data: updated,
  };
}

export async function mockToggleUserStatus(userId: number): Promise<ApiResponse<UserItem>> {
  await delay(120);
  const existing = mockUsers.find((u) => u.id === userId);
  if (!existing) {
    throw new ApiClientError(404, 'Không tìm thấy người dùng');
  }

  const nextStatus =
    existing.accountStatus === AccountStatus.ACTIVE
      ? AccountStatus.INACTIVE
      : AccountStatus.ACTIVE;

  const updated: UserItem = {
    ...existing,
    accountStatus: nextStatus,
  };

  mockUsers = mockUsers.map((u) => (u.id === userId ? updated : u));
  mockAuditLogs = [
    {
      id: Date.now(),
      actorName: 'Nguyễn Minh Quản',
      action:
        nextStatus === AccountStatus.INACTIVE
          ? `Vô hiệu hóa tài khoản ${updated.fullName}`
          : `Kích hoạt lại tài khoản ${updated.fullName}`,
      ipAddress: '192.168.1.24',
      target: updated.code,
      createdAt: new Date().toISOString(),
      tone: nextStatus === AccountStatus.INACTIVE ? 'amber' : 'emerald',
    },
    ...mockAuditLogs,
  ];

  return {
    code: 200,
    message: 'Cập nhật trạng thái tài khoản thành công',
    data: updated,
  };
}

export async function mockFetchRolePermissions(
  role: UserRole,
): Promise<ApiResponse<RolePermissionMatrix>> {
  await delay(80);
  const matrix = mockPermissions[role];
  return {
    code: 200,
    message: 'Success',
    data: {
      role: matrix.role,
      rows: matrix.rows.map((row) => ({
        ...row,
        permissions: { ...row.permissions },
      })),
    },
  };
}

export async function mockUpdateRolePermission(params: {
  role: UserRole;
  moduleKey: string;
  action: PermissionAction;
  enabled: boolean;
}): Promise<ApiResponse<RolePermissionMatrix>> {
  await delay(100);
  const current = mockPermissions[params.role];
  const updatedRows = current.rows.map((row) =>
    row.moduleKey === params.moduleKey
      ? {
          ...row,
          permissions: {
            ...row.permissions,
            [params.action]: params.enabled,
          },
        }
      : row,
  );

  mockPermissions = {
    ...mockPermissions,
    [params.role]: {
      role: params.role,
      rows: updatedRows,
    },
  };

  mockAuditLogs = [
    {
      id: Date.now(),
      actorName: 'Nguyễn Minh Quản',
      action: `Cập nhật phân quyền ${USER_ROLE_LABELS[params.role]}`,
      ipAddress: '192.168.1.24',
      target: USER_ROLE_LABELS[params.role],
      createdAt: new Date().toISOString(),
      tone: 'violet',
    },
    ...mockAuditLogs,
  ];

  return {
    code: 200,
    message: 'Cập nhật phân quyền thành công',
    data: mockPermissions[params.role],
  };
}

export async function mockFetchAuditLogs(limit?: number): Promise<ApiResponse<AuditLogItem[]>> {
  await delay(80);
  const items = limit ? mockAuditLogs.slice(0, limit) : [...mockAuditLogs];
  return {
    code: 200,
    message: 'Success',
    data: items,
  };
}
