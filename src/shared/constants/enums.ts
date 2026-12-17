// Synced verbatim with Back-End/src/main/java/fpt/sportcentermanagement/common/enums/*.java

export const OtpPurpose = {
  EMAIL_VERIFICATION: 'EMAIL_VERIFICATION',
  PASSWORD_RESET: 'PASSWORD_RESET',
  LOGIN_VERIFICATION: 'LOGIN_VERIFICATION',
} as const;
export type OtpPurpose = (typeof OtpPurpose)[keyof typeof OtpPurpose];

export const UserRole = {
  MANAGER: 'MANAGER',
  COACH: 'COACH',
  MEMBER: 'MEMBER',
  RECEPTIONIST: 'RECEPTIONIST',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const AccountStatus = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  LOCKED: 'LOCKED',
} as const;
export type AccountStatus = (typeof AccountStatus)[keyof typeof AccountStatus];

export const SubscriptionStatus = {
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  SCHEDULED: 'SCHEDULED',
  ACTIVE: 'ACTIVE',
  EXPIRED: 'EXPIRED',
  CANCELLED: 'CANCELLED',
} as const;
export type SubscriptionStatus = (typeof SubscriptionStatus)[keyof typeof SubscriptionStatus];

export const ClassSessionStatus = {
  SCHEDULED: 'SCHEDULED',
  CANCELLED: 'CANCELLED',
  COMPLETED: 'COMPLETED',
} as const;
export type ClassSessionStatus = (typeof ClassSessionStatus)[keyof typeof ClassSessionStatus];

export const BookingStatus = {
  CONFIRMED: 'CONFIRMED',
  CANCELLED: 'CANCELLED',
} as const;
export type BookingStatus = (typeof BookingStatus)[keyof typeof BookingStatus];

export const BookingCreditStatus = {
  NOT_APPLICABLE: 'NOT_APPLICABLE',
  DEDUCTED: 'DEDUCTED',
  REFUNDED: 'REFUNDED',
} as const;
export type BookingCreditStatus = (typeof BookingCreditStatus)[keyof typeof BookingCreditStatus];

export const PaymentMethod = {
  CASH: 'CASH',
  BANK_TRANSFER: 'BANK_TRANSFER',
  ONLINE: 'ONLINE',
} as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

export const PaymentStatus = {
  PENDING: 'PENDING',
  RECONCILIATION_REQUIRED: 'RECONCILIATION_REQUIRED',
  PAID: 'PAID',
  FAILED: 'FAILED',
  REFUNDED: 'REFUNDED',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

/** Loại gói. BE coi gói thiếu loại là GROUP_CLASS. */
export const PackageType = {
  GROUP_CLASS: 'GROUP_CLASS',
  PERSONAL_TRAINING: 'PERSONAL_TRAINING',
} as const;
export type PackageType = (typeof PackageType)[keyof typeof PackageType];

export const PtBookingStatus = {
  CONFIRMED: 'CONFIRMED',
  COMPLETED: 'COMPLETED',
  NO_SHOW: 'NO_SHOW',
  CANCELLED: 'CANCELLED',
} as const;
export type PtBookingStatus = (typeof PtBookingStatus)[keyof typeof PtBookingStatus];

/** Buổi PT đã trừ, đã hoàn hay bị mất do vắng mặt. */
export const PtCreditStatus = {
  DEDUCTED: 'DEDUCTED',
  REFUNDED: 'REFUNDED',
  FORFEITED: 'FORFEITED',
} as const;
export type PtCreditStatus = (typeof PtCreditStatus)[keyof typeof PtCreditStatus];

export const AttendanceStatus = {
  PRESENT: 'PRESENT',
  ABSENT: 'ABSENT',
} as const;
export type AttendanceStatus = (typeof AttendanceStatus)[keyof typeof AttendanceStatus];

export const TrainingPlanStatus = {
  DRAFT: 'DRAFT',
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
  ARCHIVED: 'ARCHIVED',
} as const;
export type TrainingPlanStatus = (typeof TrainingPlanStatus)[keyof typeof TrainingPlanStatus];

export const TrainingAssignmentStatus = {
  ASSIGNED: 'ASSIGNED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
} as const;
export type TrainingAssignmentStatus =
  (typeof TrainingAssignmentStatus)[keyof typeof TrainingAssignmentStatus];

export const NotificationType = {
  CLASS_SCHEDULE: 'CLASS_SCHEDULE',
  CLASS_RESCHEDULED: 'CLASS_RESCHEDULED',
  CLASS_CANCELLED: 'CLASS_CANCELLED',
  SUBSCRIPTION_EXPIRING: 'SUBSCRIPTION_EXPIRING',
  SUBSCRIPTION_ACTIVATED: 'SUBSCRIPTION_ACTIVATED',
  SUBSCRIPTION_EXPIRED: 'SUBSCRIPTION_EXPIRED',
  PAYMENT_CONFIRMED: 'PAYMENT_CONFIRMED',
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  PAYMENT_RECONCILIATION_REQUIRED: 'PAYMENT_RECONCILIATION_REQUIRED',
  SUPPORT_REQUEST_CREATED: 'SUPPORT_REQUEST_CREATED',
  SUPPORT_REQUEST_UPDATED: 'SUPPORT_REQUEST_UPDATED',
  PT_BOOKING_CONFIRMED: 'PT_BOOKING_CONFIRMED',
  PT_BOOKING_CANCELLED: 'PT_BOOKING_CANCELLED',
  GENERAL: 'GENERAL',
} as const;
export type NotificationType = (typeof NotificationType)[keyof typeof NotificationType];

export const SupportRequestStatus = {
  OPEN: 'OPEN',
  IN_PROGRESS: 'IN_PROGRESS',
  RESOLVED: 'RESOLVED',
  CLOSED: 'CLOSED',
} as const;
export type SupportRequestStatus = (typeof SupportRequestStatus)[keyof typeof SupportRequestStatus];

export const AIMessageSenderType = {
  USER: 'USER',
  ASSISTANT: 'ASSISTANT',
  SYSTEM: 'SYSTEM',
} as const;
export type AIMessageSenderType = (typeof AIMessageSenderType)[keyof typeof AIMessageSenderType];

export const AIConversationType = {
  RECOMMENDATION: 'RECOMMENDATION',
  ASSISTANT: 'ASSISTANT',
} as const;
export type AIConversationType = (typeof AIConversationType)[keyof typeof AIConversationType];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  MANAGER: 'Quản lý trung tâm',
  COACH: 'Huấn luyện viên',
  MEMBER: 'Học viên / Thành viên',
  RECEPTIONIST: 'Nhân viên lễ tân',
};
