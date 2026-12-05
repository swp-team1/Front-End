import { Layers } from 'lucide-react';
import { USER_ROLE_LABELS, type UserRole } from '@/shared/constants/enums';
import { StatusBadge } from '@/shared/components/StatusBadge';

interface ModulePlaceholderPageProps {
  title: string;
  flow: string;
  priority: 'Must-have' | 'Nice-to-have';
  description: string;
  beEntities: string[];
  allowedRoles: readonly UserRole[];
}

export function ModulePlaceholderPage({
  title,
  flow,
  priority,
  description,
  beEntities,
  allowedRoles,
}: ModulePlaceholderPageProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <StatusBadge label={flow} tone="info" />
            <StatusBadge
              label={priority}
              tone={priority === 'Must-have' ? 'success' : 'warning'}
            />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-600">{description}</p>
        </div>
      </div>

      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 shadow-xs">
        <div className="flex items-start gap-4">
          <div className="rounded-lg bg-emerald-50 p-3 text-emerald-600">
            <Layers className="h-6 w-6" />
          </div>
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              Khung module đã sẵn sàng (Phase 1 Foundation)
            </h2>
            <p className="text-sm text-slate-600">
              Route, phân quyền RBAC và lớp kết nối API cho module này đã được cấu hình. Bắt đầu
              triển khai UI chi tiết và tích hợp endpoint tương ứng ở giai đoạn tiếp theo.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="text-xs font-medium text-slate-500">BE Entities:</span>
              {beEntities.map((entity) => (
                <code
                  key={entity}
                  className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
                >
                  {entity}
                </code>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500">Vai trò được phép:</span>
              {allowedRoles.map((role) => (
                <StatusBadge key={role} label={USER_ROLE_LABELS[role]} tone="neutral" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
