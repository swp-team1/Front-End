import { useState } from 'react';
import { UserRole } from '@/shared/constants/enums';
import { PageHeader } from '@/shared/components/PageHeader';
import { Tabs, type TabItem } from '@/shared/components/Tabs';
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

const MANAGER_TABS: readonly TabItem<ManagerTab>[] = [
  { id: 'packages', label: 'Danh mục gói tập' },
  { id: 'counter', label: 'Đăng ký / Gia hạn hộ học viên' },
];

export function MembershipsPage({ viewer }: MembershipsPageProps) {
  const [managerTab, setManagerTab] = useState<ManagerTab>('packages');

  if (viewer.role === UserRole.MEMBER) {
    return (
      <div className="mx-auto max-w-[1360px] space-y-6">
        <PageHeader title="Gói tập" description="Gói bạn đang dùng và các gói đang mở bán." />
        <MemberMembershipsPanel memberId={viewer.id} />
      </div>
    );
  }

  if (viewer.role === UserRole.RECEPTIONIST) {
    return (
      <div className="mx-auto max-w-[1360px] space-y-6">
        <PageHeader
          title="Đăng ký & Gia hạn gói tại quầy"
          description="Tra cứu học viên, xem tình trạng gói hiện tại và hỗ trợ tạo hoặc gia hạn gói thành viên."
        />
        <StaffCounterSubscriptionsPanel />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1360px] space-y-6">
      <PageHeader
        title="Quản lý gói thành viên"
        description="Thiết lập danh mục gói tập, điều chỉnh mức giá mở bán và hỗ trợ đăng ký/gia hạn gói cho học viên tại quầy."
      />

      <Tabs
        ariaLabel="Danh mục gói thành viên"
        items={MANAGER_TABS}
        value={managerTab}
        onChange={setManagerTab}
      />

      {managerTab === 'packages' ? <ManagerPackagesPanel /> : <StaffCounterSubscriptionsPanel />}
    </div>
  );
}
