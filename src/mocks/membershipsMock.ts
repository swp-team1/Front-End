// Mock cho module memberships khi VITE_USE_MOCK=true.
// Dữ liệu khớp với ID/tên gói trong paymentsMock.ts và usersMock.ts để chạy liền mạch luồng demo.
import { AccountStatus, SubscriptionStatus } from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import { toDateKeyVN } from '@/shared/utils/format';
import type {
  CreateSubscriptionPayload,
  MemberLookupOption,
  MembershipPackage,
  MembershipPackagePayload,
  MemberSubscription,
} from '@/features/memberships/types';

interface StoredMockPackage extends MembershipPackage {
  deletedAt: string | null;
}

interface StoredMockSubscription extends MemberSubscription {
  memberId: number;
}

const PERIOD_STATUSES = new Set<SubscriptionStatus>([
  SubscriptionStatus.ACTIVE,
  SubscriptionStatus.SCHEDULED,
]);

const RENEWABLE_STATUSES = new Set<SubscriptionStatus>([
  SubscriptionStatus.ACTIVE,
  SubscriptionStatus.SCHEDULED,
  SubscriptionStatus.EXPIRED,
]);

function delay(ms = 180): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function addDays(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const MOCK_MEMBERS: MemberLookupOption[] = [
  {
    id: 4,
    fullName: 'Phạm Văn Học Viên',
    email: 'member@sportcenter.vn',
    phone: '0901000004',
    accountStatus: AccountStatus.ACTIVE,
  },
  {
    id: 101,
    fullName: 'Nguyễn Thảo Linh',
    email: 'thao.linh@sportcore.vn',
    phone: '0902000101',
    accountStatus: AccountStatus.ACTIVE,
  },
  {
    id: 102,
    fullName: 'Trần Minh Khang',
    email: 'minh.khang@sportcore.vn',
    phone: '0902000102',
    accountStatus: AccountStatus.ACTIVE,
  },
  {
    id: 104,
    fullName: 'Phạm Quốc Bảo',
    email: 'quoc.bao@sportcore.vn',
    phone: '0902000104',
    accountStatus: AccountStatus.ACTIVE,
  },
];

let mockPackages: StoredMockPackage[] = [];
let mockSubscriptions: StoredMockSubscription[] = [];
let nextPackageId = 10;
let nextSubscriptionId = 510;

function seed() {
  const today = toDateKeyVN();
  mockPackages = [
    {
      id: 1,
      name: 'Gói Tháng Cơ bản (30 ngày)',
      description: 'Phù hợp người mới bắt đầu, sử dụng toàn bộ khu tập cơ bản và tối đa 12 buổi lớp nhóm.',
      price: 650_000,
      durationDays: 30,
      sessionLimit: 12,
      isActive: true,
      deletedAt: null,
    },
    {
      id: 2,
      name: 'Gói Quý Pro (90 ngày)',
      description: 'Không giới hạn số buổi tập trong 90 ngày, ưu tiên đặt lịch các lớp Yoga, Boxing & HIIT.',
      price: 1_950_000,
      durationDays: 90,
      sessionLimit: null,
      isActive: true,
      deletedAt: null,
    },
    {
      id: 3,
      name: 'Gói Năm VIP (365 ngày)',
      description: 'Trọn gói 365 ngày không giới hạn buổi tập, kèm tư vấn kế hoạch tập luyện định kỳ.',
      price: 7_580_000,
      durationDays: 365,
      sessionLimit: null,
      isActive: true,
      deletedAt: null,
    },
    {
      id: 4,
      name: 'Gói 10 Buổi Linh hoạt',
      description: 'Dành cho học viên bận rộn, linh hoạt 10 buổi trong thời hạn 60 ngày.',
      price: 850_000,
      durationDays: 60,
      sessionLimit: 10,
      isActive: true,
      deletedAt: null,
    },
    {
      id: 5,
      name: 'Gói Khuyến mãi Hè (Tạm ngưng)',
      description: 'Chương trình ưu đãi theo mùa đã dừng mở bán mới.',
      price: 490_000,
      durationDays: 30,
      sessionLimit: 8,
      isActive: false,
      deletedAt: null,
    },
  ];

  // Khớp subscriptionId 501–504 của paymentsMock.ts
  mockSubscriptions = [
    {
      id: 501,
      memberId: 4,
      membershipPackageId: 2,
      membershipPackageName: 'Gói Quý Pro (90 ngày)',
      status: SubscriptionStatus.PENDING_PAYMENT,
      price: 1_950_000,
      startDate: addDays(today, 11),
      endDate: addDays(today, 100),
      remainingSessions: null,
    },
    {
      id: 499,
      memberId: 4,
      membershipPackageId: 1,
      membershipPackageName: 'Gói Tháng Cơ bản (30 ngày)',
      status: SubscriptionStatus.ACTIVE,
      price: 650_000,
      startDate: addDays(today, -19),
      endDate: addDays(today, 10),
      remainingSessions: 5,
    },
    {
      id: 502,
      memberId: 101,
      membershipPackageId: 3,
      membershipPackageName: 'Gói Năm VIP (365 ngày)',
      status: SubscriptionStatus.ACTIVE,
      price: 7_580_000,
      startDate: addDays(today, -30),
      endDate: addDays(today, 334),
      remainingSessions: null,
    },
    {
      id: 503,
      memberId: 102,
      membershipPackageId: 1,
      membershipPackageName: 'Gói Tháng Cơ bản (30 ngày)',
      status: SubscriptionStatus.EXPIRED,
      price: 650_000,
      startDate: addDays(today, -45),
      endDate: addDays(today, -16),
      remainingSessions: 0,
    },
    {
      id: 504,
      memberId: 104,
      membershipPackageId: 2,
      membershipPackageName: 'Gói Quý Pro (90 ngày)',
      status: SubscriptionStatus.PENDING_PAYMENT,
      price: 1_950_000,
      startDate: today,
      endDate: addDays(today, 89),
      remainingSessions: null,
    },
  ];

  nextPackageId = 10;
  nextSubscriptionId = 510;
}

seed();

export function resetMembershipsMock(): void {
  seed();
}

/**
 * Tra cứu subscription trong kho mock theo subscriptionId và memberId (dùng cho paymentsMock khi
 * mở lại trang checkout mà không có snapshot trong location.state).
 */
export function findMockSubscriptionById(
  subscriptionId: number,
  memberId: number,
): MemberSubscription | null {
  const found = mockSubscriptions.find(
    (sub) => sub.id === subscriptionId && sub.memberId === memberId,
  );
  return found ? toSubscriptionDto(found) : null;
}

/**
 * Đồng bộ trạng thái subscription trong mock khi thanh toán thành công (khớp nghiệp vụ BE:
 * PENDING_PAYMENT -> SCHEDULED nếu startDate > hôm nay theo giờ VN, ngược lại -> ACTIVE).
 */
export function syncMockSubscriptionOnPaymentPaid(
  subscriptionId: number,
): MemberSubscription | null {
  const today = toDateKeyVN();
  let updated: StoredMockSubscription | null = null;

  mockSubscriptions = mockSubscriptions.map((sub) => {
    if (sub.id !== subscriptionId) return sub;
    if (sub.status !== SubscriptionStatus.PENDING_PAYMENT) {
      updated = sub;
      return sub;
    }
    const nextStatus =
      sub.startDate > today ? SubscriptionStatus.SCHEDULED : SubscriptionStatus.ACTIVE;
    updated = { ...sub, status: nextStatus };
    return updated;
  });

  return updated ? toSubscriptionDto(updated) : null;
}

function toPackageDto(pkg: StoredMockPackage): MembershipPackage {
  return {
    id: pkg.id,
    name: pkg.name,
    description: pkg.description,
    price: pkg.price,
    durationDays: pkg.durationDays,
    sessionLimit: pkg.sessionLimit,
    isActive: pkg.isActive,
  };
}

function toSubscriptionDto(sub: StoredMockSubscription): MemberSubscription {
  return {
    id: sub.id,
    membershipPackageId: sub.membershipPackageId,
    membershipPackageName: sub.membershipPackageName,
    status: sub.status,
    price: sub.price,
    startDate: sub.startDate,
    endDate: sub.endDate,
    remainingSessions: sub.remainingSessions,
  };
}

function computeNextStartDate(memberId: number, today: string): string {
  const latestEnd = mockSubscriptions
    .filter(
      (sub) =>
        sub.memberId === memberId && PERIOD_STATUSES.has(sub.status) && sub.endDate >= today,
    )
    .map((sub) => sub.endDate)
    .sort()
    .at(-1);

  return latestEnd ? addDays(latestEnd, 1) : today;
}

function createPendingMockSubscription(
  memberId: number,
  pkg: StoredMockPackage,
): MemberSubscription {
  const hasPending = mockSubscriptions.some(
    (sub) => sub.memberId === memberId && sub.status === SubscriptionStatus.PENDING_PAYMENT,
  );
  if (hasPending) {
    throw new ApiClientError(409, 'Học viên đang có một gói đăng ký chờ thanh toán');
  }
  if (pkg.price <= 0) {
    throw new ApiClientError(400, 'Giá gói tập phải lớn hơn 0');
  }

  const today = toDateKeyVN();
  const startDate = computeNextStartDate(memberId, today);
  const endDate = addDays(startDate, pkg.durationDays - 1);

  const created: StoredMockSubscription = {
    id: nextSubscriptionId++,
    memberId,
    membershipPackageId: pkg.id,
    membershipPackageName: pkg.name,
    status: SubscriptionStatus.PENDING_PAYMENT,
    price: pkg.price,
    startDate,
    endDate,
    remainingSessions: pkg.sessionLimit,
  };

  mockSubscriptions = [created, ...mockSubscriptions];
  return toSubscriptionDto(created);
}

export async function mockListActivePackages(): Promise<ApiResponse<MembershipPackage[]>> {
  await delay();
  const data = mockPackages
    .filter((pkg) => pkg.deletedAt === null && pkg.isActive)
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
    .map(toPackageDto);
  return { code: 200, message: 'Success', data };
}

export async function mockListPackagesForManager(): Promise<ApiResponse<MembershipPackage[]>> {
  await delay();
  const data = mockPackages
    .filter((pkg) => pkg.deletedAt === null)
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
    .map(toPackageDto);
  return { code: 200, message: 'Success', data };
}

export async function mockCreatePackage(
  payload: MembershipPackagePayload,
): Promise<ApiResponse<MembershipPackage>> {
  await delay();
  const normalizedName = payload.name.trim();
  const duplicated = mockPackages.some(
    (pkg) => pkg.deletedAt === null && pkg.name.toLowerCase() === normalizedName.toLowerCase(),
  );
  if (duplicated) {
    throw new ApiClientError(409, 'Tên gói thành viên đã tồn tại', [
      { field: 'name', message: 'Tên gói thành viên đã tồn tại' },
    ]);
  }

  const created: StoredMockPackage = {
    id: nextPackageId++,
    name: normalizedName,
    description: payload.description?.trim() || null,
    price: payload.price,
    durationDays: payload.durationDays,
    sessionLimit: payload.sessionLimit,
    isActive: payload.isActive,
    deletedAt: null,
  };
  mockPackages = [created, ...mockPackages];
  return { code: 201, message: 'Tạo gói thành viên thành công', data: toPackageDto(created) };
}

export async function mockUpdatePackage(
  id: number,
  payload: MembershipPackagePayload,
): Promise<ApiResponse<MembershipPackage>> {
  await delay();
  const target = mockPackages.find((pkg) => pkg.id === id && pkg.deletedAt === null);
  if (!target) {
    throw new ApiClientError(404, 'Không tìm thấy gói thành viên');
  }

  const normalizedName = payload.name.trim();
  const duplicated = mockPackages.some(
    (pkg) =>
      pkg.deletedAt === null &&
      pkg.id !== id &&
      pkg.name.toLowerCase() === normalizedName.toLowerCase(),
  );
  if (duplicated) {
    throw new ApiClientError(409, 'Tên gói thành viên đã tồn tại', [
      { field: 'name', message: 'Tên gói thành viên đã tồn tại' },
    ]);
  }

  const updated: StoredMockPackage = {
    ...target,
    name: normalizedName,
    description: payload.description?.trim() || null,
    price: payload.price,
    durationDays: payload.durationDays,
    sessionLimit: payload.sessionLimit,
    isActive: payload.isActive,
  };
  mockPackages = mockPackages.map((pkg) => (pkg.id === id ? updated : pkg));
  return { code: 200, message: 'Cập nhật gói thành viên thành công', data: toPackageDto(updated) };
}

export async function mockDeletePackage(id: number): Promise<ApiResponse<null>> {
  await delay();
  const target = mockPackages.find((pkg) => pkg.id === id && pkg.deletedAt === null);
  if (!target) {
    throw new ApiClientError(404, 'Không tìm thấy gói thành viên');
  }

  mockPackages = mockPackages.map((pkg) =>
    pkg.id === id ? { ...pkg, isActive: false, deletedAt: new Date().toISOString() } : pkg,
  );
  return { code: 200, message: 'Đã xóa gói thành viên', data: null };
}

export async function mockListSubscriptionsForMember(
  memberId: number,
): Promise<ApiResponse<MemberSubscription[]>> {
  await delay();
  const data = mockSubscriptions
    .filter((sub) => sub.memberId === memberId)
    .sort((a, b) => b.id - a.id)
    .map(toSubscriptionDto);
  return { code: 200, message: 'Success', data };
}

export async function mockCreateSubscription(
  memberId: number,
  payload: CreateSubscriptionPayload,
): Promise<ApiResponse<MemberSubscription>> {
  await delay();
  const pkg = mockPackages.find(
    (item) => item.id === payload.membershipPackageId && item.deletedAt === null && item.isActive,
  );
  if (!pkg) {
    throw new ApiClientError(404, 'Gói thành viên không tồn tại hoặc đã ngừng mở bán');
  }

  const created = createPendingMockSubscription(memberId, pkg);
  return { code: 201, message: 'Đã tạo gói đăng ký chờ thanh toán', data: created };
}

export async function mockRenewSubscription(
  memberId: number,
  subscriptionId: number,
): Promise<ApiResponse<MemberSubscription>> {
  await delay();
  const current = mockSubscriptions.find(
    (sub) => sub.id === subscriptionId && sub.memberId === memberId,
  );
  if (!current) {
    throw new ApiClientError(404, 'Không tìm thấy gói đăng ký cần gia hạn');
  }
  if (!RENEWABLE_STATUSES.has(current.status)) {
    throw new ApiClientError(
      409,
      'Chỉ có thể gia hạn gói đang hoạt động, đã lên lịch hoặc đã hết hạn',
    );
  }

  const pkg = mockPackages.find(
    (item) => item.id === current.membershipPackageId && item.deletedAt === null && item.isActive,
  );
  if (!pkg) {
    throw new ApiClientError(404, 'Gói thành viên gốc đã ngừng mở bán, vui lòng chọn gói khác');
  }

  const renewed = createPendingMockSubscription(memberId, pkg);
  return { code: 201, message: 'Đã tạo yêu cầu gia hạn chờ thanh toán', data: renewed };
}

export async function mockSearchMembers(
  keyword: string,
): Promise<ApiResponse<MemberLookupOption[]>> {
  await delay(120);
  const q = keyword.trim().toLowerCase();
  const data = q
    ? MOCK_MEMBERS.filter(
        (m) =>
          m.fullName.toLowerCase().includes(q) ||
          m.email.toLowerCase().includes(q) ||
          (m.phone?.includes(q) ?? false),
      )
    : MOCK_MEMBERS;
  return { code: 200, message: 'Success', data };
}
