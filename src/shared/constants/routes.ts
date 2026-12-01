export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  FORGOT_PASSWORD: '/forgot-password',
  FORBIDDEN: '/403',

  // Authenticated app routes
  DASHBOARD: '/dashboard',

  // Flow 1: User & Membership
  USERS: '/users',
  MEMBERSHIPS: '/memberships',
  SUBSCRIPTIONS: '/subscriptions',
  AUDIT_LOGS: '/audit-logs',
  PROFILE: '/profile',

  // Flow 2: Class Booking & Schedule
  CLASSES: '/classes',
  SCHEDULE: '/schedule',
  BOOKINGS: '/bookings',

  // Flow 3: Payment, Support & Reports
  PAYMENTS: '/payments',
  REPORTS: '/reports',
  SUPPORT: '/support',

  // Flow 4: Training & Attendance (Optional)
  ATTENDANCE: '/attendance',
  TRAINING: '/training',
  NOTIFICATIONS: '/notifications',

  // Flow 5 & 6: AI (Optional)
  AI_WORKOUT: '/ai-workout',
  AI_ASSISTANT: '/ai-assistant',
} as const;
