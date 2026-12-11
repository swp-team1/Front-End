import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { configureForbiddenNavigation, USE_MOCK_API } from '@/shared/api/httpClient';
import { ModulePlaceholderPage } from '@/shared/components/ModulePlaceholderPage';
import { GuestOnlyRoute, ProtectedRoute, RoleGuard } from '@/features/auth/components/RouteGuards';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { ForbiddenPage } from '@/features/auth/pages/ForbiddenPage';
import { HomePage } from '@/features/home/pages/HomePage';
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage';
import { UserManagementPage } from '@/features/users/pages/UserManagementPage';
import { ClassesRoute } from '@/app/ClassRoutes';
import { MembershipsRoute } from '@/app/MembershipRoutes';
import { BookingRoute } from '@/app/BookingRoute';
import { MemberPaymentRoute, PaymentsRoute } from '@/app/PaymentRoutes';
import { ReportsAnalyticsPage } from '@/features/reports/pages/ReportsAnalyticsPage';
import { SchedulePage } from '@/features/schedule/pages/SchedulePage';
import { SupportRequestsPage } from '@/features/support/pages/SupportRequestsPage';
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
            element: USE_MOCK_API ? (
              <RoleGuard allowedRoles={[UserRole.MANAGER]}>
                <ModulePlaceholderPage
                  title="Nhật ký hệ thống"
                  description="Theo dõi các thao tác quản trị quan trọng trên hệ thống."
                />
              </RoleGuard>
            ) : (
              <Navigate to={ROUTES.FORBIDDEN} replace />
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
              <RoleGuard allowedRoles={[UserRole.RECEPTIONIST, UserRole.COACH, UserRole.MEMBER]}>
                <ModulePlaceholderPage
                  title="Điểm danh"
                  description="Điểm danh học viên khi đến trung tâm và trong từng buổi tập."
                />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.TRAINING,
            element: (
              <RoleGuard allowedRoles={[UserRole.COACH, UserRole.MEMBER]}>
                <ModulePlaceholderPage
                  title="Kế hoạch tập luyện"
                  description="Tạo kế hoạch tập luyện, ghi nhận kết quả buổi tập và nhận xét tiến độ."
                />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.NOTIFICATIONS,
            element: (
              <RoleGuard allowedRoles={ALL_ROLES}>
                <ModulePlaceholderPage
                  title="Thông báo"
                  description="Nhận thông báo lịch học, thay đổi lịch, hạn gói tập và bài tập về nhà."
                />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.AI_WORKOUT,
            element: (
              <RoleGuard allowedRoles={[UserRole.COACH]}>
                <ModulePlaceholderPage
                  title="AI Gợi ý bài tập cho Huấn luyện viên"
                  description="Gợi ý bài tập phù hợp dựa trên mục tiêu, trình độ và lịch sử tập luyện."
                />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.AI_ASSISTANT,
            element: (
              <RoleGuard allowedRoles={[UserRole.MEMBER]}>
                <ModulePlaceholderPage
                  title="AI Trợ lý cho Học viên"
                  description="Hỏi đáp với AI về lịch tập, bài tập và các dịch vụ của trung tâm."
                />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.PROFILE,
            element: (
              <RoleGuard allowedRoles={ALL_ROLES}>
                <ModulePlaceholderPage
                  title="Hồ sơ cá nhân"
                  description="Xem và cập nhật thông tin cá nhân, mục tiêu tập luyện và bảo mật tài khoản."
                />
              </RoleGuard>
            ),
          },
        ],
      },
      // Trang checkout / kết quả PayOS: không dùng sidebar, chỉ Member (người tự trả tiền online)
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
