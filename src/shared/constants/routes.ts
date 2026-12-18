export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  VERIFY_OTP: '/verify-otp',
  FORGOT_PASSWORD: '/forgot-password',
  RESET_PASSWORD: '/reset-password',
  FORBIDDEN: '/403',

  // Authenticated app routes
  DASHBOARD: '/dashboard',

  // Flow 1: User & Membership
  USERS: '/users',
  MEMBERSHIPS: '/memberships',
  AUDIT_LOGS: '/audit-logs',
  PROFILE: '/profile',

  // Flow 2: Class Booking & Schedule
  CLASSES: '/classes',
  SCHEDULE: '/schedule',
  BOOKINGS: '/bookings',

  // Flow 3: Payment, Support & Reports
  PAYMENTS: '/payments',
  PAYMENT_SUBSCRIPTION_CHECKOUT: '/payments/subscriptions/:subscriptionId/checkout',
  PAYMENT_CHECKOUT: '/payments/checkout/:paymentId',
  PAYMENT_RETURN: '/payments/return', // Trang kết quả (FE tự điều hướng khi BE xác nhận); vẫn mở được liên kết PayOS cũ
  PAYMENT_CANCEL: '/payments/cancel', // Trang kết quả khi rời/hủy phiên; vẫn mở được liên kết PayOS cũ
  REPORTS: '/reports',
  SUPPORT: '/support',

  // Flow 4: Training & Attendance (Optional)
  ATTENDANCE: '/attendance',
  PT: '/pt',
  TRAINING: '/training',
  NOTIFICATIONS: '/notifications',

  // Flow 5 & 6: AI (Optional)
  AI_WORKOUT: '/ai-workout',
  AI_ASSISTANT: '/ai-assistant',
} as const;

export function parsePaymentId(value: string | null | undefined): number | null {
  if (value == null || !/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

export function paymentCheckoutPath(paymentId: number): string {
  return ROUTES.PAYMENT_CHECKOUT.replace(':paymentId', String(paymentId));
}

export function paymentSubscriptionCheckoutPath(subscriptionId: number): string {
  return ROUTES.PAYMENT_SUBSCRIPTION_CHECKOUT.replace(':subscriptionId', String(subscriptionId));
}

export function paymentResultPath(
  route: typeof ROUTES.PAYMENT_RETURN | typeof ROUTES.PAYMENT_CANCEL,
  paymentId: number,
): string {
  return `${route}?paymentId=${paymentId}`;
}

export function paymentCounterCollectPath(memberId: number, subscriptionId: number): string {
  return `${ROUTES.PAYMENTS}?collectMemberId=${memberId}&collectSubscriptionId=${subscriptionId}`;
}

export function bookingSessionPath(weekStart: string, sessionId: number): string {
  const params = new URLSearchParams({
    week: weekStart,
    sessionId: String(sessionId),
  });
  return `${ROUTES.BOOKINGS}?${params.toString()}`;
}
