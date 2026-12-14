import { useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { formatDateTimeVN } from '@/shared/utils/format';
import { useAuditLogs } from '@/features/users/hooks/useUsers';
import type { AuditLogItem } from '@/features/users/types';

interface RecentAuditLogsCardProps {
  limit: number;
  onViewAll?: () => void;
  expanded?: boolean;
}

const ACTION_LABELS: Record<string, string> = {
  USER_CREATED: 'Tạo tài khoản người dùng',
  ROLE_CHANGE: 'Thay đổi vai trò người dùng',
  STATUS_CHANGE: 'Thay đổi trạng thái tài khoản',
  USER_SOFT_DELETED: 'Xóa tài khoản người dùng',
};

const ACTION_FILTER_OPTIONS = [
  { value: '', label: 'Hành động: Tất cả' },
  { value: 'USER_CREATED', label: 'Tạo tài khoản (USER_CREATED)' },
  { value: 'ROLE_CHANGE', label: 'Đổi vai trò (ROLE_CHANGE)' },
  { value: 'STATUS_CHANGE', label: 'Đổi trạng thái (STATUS_CHANGE)' },
  { value: 'USER_SOFT_DELETED', label: 'Xóa tài khoản (USER_SOFT_DELETED)' },
];

const ENTITY_FILTER_OPTIONS = [
  { value: '', label: 'Đối tượng: Tất cả' },
  { value: 'User', label: 'Người dùng (User)' },
];

function formatAuditDetail(log: AuditLogItem): string | null {
  const parts: string[] = [];
  if (log.oldData && Object.keys(log.oldData).length > 0) {
    parts.push(`Trước: ${JSON.stringify(log.oldData)}`);
  }
  if (log.newData && Object.keys(log.newData).length > 0) {
    parts.push(`Sau: ${JSON.stringify(log.newData)}`);
  }
  return parts.length > 0 ? parts.join(' → ') : null;
}

// FR-15: Manager xem nhật ký thao tác hệ thống (GET /api/v1/audit-logs)
export function RecentAuditLogsCard({
  limit,
  onViewAll,
  expanded = false,
}: RecentAuditLogsCardProps) {
  const [actionFilter, setActionFilter] = useState('');
  const [entityTypeFilter, setEntityTypeFilter] = useState('');
  const [page, setPage] = useState(0);

  const {
    data: auditPage,
    isLoading,
    isError,
    error,
    refetch,
  } = useAuditLogs({
    action: expanded ? actionFilter || undefined : undefined,
    entityType: expanded ? entityTypeFilter || undefined : undefined,
    page: expanded ? page : 0,
    size: limit,
  });

  const logs = auditPage?.items ?? [];
  const totalElements = auditPage?.totalElements ?? 0;
  const totalPages = Math.max(1, auditPage?.totalPages ?? 1);
  const rangeStart = totalElements === 0 ? 0 : page * limit + 1;
  const rangeEnd = Math.min((page + 1) * limit, totalElements);

  return (
    <section className="flex flex-col rounded-lg border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-content">
          {expanded ? 'Nhật ký hoạt động hệ thống' : 'Nhật ký hoạt động gần đây'}
        </h2>
        {!expanded && onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 text-xs font-medium text-brand-ink transition hover:text-content"
          >
            Xem tất cả
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
        {expanded && (
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2.5">
            <select
              aria-label="Lọc theo hành động"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(0);
              }}
              className="field min-w-0 max-w-full"
            >
              {ACTION_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Lọc theo đối tượng"
              value={entityTypeFilter}
              onChange={(e) => {
                setEntityTypeFilter(e.target.value);
                setPage(0);
              }}
              className="field min-w-0 max-w-full"
            >
              {ENTITY_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="mt-4 space-y-4">
        {isLoading ? (
          <p className="py-6 text-center text-xs text-muted">Đang tải nhật ký hoạt động...</p>
        ) : isError ? (
          <div className="flex flex-col items-center gap-2 rounded-md border border-danger/30 bg-danger-soft px-4 py-5 text-center">
            <p className="text-xs text-danger">
              {error instanceof Error ? error.message : 'Không thể tải nhật ký hoạt động.'}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="btn btn-secondary inline-flex items-center gap-1.5 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Thử lại
            </button>
          </div>
        ) : logs.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted">Chưa có hoạt động nào.</p>
        ) : (
          logs.map((log) => {
            const actorLabel = log.actorName ?? log.actorEmail ?? 'Hệ thống';
            const actionLabel = ACTION_LABELS[log.action] ?? log.action;
            const detailSummary = expanded ? formatAuditDetail(log) : null;

            return (
              <div key={log.id} className="flex flex-col items-start justify-between gap-1 sm:flex-row sm:gap-3">
                <div className="flex min-w-0 max-w-full items-start gap-3 [overflow-wrap:anywhere]">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-content">
                      {actorLabel}
                      {log.actorEmail && log.actorName && expanded && (
                        <span className="ml-2 text-xs font-normal text-muted">
                          ({log.actorEmail})
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">{actionLabel}</p>
                    <p className="mt-1 text-xs text-muted">
                      Đối tượng: {log.entityType}
                      {log.entityId !== null && ` #${log.entityId}`}
                    </p>
                    {detailSummary && (
                      <p className="mt-1 break-all font-mono text-[11px] text-muted">
                        {detailSummary}
                      </p>
                    )}
                  </div>
                </div>
                <span className="shrink-0 pl-5 text-xs font-medium text-muted sm:pl-0">
                  {formatDateTimeVN(log.createdAt)}
                </span>
              </div>
            );
          })
        )}
      </div>

      {expanded && !isLoading && !isError && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-xs text-muted">
          <span>
            Hiển thị {rangeStart}–{rangeEnd} trên {totalElements.toLocaleString('vi-VN')} bản ghi
          </span>
          <div className="flex items-center gap-2">
            <span>
              Trang {page + 1} / {totalPages}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Trang nhật ký trước"
                disabled={page <= 0}
                onClick={() => setPage((prev) => Math.max(0, prev - 1))}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-line bg-surface text-muted transition hover:bg-raised disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Trang nhật ký sau"
                disabled={auditPage?.last ?? true}
                onClick={() => setPage((prev) => prev + 1)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-line bg-surface text-muted transition hover:bg-raised disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
