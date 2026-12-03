import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { useAuthStore } from '@/features/auth/store/authStore';

// Sau F5, chờ xác minh phiên với BE (GET /users/me) rồi mới quyết định chuyển trang.
function RestoringSession() {
  return (
    <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
      Đang khôi phục phiên đăng nhập...
    </div>
  );
}

export function ProtectedRoute() {
  const user = useAuthStore((s) => s.user);
  const restoring = useAuthStore((s) => s.restoring);
  const location = useLocation();

  if (restoring) return <RestoringSession />;
  if (!user) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />;
  }
  return <Outlet />;
}

export function GuestOnlyRoute() {
  const user = useAuthStore((s) => s.user);
  const restoring = useAuthStore((s) => s.restoring);
  if (restoring) return <RestoringSession />;
  if (user) {
    return <Navigate to={ROUTES.DASHBOARD} replace />;
  }
  return <Outlet />;
}

interface RoleGuardProps {
  allowedRoles: readonly UserRole[];
  children: ReactNode;
}

export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const user = useAuthStore((s) => s.user);
  if (!user) {
    return <Navigate to={ROUTES.LOGIN} replace />;
  }
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={ROUTES.FORBIDDEN} replace />;
  }
  return <>{children}</>;
}
