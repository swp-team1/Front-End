import { ArrowRight } from 'lucide-react';
import { formatDateTimeVN } from '@/shared/utils/format';
import { useAuditLogs } from '@/features/users/hooks/useUsers';

interface RecentAuditLogsCardProps {
  limit: number;
  onViewAll?: () => void;
  expanded?: boolean;
}

// FR-15: Manager xem nhật ký thao tác (bảng audit_logs). BE chưa có API nên đang chạy mock.
export function RecentAuditLogsCard({
  limit,
  onViewAll,
  expanded = false,
}: RecentAuditLogsCardProps) {
  const { data: logs = [], isLoading } = useAuditLogs(limit);

  return (
    <section className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">
          {expanded ? 'Nhật ký hoạt động hệ thống' : 'Nhật ký hoạt động gần đây'}
        </h2>
        {!expanded && onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 transition hover:text-emerald-700"
          >
            Xem tất cả
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="mt-4 space-y-4">
        {isLoading ? (
          <p className="py-6 text-center text-xs text-slate-400">Đang tải nhật ký hoạt động...</p>
        ) : logs.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">Chưa có hoạt động nào.</p>
        ) : (
          logs.map((log) => (
            <div key={log.id} className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{log.actorName}</p>
                  <p className="mt-0.5 text-xs text-slate-600">{log.action}</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Đối tượng: {log.entityType}
                    {log.entityId !== null && ` #${log.entityId}`}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-xs font-medium text-slate-400">
                {formatDateTimeVN(log.createdAt)}
              </span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
