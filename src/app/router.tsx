import { createBrowserRouter, Navigate } from 'react-router-dom';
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
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage';
import { UserManagementPage } from '@/features/users/pages/UserManagementPage';
import { MemberPaymentRoute, PaymentsRoute } from '@/app/PaymentRoutes';
import { ReportsAnalyticsPage } from '@/features/reports/pages/ReportsAnalyticsPage';
import { SupportRequestsPage } from '@/features/support/pages/SupportRequestsPage';
import { DashboardLayout } from '@/app/layouts/DashboardLayout';

const ALL_ROLES = [
  UserRole.MANAGER,
  UserRole.COACH,
  UserRole.MEMBER,
  UserRole.RECEPTIONIST,
] as const;

export const router = createBrowserRouter([
  {
    path: ROUTES.HOME,
    element: <Navigate to={ROUTES.DASHBOARD} replace />,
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
                <ModulePlaceholderPage
                  title="Gói thành viên & Gia hạn"
                  flow="Flow 1 — User & Membership"
                  priority="Must-have"
                  description="Quản lý gói tập, học phí, đăng ký mới, gia hạn và kiểm tra thời hạn sử dụng."
                  beEntities={['MembershipPackage', 'MemberSubscription']}
                  allowedRoles={[UserRole.MANAGER, UserRole.RECEPTIONIST, UserRole.MEMBER]}
                />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.AUDIT_LOGS,
            element: USE_MOCK_API ? (
              <RoleGuard allowedRoles={[UserRole.MANAGER]}>
                <ModulePlaceholderPage
                  title="Lịch sử thao tác hệ thống (Audit Log)"
                  flow="Flow 1 — User & Membership"
                  priority="Must-have"
                  description="Theo dõi các thao tác quản trị quan trọng trên hệ thống."
                  beEntities={['AuditLog']}
                  allowedRoles={[UserRole.MANAGER]}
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
                <ModulePlaceholderPage
                  title="Lớp học, Bộ môn & Phòng tập"
                  flow="Flow 2 — Class & Schedule"
                  priority="Must-have"
                  description="Quản lý bộ môn, phòng tập, lớp học và phân công huấn luyện viên."
                  beEntities={['Discipline', 'Room', 'SportClass']}
                  allowedRoles={ALL_ROLES}
                />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.SCHEDULE,
            element: (
              <RoleGuard allowedRoles={ALL_ROLES}>
                <ModulePlaceholderPage
                  title="Lịch học & Đặt / Hủy lớp"
                  flow="Flow 2 — Class & Schedule"
                  priority="Must-have"
                  description="Xem lịch lớp, lịch dạy, đăng ký hoặc hủy lớp học theo buổi."
                  beEntities={['ClassScheduleRule', 'ClassSession', 'ClassBooking']}
                  allowedRoles={ALL_ROLES}
                />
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
            path: ROUTES.REPORTS,
            element: (
              <RoleGuard allowedRoles={[UserRole.MANAGER]}>
                {USE_MOCK_API ? (
                  <ReportsAnalyticsPage />
                ) : (
                  <ModulePlaceholderPage
                    title="Báo cáo & Thống kê doanh thu"
                    flow="Flow 3 — Payment & Report"
                    priority="Must-have"
                    description="Chế độ API thật chưa tích hợp báo cáo."
                    beEntities={['Payment', 'MemberSubscription', 'ClassBooking']}
                    allowedRoles={[UserRole.MANAGER]}
                  />
                )}
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.SUPPORT,
            element: (
              <RoleGuard allowedRoles={[UserRole.RECEPTIONIST, UserRole.MANAGER, UserRole.MEMBER]}>
                {USE_MOCK_API ? (
                  <SupportRequestsPage />
                ) : (
                  <ModulePlaceholderPage
                    title="Tiếp nhận yêu cầu hỗ trợ"
                    flow="Flow 3 — Payment & Report"
                    priority="Must-have"
                    description="Chế độ API thật chưa tích hợp yêu cầu hỗ trợ."
                    beEntities={['SupportRequest']}
                    allowedRoles={[UserRole.RECEPTIONIST, UserRole.MANAGER, UserRole.MEMBER]}
                  />
                )}
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.ATTENDANCE,
            element: (
              <RoleGuard allowedRoles={[UserRole.RECEPTIONIST, UserRole.COACH, UserRole.MEMBER]}>
                <ModulePlaceholderPage
                  title="Điểm danh & Check-in"
                  flow="Flow 4 — Training & Attendance"
                  priority="Nice-to-have"
                  description="Điểm danh học viên khi đến trung tâm và trong từng buổi tập."
                  beEntities={['AttendanceRecord']}
                  allowedRoles={[UserRole.RECEPTIONIST, UserRole.COACH, UserRole.MEMBER]}
                />
              </RoleGuard>
            ),
          },
          {
            path: ROUTES.TRAINING,
            element: (
              <RoleGuard allowedRoles={[UserRole.COACH, UserRole.MEMBER]}>
                <ModulePlaceholderPage
                  title="Kế hoạch tập luyện & Đánh giá tiến độ"
                  flow="Flow 4 — Training & Attendance"
                  priority="Nice-to-have"
                  description="Tạo kế hoạch tập luyện, ghi nhận kết quả buổi tập và nhận xét tiến độ."
                  beEntities={['TrainingPlan', 'TrainingPlanAssignment', 'TrainingRecord']}
                  allowedRoles={[UserRole.COACH, UserRole.MEMBER]}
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
                  flow="Flow 4 — Training & Attendance"
                  priority="Nice-to-have"
                  description="Nhận thông báo lịch học, thay đổi lịch, hạn gói tập và bài tập về nhà."
                  beEntities={['Notification']}
                  allowedRoles={ALL_ROLES}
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
                  flow="Flow 5 — AI Workout Recommendation"
                  priority="Nice-to-have"
                  description="Gợi ý bài tập phù hợp dựa trên mục tiêu, trình độ và lịch sử tập luyện."
                  beEntities={['AIConversation', 'AIMessage']}
                  allowedRoles={[UserRole.COACH]}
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
                  flow="Flow 6 — AI Assistant"
                  priority="Nice-to-have"
                  description="Hỏi đáp với AI về lịch tập, bài tập và các dịch vụ của trung tâm."
                  beEntities={['AIConversation', 'AIMessage']}
                  allowedRoles={[UserRole.MEMBER]}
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
                  flow="Flow 1 — User & Membership"
                  priority="Must-have"
                  description="Xem và cập nhật thông tin cá nhân, mục tiêu tập luyện và bảo mật tài khoản."
                  beEntities={['User', 'MemberProfile', 'CoachProfile']}
                  allowedRoles={ALL_ROLES}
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
]);

configureForbiddenNavigation(() => {
  if (router.state.location.pathname !== ROUTES.FORBIDDEN) {
    void router.navigate(ROUTES.FORBIDDEN, { replace: true });
  }
});
