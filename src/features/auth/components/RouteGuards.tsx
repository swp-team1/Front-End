import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { useAuthStore } from '@/features/auth/store/authStore';

function SessionVerification({ failed }: { failed: boolean }) {
  const retry = useAuthStore((state) => state.restoreSession);
  const logout = useAuthStore((state) => state.logout);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center text-sm text-slate-600">
      {failed ? (
        <>
          <p role="alert">Chưa xác minh được phiên đăng nhập. Vui lòng thử lại.</p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => void retry()}
              className="rounded-lg bg-emerald-600 px-3 py-2 text-white"
            >
              Thử lại
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="rounded-lg border border-slate-300 px-3 py-2"
            >
              Đăng xuất
            </button>
          </div>
        </>
      ) : (
        <p role="status">Đang khôi phục phiên đăng nhập...</p>
      )}
    </div>
  );
}

export function ProtectedRoute() {
  const user = useAuthStore((s) => s.user);
  const restoreStatus = useAuthStore((s) => s.restoreStatus);
  const location = useLocation();

  if (restoreStatus !== 'idle') return <SessionVerification failed={restoreStatus === 'failed'} />;
  if (!user) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />;
  }
  return <Outlet />;
}

export function GuestOnlyRoute() {
  const user = useAuthStore((s) => s.user);
  const restoreStatus = useAuthStore((s) => s.restoreStatus);
  if (restoreStatus !== 'idle') return <SessionVerification failed={restoreStatus === 'failed'} />;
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
