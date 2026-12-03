import { ArrowRight } from 'lucide-react';
import { formatDateVN } from '@/shared/utils/format';
import { cn } from '@/shared/utils/cn';
import { useAuditLogs } from '@/features/users/hooks/useUsers';
import type { AuditLogTone } from '@/features/users/types';

interface RecentAuditLogsCardProps {
  limit?: number;
  onViewAll?: () => void;
  expanded?: boolean;
}

const DOT_TONE_CLASSES: Record<AuditLogTone, string> = {
  blue: 'bg-blue-500',
  emerald: 'bg-emerald-500',
  violet: 'bg-violet-500',
  amber: 'bg-amber-500',
};

function formatTimeVN(utcIso: string): string {
  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function RecentAuditLogsCard({
  limit,
  onViewAll,
  expanded = false,
}: RecentAuditLogsCardProps) {
  const { data: logs = [], isLoading } = useAuditLogs(limit);

  const latestDateLabel = logs[0] ? formatDateVN(logs[0].createdAt) : formatDateVN(new Date().toISOString());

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

      <p className="mt-3 text-xs font-medium text-slate-400">Hôm nay · {latestDateLabel}</p>

      <div className="mt-3 space-y-4">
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
                  className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', DOT_TONE_CLASSES[log.tone])}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{log.actorName}</p>
                  <p className="mt-0.5 text-xs text-slate-600">{log.action}</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {log.ipAddress} · Đối tượng: {log.target}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-xs font-medium text-slate-400">
                {formatTimeVN(log.createdAt)}
              </span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
