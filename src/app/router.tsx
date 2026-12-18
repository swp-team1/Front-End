import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { configureForbiddenNavigation } from '@/shared/api/httpClient';
import { GuestOnlyRoute, ProtectedRoute, RoleGuard } from '@/features/auth/components/RouteGuards';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { VerifyOtpPage } from '@/features/auth/pages/VerifyOtpPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { ForbiddenPage } from '@/features/auth/pages/ForbiddenPage';
import { HomePage } from '@/features/home/pages/HomePage';
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage';
import { UserManagementPage } from '@/features/users/pages/UserManagementPage';
import { AuditLogsPage } from '@/features/users/pages/AuditLogsPage';
import { ClassesRoute } from '@/app/ClassRoutes';
import { MembershipsRoute } from '@/app/MembershipRoutes';
import { BookingRoute } from '@/app/BookingRoute';
import { MemberPaymentRoute, PaymentsRoute } from '@/app/PaymentRoutes';
import { ReportsAnalyticsPage } from '@/features/reports/pages/ReportsAnalyticsPage';
import { SchedulePage } from '@/features/schedule/pages/SchedulePage';
import { SupportRequestsPage } from '@/features/support/pages/SupportRequestsPage';
import { AttendancePage } from '@/features/attendance/pages/AttendancePage';
import { PtPage } from '@/features/pt/pages/PtPage';
import { NotificationsPage } from '@/features/notifications/pages/NotificationsPage';
import { ProfilePage } from '@/features/profile/pages/ProfilePage';
import { TrainingPage } from '@/features/training/pages/TrainingPage';
import { AiAssistantPage } from '@/features/ai/pages/AiAssistantPage';
import { AiWorkoutPage } from '@/features/ai/pages/AiWorkoutPage';
import { AppLayers } from '@/app/AppLayers';
import { DashboardLayout } from '@/app/layouts/DashboardLayout';

const ALL_ROLES = [
  UserRole.MANAGER,
  UserRole.COACH,
  UserRole.MEMBER,
  UserRole.RECEPTIONIST,
] as const;

export const appRoutes: RouteObject[] = [
  {
    path: ROUTES.HOME,
    element: <HomePage />,
  },
  { path: ROUTES.VERIFY_OTP, element: <VerifyOtpPage /> },
  {
    element: <GuestOnlyRoute />,
    children: [
      { path: ROUTES.LOGIN, element: <LoginPage /> },
      { path: ROUTES.REGISTER, element: <RegisterPage /> },
      { path: ROUTES.FORGOT_PASSWORD, element: <ForgotPasswordPage /> },
      { path: ROUTES.RESET_PASSWORD, element: <ResetPasswordPage /> },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <DashboardLayout />,
        children: [
          { path: ROUTES.DASHBOARD, element: <DashboardPage /> },
          { path: ROUTES.FORBIDDEN, element: <ForbiddenPage /> },
          {
            path: ROUTES.USERS,
            element: (
              <RoleGuard allowedRoles={[UserRole.MANAGER, UserRole.RECEPTIONIST]}>
                <UserManagementPage />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.MEMBERSHIPS,
            element: (
              <RoleGuard allowedRoles={[UserRole.MANAGER, UserRole.RECEPTIONIST, UserRole.MEMBER]}>
                <MembershipsRoute />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.AUDIT_LOGS,
            element: (
              <RoleGuard allowedRoles={[UserRole.MANAGER]}>
                <AuditLogsPage />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.CLASSES,
            element: (
              <RoleGuard allowedRoles={ALL_ROLES}>
                <ClassesRoute />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.SCHEDULE,
            element: (
              <RoleGuard allowedRoles={ALL_ROLES}>
                <SchedulePage />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.PAYMENTS,
            element: (
              <RoleGuard allowedRoles={[UserRole.MANAGER, UserRole.RECEPTIONIST, UserRole.MEMBER]}>
                <PaymentsRoute />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.BOOKINGS,
            element: (
              <RoleGuard allowedRoles={[UserRole.MEMBER, UserRole.RECEPTIONIST]}>
                <BookingRoute />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.REPORTS,
            element: (
              <RoleGuard allowedRoles={[UserRole.MANAGER]}>
                <ReportsAnalyticsPage />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.SUPPORT,
            element: (
              <RoleGuard allowedRoles={[UserRole.RECEPTIONIST, UserRole.MANAGER, UserRole.MEMBER]}>
                <SupportRequestsPage />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.ATTENDANCE,
            element: (
              <RoleGuard allowedRoles={ALL_ROLES}>
                <AttendancePage />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.PT,
            element: (
              <RoleGuard allowedRoles={ALL_ROLES}>
                <PtPage />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.TRAINING,
            element: (
              <RoleGuard allowedRoles={[UserRole.COACH, UserRole.MEMBER]}>
                <TrainingPage />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.NOTIFICATIONS,
            element: (
              <RoleGuard allowedRoles={ALL_ROLES}>
                <NotificationsPage />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.AI_WORKOUT,
            element: (
              <RoleGuard allowedRoles={[UserRole.COACH]}>
                <AiWorkoutPage />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.AI_ASSISTANT,
            element: (
              <RoleGuard allowedRoles={[UserRole.MEMBER]}>
                <AiAssistantPage />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.PROFILE,
            element: (
              <RoleGuard allowedRoles={ALL_ROLES}>
                <ProfilePage />
              </RoleGuard>
            ),
          },
        ],
      },
      // Trang checkout VietQR (SePay) / kết quả: không dùng sidebar, chỉ Member (người tự trả tiền online)
      {
        path: ROUTES.PAYMENT_SUBSCRIPTION_CHECKOUT,
        element: (
          <RoleGuard allowedRoles={[UserRole.MEMBER]}>
            <MemberPaymentRoute page="subscription-checkout" />
          </RoleGuard>
        ),
      },
      {
        path: ROUTES.PAYMENT_CHECKOUT,
        element: (
          <RoleGuard allowedRoles={[UserRole.MEMBER]}>
            <MemberPaymentRoute page="checkout" />
          </RoleGuard>
        ),
      },
      {
        path: ROUTES.PAYMENT_RETURN,
        element: (
          <RoleGuard allowedRoles={[UserRole.MEMBER]}>
            <MemberPaymentRoute page="return" />
          </RoleGuard>
        ),
      },
      {
        path: ROUTES.PAYMENT_CANCEL,
        element: (
          <RoleGuard allowedRoles={[UserRole.MEMBER]}>
            <MemberPaymentRoute page="cancel" />
          </RoleGuard>
        ),
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to={ROUTES.DASHBOARD} replace />,
  },
];

export const router = createBrowserRouter([
  { path: '*', element: <AppLayers routes={appRoutes} /> },
]);

configureForbiddenNavigation(() => {
  if (router.state.location.pathname !== ROUTES.FORBIDDEN) {
    void router.navigate(ROUTES.FORBIDDEN, { replace: true });
  }
});
