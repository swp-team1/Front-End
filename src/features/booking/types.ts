import type {
  BookingCreditStatus,
  BookingStatus,
  ClassSessionStatus,
  PackageType,
  SubscriptionStatus,
  UserRole,
} from '@/shared/constants/enums';

export interface BookingViewer {
  id: number;
  fullName: string;
  role: typeof UserRole.MEMBER | typeof UserRole.RECEPTIONIST;
}

export interface BookingMember {
  id: number;
  fullName: string;
  email: string;
}

/** Projection of ClassSessionResponse used by the booking workspace. */
export interface BookingSession {
  id: number;
  sportClassId: number;
  sportClassName: string;
  disciplineName: string;
  coachName: string;
  substituteCoachName: string | null;
  roomName: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  capacity: number;
  currentBookings: number;
  availableSpots: number;
  status: ClassSessionStatus;
}

export interface BookingSubscription {
  id: number;
  membershipPackageName: string;
  status: SubscriptionStatus;
  startDate: string;
  endDate: string;
  remainingSessions: number | null;
  /** BE 2855625 trở đi mới có. Thiếu thì là gói nhóm. */
  packageType?: PackageType | null;
}

export interface BookingRecord {
  id: number;
  classSessionId: number;
  className: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  memberId: number;
  memberName: string;
  subscriptionId: number;
  status: BookingStatus;
  creditStatus: BookingCreditStatus;
  bookedAt: string;
  cancelledAt: string | null;
  cancellationReason: string | null;
}

export interface CreateBookingRequest {
  classSessionId: number;
  subscriptionId: number;
}
