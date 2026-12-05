import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { ROUTES } from '@/shared/constants/routes';

export function ForbiddenPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <div className="rounded-2xl bg-rose-50 p-4 text-rose-600">
        <ShieldAlert className="h-10 w-10" />
      </div>
      <h1 className="mt-4 text-2xl font-bold text-slate-900">403 — Không có quyền truy cập</h1>
      <p className="mt-2 max-w-md text-sm text-slate-600">
        Vai trò hiện tại của bạn không được cấp quyền truy cập chức năng này.
      </p>
      <Link
        to={ROUTES.DASHBOARD}
        className="mt-6 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
      >
        Về trang tổng quan
      </Link>
    </div>
  );
}
