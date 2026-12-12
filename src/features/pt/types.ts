import type {
  AccountStatus,
  PackageType,
  PtBookingStatus,
  PtCreditStatus,
  SubscriptionStatus,
} from '@/shared/constants/enums';

// Tên trường khớp DTO của BE (dev 2f18c53, package modules/pt). Giờ là "HH:mm:ss", thời điểm là UTC.

/** PtCoachResponse: GET /api/v1/pt/coaches */
export interface PtCoach {
  coachId: number;
  fullName: string;
  specialization: string | null;
  bio: string | null;
}

/** PtSlotResponse: GET /api/v1/pt/coaches/{coachId}/slots */
export interface PtSlot {
  startTime: string;
  endTime: string;
}

/** AvailabilityResponse: một khung giờ rảnh của HLV trong một ngày cụ thể. */
export interface PtAvailability {
  id: number;
  coachId: number;
  coachName: string;
  availableDate: string;
  startTime: string;
  endTime: string;
}

export interface PtAvailabilityRequest {
  coachId?: number;
  availableDate: string;
  startTime: string;
  endTime: string;
}

export interface PtAvailabilityCopyRequest {
  coachId?: number;
  sourceDate: string;
  targetDates: string[];
}

export interface PtAvailabilityCopyResult {
  created: PtAvailability[];
  skipped: number;
}

/** PtBookingResponse */
export interface PtBooking {
  id: number;
  memberId: number;
  memberName: string;
  coachId: number;
  coachName: string;
  subscriptionId: number;
  bookingDate: string;
  startTime: string;
  endTime: string;
  status: PtBookingStatus;
  creditStatus: PtCreditStatus;
  bookedAt: string;
  completedAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  notes: string | null;
}

/** PtBookingRequest (MEMBER). PtStaffBookingRequest có thêm memberId. */
export interface PtBookingRequest {
  memberId?: number;
  coachId: number;
  subscriptionId: number;
  bookingDate: string;
  startTime: string;
  notes?: string;
}

export interface PtBookingFilters {
  memberId?: number;
  coachId?: number;
  status?: PtBookingStatus;
  fromDate?: string;
  toDate?: string;
}

/** SubscriptionResponse, chỉ các trường trang PT dùng. */
export interface PtSubscription {
  id: number;
  memberId: number;
  membershipPackageName: string;
  status: SubscriptionStatus;
  startDate: string;
  endDate: string;
  remainingSessions: number | null;
  packageType?: PackageType | null;
  sessionDurationMinutes?: number | null;
}

/** GET /api/v1/users, dùng khi lễ tân tìm hội viên hoặc quản lý chọn HLV. */
export interface PtUserOption {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  accountStatus?: AccountStatus;
}
