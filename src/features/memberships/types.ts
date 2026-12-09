import type { AccountStatus, SubscriptionStatus } from '@/shared/constants/enums';

// Khớp MembershipPackageResponse của BE (GET /api/v1/membership-packages[/manage])
export interface MembershipPackage {
  id: number;
  name: string;
  description: string | null;
  price: number; // BigDecimal serialized as JSON number (VND)
  durationDays: number;
  sessionLimit: number | null; // null = không giới hạn số buổi
  isActive: boolean;
}

// Khớp MembershipPackageRequest của BE (POST / PUT /api/v1/membership-packages)
export interface MembershipPackagePayload {
  name: string;
  description: string | null;
  price: number;
  durationDays: number;
  sessionLimit: number | null;
  isActive: boolean;
}

// Khớp SubscriptionResponse của BE và SubscriptionResponseDto trong contract Payment
export interface MemberSubscription {
  id: number;
  membershipPackageId: number;
  membershipPackageName: string;
  status: SubscriptionStatus;
  price: number; // BigDecimal serialized as JSON number (VND)
  startDate: string; // LocalDate YYYY-MM-DD (không múi giờ)
  endDate: string; // LocalDate YYYY-MM-DD (không múi giờ)
  remainingSessions: number | null;
}

// Khớp CreateSubscriptionRequest của BE
export interface CreateSubscriptionPayload {
  membershipPackageId: number;
}

// Dữ liệu học viên dùng cho màn hình lễ tân / quản lý đăng ký & gia hạn hộ
export interface MemberLookupOption {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  accountStatus: AccountStatus;
}

// Contract state truyền sang /payments/subscriptions/:subscriptionId/checkout
export interface MembershipCheckoutState {
  from: 'memberships';
  subscription: MemberSubscription;
}
