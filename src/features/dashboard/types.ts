import type {
  BookingStatus,
  ClassSessionStatus,
  PaymentStatus,
  PackageType,
  SubscriptionStatus,
} from '@/shared/constants/enums';

// Mỗi kiểu chỉ giữ các trường trang tổng quan dùng, tên trường khớp DTO của BE (dev 9dbbe9a).

/** GET /api/v1/class-sessions/weekly và /class-sessions/{id} */
export interface DashboardSession {
  id: number;
  sportClassName: string;
  coachName: string;
  substituteCoachName: string | null;
  roomName: string;
  sessionDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm:ss
  endTime: string;
  capacity: number;
  currentBookings: number;
  status: ClassSessionStatus;
}

/** GET /api/v1/payments?status= (nhân viên) và /payments/me (học viên) */
export interface DashboardPayment {
  id: number;
  subscriptionId: number;
  memberName: string | null;
  amount: number;
  status: PaymentStatus;
  createdAt: string;
}

export interface PaymentQueue {
  total: number;
  items: DashboardPayment[];
}

/** GET /api/v1/subscriptions/me và /subscriptions/members/{id} */
export interface DashboardSubscription {
  id: number;
  membershipPackageName: string;
  status: SubscriptionStatus;
  price: number;
  startDate: string;
  endDate: string;
  remainingSessions: number | null;
  /** Thiếu thì là gói nhóm (BE mặc định GROUP_CLASS). */
  packageType?: PackageType | null;
}

/** GET /api/v1/bookings/me */
export interface DashboardBooking {
  id: number;
  classSessionId: number;
  className: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  status: BookingStatus;
}

/** GET /api/v1/support-requests?status=OPEN */
export interface DashboardSupportRequest {
  id: number;
  memberName: string;
  createdAt: string;
}

/** GET /api/v1/users?role=MEMBER&keyword= */
export interface DashboardMember {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
}

/** GET /api/v1/reports/revenue. null: chế độ Mock không có số này. */
export interface RevenueSummary {
  paidRevenue: number;
  paidTransactions: number | null;
  activeMembers: number;
  confirmedBookings: number | null;
}

/** GET /api/v1/reports/revenue/series?granularity=DAY */
export interface RevenuePoint {
  period: string;
  revenue: number;
}

export interface RevenueOverview {
  rangeLabel: string;
  summary: RevenueSummary;
  points: RevenuePoint[];
}

/** GET /api/v1/reports/classes/occupancy */
export interface ClassOccupancy {
  sportClassId: number;
  sportClassName: string;
  totalCapacity: number;
  totalBookings: number;
  occupancyRatePercent: number;
}
