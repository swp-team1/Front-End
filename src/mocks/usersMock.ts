// Mock cho module users khi VITE_USE_MOCK=true.
// Dữ liệu và cách lọc/phân trang giống GET /api/v1/users của BE nhánh dev,
// để khi tắt mock thì trang chạy với BE thật không phải sửa.
import { AccountStatus, USER_ROLE_LABELS, UserRole } from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import type {
  AuditLogItem,
  CreateUserRequest,
  UserItem,
  UserListQuery,
  UserListResponse,
} from '@/features/users/types';

const MOCK_ACTOR = 'Nguyễn Minh Quản';

let mockUsers: UserItem[] = [
  {
    id: 101,
    fullName: 'Nguyễn Thảo Linh',
    email: 'thao.linh@sportcore.vn',
    phone: '0912555142',
    role: UserRole.MEMBER,
    accountStatus: AccountStatus.ACTIVE,
    lastLoginAt: '2026-12-01T02:10:00Z',
  },
  {
    id: 102,
    fullName: 'Trần Minh Khang',
    email: 'minh.khang@sportcore.vn',
    phone: '0912555187',
    role: UserRole.MEMBER,
    accountStatus: AccountStatus.ACTIVE,
    lastLoginAt: '2026-11-30T11:20:00Z',
  },
  {
    id: 103,
    fullName: 'Lê Ngọc Anh',
    email: 'ngoc.anh@sportcore.vn',
    phone: '0912555129',
    role: UserRole.MEMBER,
    accountStatus: AccountStatus.ACTIVE,
    lastLoginAt: null,
  },
  {
    id: 104,
    fullName: 'Phạm Quốc Bảo',
    email: 'quoc.bao@sportcore.vn',
    phone: '0912555164',
    role: UserRole.MEMBER,
    accountStatus: AccountStatus.ACTIVE,
    lastLoginAt: '2026-11-28T08:05:00Z',
  },
  {
    id: 105,
    fullName: 'Vũ Hà My',
    email: 'ha.my@sportcore.vn',
    phone: '0912555211',
    role: UserRole.MEMBER,
    accountStatus: AccountStatus.INACTIVE,
    lastLoginAt: '2026-10-02T09:00:00Z',
  },
  {
    id: 106,
    fullName: 'Đỗ Tuấn Kiệt',
    email: 'tuan.kiet@sportcore.vn',
    phone: '0912555254',
    role: UserRole.MEMBER,
    accountStatus: AccountStatus.LOCKED,
    lastLoginAt: '2026-11-15T13:40:00Z',
  },
  {
    id: 201,
    fullName: 'Trần Hoàng Huấn',
    email: 'hoang.huan@sportcore.vn',
    phone: '0901222011',
    role: UserRole.COACH,
    accountStatus: AccountStatus.ACTIVE,
    lastLoginAt: '2026-12-01T00:30:00Z',
  },
  {
    id: 202,
    fullName: 'Bùi Thị Lan Phương',
    email: 'lan.phuong@sportcore.vn',
    phone: '0901222024',
    role: UserRole.COACH,
    accountStatus: AccountStatus.ACTIVE,
    lastLoginAt: '2026-11-30T23:50:00Z',
  },
  {
    id: 203,
    fullName: 'Ngô Đức Mạnh',
    email: 'duc.manh@sportcore.vn',
    phone: '0901222039',
    role: UserRole.COACH,
    accountStatus: AccountStatus.INACTIVE,
    lastLoginAt: null,
  },
  {
    id: 301,
    fullName: 'Nguyễn Minh Quản',
    email: 'manager@sportcore.vn',
    phone: '0901000001',
    role: UserRole.CENTER_MANAGER,
    accountStatus: AccountStatus.ACTIVE,
    lastLoginAt: '2026-12-01T01:00:00Z',
  },
  {
    id: 302,
    fullName: 'Lê Thị Lễ Tân',
    email: 'reception@sportcore.vn',
    phone: '0901000003',
    role: UserRole.RECEPTIONIST,
    accountStatus: AccountStatus.ACTIVE,
    lastLoginAt: '2026-12-01T00:45:00Z',
  },
  {
    id: 303,
    fullName: 'Hoàng Phương Nhi',
    email: 'phuong.nhi@sportcore.vn',
    phone: '0901000008',
    role: UserRole.RECEPTIONIST,
    accountStatus: AccountStatus.ACTIVE,
    lastLoginAt: '2026-11-29T07:15:00Z',
  },
];

let mockAuditLogs: AuditLogItem[] = [
  {
    id: 1,
    actorName: MOCK_ACTOR,
    action: 'Cập nhật giá gói VIP 12 tháng',
    entityType: 'MembershipPackage',
    entityId: 3,
    createdAt: '2026-12-01T02:42:00Z',
  },
  {
    id: 2,
    actorName: 'Lê Thị Lễ Tân',
    action: 'Thêm thành viên Nguyễn Thảo Linh',
    entityType: 'User',
    entityId: 101,
    createdAt: '2026-12-01T02:18:00Z',
  },
  {
    id: 3,
    actorName: 'Lê Thị Lễ Tân',
    action: 'Ghi nhận thanh toán tiền mặt cho Trần Minh Khang',
    entityType: 'Payment',
    entityId: 55,
    createdAt: '2026-11-30T09:15:00Z',
  },
  {
    id: 4,
    actorName: MOCK_ACTOR,
    action: 'Vô hiệu hóa tài khoản HLV Ngô Đức Mạnh',
    entityType: 'User',
    entityId: 203,
    createdAt: '2026-11-30T07:30:00Z',
  },
];

function delay(ms = 120): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function findUser(userId: number): UserItem {
  const user = mockUsers.find((u) => u.id === userId);
  if (!user) throw new ApiClientError(404, 'Không tìm thấy người dùng');
  return user;
}

function addAuditLog(action: string, entityId: number) {
  mockAuditLogs = [
    {
      id: Date.now(),
      actorName: MOCK_ACTOR,
      action,
      entityType: 'User',
      entityId,
      createdAt: new Date().toISOString(),
    },
    ...mockAuditLogs,
  ];
}

export async function mockFetchUsers(query: UserListQuery): Promise<ApiResponse<UserListResponse>> {
  await delay();
  const keyword = query.keyword?.trim().toLowerCase() ?? '';

  const filtered = mockUsers.filter((user) => {
    if (query.role && user.role !== query.role) return false;
    if (query.status && user.accountStatus !== query.status) return false;
    if (keyword) {
      const haystack = `${user.fullName} ${user.email} ${user.phone ?? ''}`.toLowerCase();
      if (!haystack.includes(keyword)) return false;
    }
    return true;
  });

  // Phân trang giống Spring: page bắt đầu từ 0
  const totalElements = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalElements / query.size));
  const items = filtered.slice(query.page * query.size, (query.page + 1) * query.size);

  return {
    code: 200,
    message: 'Success',
    data: {
      items,
      page: query.page,
      size: query.size,
      totalElements,
      totalPages,
      last: query.page >= totalPages - 1,
    },
  };
}

export async function mockCreateUser(payload: CreateUserRequest): Promise<ApiResponse<UserItem>> {
  await delay(150);
  const email = payload.email.trim().toLowerCase();
  // BR01: email không trùng
  if (mockUsers.some((u) => u.email.toLowerCase() === email)) {
    throw new ApiClientError(409, 'Email đã tồn tại', [
      { field: 'email', message: 'Email này đã được sử dụng' },
    ]);
  }

  const created: UserItem = {
    id: Math.max(...mockUsers.map((u) => u.id)) + 1,
    fullName: payload.fullName.trim(),
    email,
    phone: payload.phone?.trim() || null,
    role: payload.role,
    accountStatus: payload.accountStatus ?? AccountStatus.ACTIVE,
    lastLoginAt: null,
  };
  mockUsers = [created, ...mockUsers];
  addAuditLog(
    `Thêm ${USER_ROLE_LABELS[created.role].toLowerCase()} ${created.fullName}`,
    created.id,
  );

  return { code: 201, message: 'User created successfully', data: created };
}

export async function mockUpdateUserRole(
  userId: number,
  role: UserRole,
): Promise<ApiResponse<UserItem>> {
  await delay(120);
  const updated = { ...findUser(userId), role };
  mockUsers = mockUsers.map((u) => (u.id === userId ? updated : u));
  addAuditLog(`Đổi vai trò ${updated.fullName} thành ${USER_ROLE_LABELS[role]}`, userId);
  return { code: 200, message: 'User role updated successfully', data: updated };
}

export async function mockUpdateUserStatus(
  userId: number,
  accountStatus: AccountStatus,
): Promise<ApiResponse<UserItem>> {
  await delay(120);
  const updated = { ...findUser(userId), accountStatus };
  mockUsers = mockUsers.map((u) => (u.id === userId ? updated : u));
  addAuditLog(
    accountStatus === AccountStatus.ACTIVE
      ? `Kích hoạt lại tài khoản ${updated.fullName}`
      : `Vô hiệu hóa tài khoản ${updated.fullName}`,
    userId,
  );
  return { code: 200, message: 'User status updated successfully', data: updated };
}

export async function mockFetchAuditLogs(limit: number): Promise<ApiResponse<AuditLogItem[]>> {
  await delay(80);
  return { code: 200, message: 'Success', data: mockAuditLogs.slice(0, limit) };
}
