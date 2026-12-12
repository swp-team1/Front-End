import { PageHeader } from '@/shared/components/PageHeader';
import { RecentAuditLogsCard } from '@/features/users/components/RecentAuditLogsCard';

export function AuditLogsPage() {
  return (
    <div className="mx-auto max-w-[1360px] space-y-6">
      <PageHeader
        title="Nhật ký hệ thống"
        description="Theo dõi các thao tác quản trị quan trọng trên hệ thống."
      />
      <RecentAuditLogsCard limit={10} expanded />
    </div>
  );
}
