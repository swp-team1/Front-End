// Mock cho module memberships khi VITE_USE_MOCK=true.
// Dữ liệu khớp với ID/tên gói trong paymentsMock.ts và usersMock.ts để chạy liền mạch luồng demo.
import { AccountStatus, PackageType, SubscriptionStatus } from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import { toDateKeyVN } from '@/shared/utils/format';
import {
  DEFAULT_PT_SESSION_DURATION_MINUTES,
  PT_SESSION_DURATION_OPTIONS,
} from '@/features/memberships/constants';
import type {
  CreateSubscriptionPayload,
  MemberLookupOption,
  MembershipPackage,
  MembershipPackagePayload,
  MemberSubscription,
} from '@/features/memberships/types';

const VALID_PT_DURATIONS = new Set<number>(PT_SESSION_DURATION_OPTIONS);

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
      description:
        'Phù hợp người mới bắt đầu, sử dụng toàn bộ khu tập cơ bản và tối đa 12 buổi lớp nhóm.',
      price: 650_000,
      durationDays: 30,
      sessionLimit: 12,
      isActive: true,
      packageType: PackageType.GROUP_CLASS,
      sessionDurationMinutes: null,
      deletedAt: null,
    },
    {
      id: 2,
      name: 'Gói Quý Pro (90 ngày)',
      description:
        'Không giới hạn số buổi tập trong 90 ngày, ưu tiên đặt lịch các lớp Yoga, Boxing & HIIT.',
      price: 1_950_000,
      durationDays: 90,
      sessionLimit: null,
      isActive: true,
      packageType: PackageType.GROUP_CLASS,
      sessionDurationMinutes: null,
      deletedAt: null,
    },
    {
      id: 3,
      name: 'Gói Năm VIP (365 ngày)',
      description:
        'Trọn gói 365 ngày không giới hạn buổi tập, kèm tư vấn kế hoạch tập luyện định kỳ.',
      price: 7_580_000,
      durationDays: 365,
      sessionLimit: null,
      isActive: true,
      packageType: PackageType.GROUP_CLASS,
      sessionDurationMinutes: null,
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
      packageType: PackageType.GROUP_CLASS,
      sessionDurationMinutes: null,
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
      packageType: PackageType.GROUP_CLASS,
      sessionDurationMinutes: null,
      deletedAt: null,
    },
    {
      id: 6,
      name: 'Gói PT 1-1 Cơ bản (10 buổi)',
      description:
        '10 buổi tập 1-1 kèm riêng với HLV, linh hoạt chọn khung giờ rảnh và hoạt động song song với gói lớp nhóm.',
      price: 3_500_000,
      durationDays: 60,
      sessionLimit: 10,
      isActive: true,
      packageType: PackageType.PERSONAL_TRAINING,
      sessionDurationMinutes: 60,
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
      packageType: PackageType.GROUP_CLASS,
      sessionDurationMinutes: null,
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
      packageType: PackageType.GROUP_CLASS,
      sessionDurationMinutes: null,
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
      packageType: PackageType.GROUP_CLASS,
      sessionDurationMinutes: null,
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
      packageType: PackageType.GROUP_CLASS,
      sessionDurationMinutes: null,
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
      packageType: PackageType.GROUP_CLASS,
      sessionDurationMinutes: null,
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
    packageType: pkg.packageType ?? PackageType.GROUP_CLASS,
    sessionDurationMinutes: pkg.sessionDurationMinutes ?? null,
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
    packageType: sub.packageType ?? PackageType.GROUP_CLASS,
    sessionDurationMinutes: sub.sessionDurationMinutes ?? null,
  };
}

function computeNextStartDate(memberId: number, today: string, packageType: PackageType): string {
  // Khớp BE MemberSubscriptionService.nextStartDate: gói PT kích hoạt ngay hôm nay và chạy song song.
  if (packageType === PackageType.PERSONAL_TRAINING) {
    return today;
  }
  const latestEnd = mockSubscriptions
    .filter(
      (sub) =>
        sub.memberId === memberId &&
        (sub.packageType ?? PackageType.GROUP_CLASS) === PackageType.GROUP_CLASS &&
        PERIOD_STATUSES.has(sub.status) &&
        sub.endDate >= today,
    )
    .map((sub) => sub.endDate)
    .sort()
    .at(-1);

  return latestEnd ? addDays(latestEnd, 1) : today;
}

function resolvePackageConfig(
  payload: MembershipPackagePayload,
  existing?: StoredMockPackage,
): {
  packageType: PackageType;
  sessionLimit: number | null;
  sessionDurationMinutes: number | null;
} {
  const packageType = payload.packageType ?? existing?.packageType ?? PackageType.GROUP_CLASS;
  const sessionLimit =
    payload.sessionLimit !== undefined
      ? payload.sessionLimit
      : existing && packageType === PackageType.PERSONAL_TRAINING
        ? existing.sessionLimit
        : null;

  if (packageType === PackageType.PERSONAL_TRAINING) {
    if (sessionLimit === null || sessionLimit < 1) {
      throw new ApiClientError(400, 'Gói PT 1-1 bắt buộc có số buổi lớn hơn 0', [
        { field: 'sessionLimit', message: 'Gói PT 1-1 bắt buộc nhập số buổi tập' },
      ]);
    }
    const duration =
      payload.sessionDurationMinutes ??
      existing?.sessionDurationMinutes ??
      DEFAULT_PT_SESSION_DURATION_MINUTES;
    if (!VALID_PT_DURATIONS.has(duration)) {
      throw new ApiClientError(400, 'Thời lượng mỗi buổi PT phải là 30, 45, 60 hoặc 90 phút', [
        {
          field: 'sessionDurationMinutes',
          message: 'Thời lượng mỗi buổi PT phải là 30, 45, 60 hoặc 90 phút',
        },
      ]);
    }
    return { packageType, sessionLimit, sessionDurationMinutes: duration };
  }

  if (payload.sessionDurationMinutes != null) {
    throw new ApiClientError(400, 'Thời lượng buổi chỉ áp dụng cho gói PT 1-1', [
      { field: 'sessionDurationMinutes', message: 'Thời lượng buổi chỉ áp dụng cho gói PT 1-1' },
    ]);
  }
  return { packageType, sessionLimit, sessionDurationMinutes: null };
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

  const packageType = pkg.packageType ?? PackageType.GROUP_CLASS;
  const today = toDateKeyVN();
  const startDate = computeNextStartDate(memberId, today, packageType);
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
    packageType,
    sessionDurationMinutes:
      packageType === PackageType.PERSONAL_TRAINING
        ? (pkg.sessionDurationMinutes ?? DEFAULT_PT_SESSION_DURATION_MINUTES)
        : null,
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

  const config = resolvePackageConfig(payload);
  const created: StoredMockPackage = {
    id: nextPackageId++,
    name: normalizedName,
    description: payload.description?.trim() || null,
    price: payload.price,
    durationDays: payload.durationDays,
    sessionLimit: config.sessionLimit,
    isActive: payload.isActive,
    packageType: config.packageType,
    sessionDurationMinutes: config.sessionDurationMinutes,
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

  const config = resolvePackageConfig(payload, target);
  const updated: StoredMockPackage = {
    ...target,
    name: normalizedName,
    description: payload.description?.trim() || null,
    price: payload.price,
    durationDays: payload.durationDays,
    sessionLimit: config.sessionLimit,
    isActive: payload.isActive,
    packageType: config.packageType,
    sessionDurationMinutes: config.sessionDurationMinutes,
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

/**
 * Hủy gói chờ thanh toán trong mock (khớp BE b32d263): chỉ PENDING_PAYMENT, gói người khác → 404.
 * `beforeCancel` cho phép module Payment kiểm tra/đóng giao dịch của gói trước khi đổi trạng thái.
 */
export function cancelMockSubscription(
  memberId: number,
  subscriptionId: number,
  beforeCancel: () => void,
): MemberSubscription {
  const subscription = mockSubscriptions.find(
    (item) => item.memberId === memberId && item.id === subscriptionId,
  );
  if (!subscription) {
    throw new ApiClientError(404, `Subscription not found with identifier: ${subscriptionId}`);
  }
  if (subscription.status !== SubscriptionStatus.PENDING_PAYMENT) {
    throw new ApiClientError(409, 'Only pending-payment subscriptions can be cancelled');
  }
  beforeCancel();
  subscription.status = SubscriptionStatus.CANCELLED;
  return toSubscriptionDto(subscription);
}

/** Đồng bộ fixture Membership khi Payment ghi nhận thu tại quầy trong chế độ mô phỏng. */
export function settleCounterSubscriptionMock(
  memberId: number,
  subscriptionId: number,
  amount: number,
) {
  const subscription = mockSubscriptions.find(
    (item) => item.memberId === memberId && item.id === subscriptionId,
  );
  if (
    !subscription ||
    subscription.status !== SubscriptionStatus.PENDING_PAYMENT ||
    subscription.price !== amount
  ) {
    throw new ApiClientError(409, 'Gói đăng ký không còn chờ khoản thanh toán này.');
  }
  subscription.status =
    subscription.startDate > toDateKeyVN()
      ? SubscriptionStatus.SCHEDULED
      : SubscriptionStatus.ACTIVE;
  return toSubscriptionDto(subscription);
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
