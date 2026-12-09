import { useState } from 'react';
import { Package, Users } from 'lucide-react';
import { UserRole } from '@/shared/constants/enums';
import { cn } from '@/shared/utils/cn';
import { ManagerPackagesPanel } from '@/features/memberships/components/ManagerPackagesPanel';
import { MemberMembershipsPanel } from '@/features/memberships/components/MemberMembershipsPanel';
import { StaffCounterSubscriptionsPanel } from '@/features/memberships/components/StaffCounterSubscriptionsPanel';

interface MembershipsViewer {
  id: number;
  role: UserRole;
}

interface MembershipsPageProps {
  viewer: MembershipsViewer;
}

type ManagerTab = 'packages' | 'counter';

export function MembershipsPage({ viewer }: MembershipsPageProps) {
  const [managerTab, setManagerTab] = useState<ManagerTab>('packages');

  if (viewer.role === UserRole.MEMBER) {
    return (
      <div className="mx-auto max-w-[1360px] space-y-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Gói thành viên & Gia hạn
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Xem danh sách gói tập đang mở bán, theo dõi thời hạn sử dụng và thanh toán gia hạn trực
            tuyến.
          </p>
        </div>
        <MemberMembershipsPanel memberId={viewer.id} />
      </div>
    );
  }

  if (viewer.role === UserRole.RECEPTIONIST) {
    return (
      <div className="mx-auto max-w-[1360px] space-y-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Đăng ký & Gia hạn gói tại quầy
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Tra cứu học viên, xem tình trạng gói hiện tại và hỗ trợ tạo hoặc gia hạn gói thành viên.
          </p>
        </div>
        <StaffCounterSubscriptionsPanel />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1360px] space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Quản lý gói thành viên
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Thiết lập danh mục gói tập, điều chỉnh mức giá mở bán và hỗ trợ đăng ký/gia hạn gói cho
          học viên tại quầy.
        </p>
      </div>

      <div className="border-b border-slate-200">
        <nav
          className="-mb-px flex items-center gap-6 overflow-x-auto"
          aria-label="Danh mục gói thành viên"
        >
          <button
            type="button"
            onClick={() => setManagerTab('packages')}
            className={cn(
              'inline-flex shrink-0 items-center gap-2 border-b-2 pb-3 text-sm font-medium transition',
              managerTab === 'packages'
                ? 'border-emerald-600 text-emerald-600'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800',
            )}
          >
            <Package className="h-4 w-4" />
            Danh mục gói tập
          </button>
          <button
            type="button"
            onClick={() => setManagerTab('counter')}
            className={cn(
              'inline-flex shrink-0 items-center gap-2 border-b-2 pb-3 text-sm font-medium transition',
              managerTab === 'counter'
                ? 'border-emerald-600 text-emerald-600'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800',
            )}
          >
            <Users className="h-4 w-4" />
            Đăng ký / Gia hạn hộ học viên
          </button>
        </nav>
      </div>

      {managerTab === 'packages' ? <ManagerPackagesPanel /> : <StaffCounterSubscriptionsPanel />}
    </div>
  );
}
