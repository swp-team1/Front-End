import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { ROUTES } from '@/shared/constants/routes';
import { buttonClass } from '@/shared/components/buttonClass';

export function ForbiddenPage() {
  return (
    <div className="grid min-h-[60vh] content-center justify-items-center px-4 text-center">
      <ShieldAlert className="h-10 w-10 text-danger" strokeWidth={1.75} aria-hidden="true" />
      <h1 className="page-title mt-4">403: Không có quyền truy cập</h1>
      <p className="mt-2 max-w-md text-muted">
        Vai trò hiện tại của bạn không được cấp quyền truy cập chức năng này.
      </p>
      <Link to={ROUTES.DASHBOARD} className={buttonClass('primary', 'md', 'mt-6')}>
        Về trang tổng quan
      </Link>
    </div>
  );
}
