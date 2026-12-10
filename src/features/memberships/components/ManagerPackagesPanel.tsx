import { useMemo, useState } from 'react';
import { Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { ApiClientError } from '@/shared/types/api';
import { formatCurrencyVND } from '@/shared/utils/format';
import { formatSessionLimit } from '@/features/memberships/constants';
import { useDeletePackage, useManagerPackages } from '@/features/memberships/hooks/useMemberships';
import { PackageFormModal } from '@/features/memberships/components/PackageFormModal';
import type { MembershipPackage } from '@/features/memberships/types';

type ActiveFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

export function ManagerPackagesPanel() {
  const { data: packages = [], isLoading, isError, error, refetch } = useManagerPackages();
  const deletePackage = useDeletePackage();

  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<ActiveFilter>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<MembershipPackage | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null,
  );

  const stats = useMemo(() => {
    const activeCount = packages.filter((pkg) => pkg.isActive).length;
    return {
      total: packages.length,
      active: activeCount,
      inactive: packages.length - activeCount,
    };
  }, [packages]);

  const filteredPackages = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return packages.filter((pkg) => {
      if (statusFilter === 'ACTIVE' && !pkg.isActive) return false;
      if (statusFilter === 'INACTIVE' && pkg.isActive) return false;
      if (!q) return true;
      return (
        pkg.name.toLowerCase().includes(q) ||
        (pkg.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [packages, keyword, statusFilter]);

  const handleOpenCreate = () => {
    setFeedback(null);
    setEditingPackage(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (pkg: MembershipPackage) => {
    setFeedback(null);
    setEditingPackage(pkg);
    setModalOpen(true);
  };

  const handleDelete = async (pkg: MembershipPackage) => {
    const confirmed = window.confirm(
      `Xóa gói thành viên "${pkg.name}"? Các hội viên đã mua trước đó vẫn giữ nguyên gói đang dùng.`,
    );
    if (!confirmed) return;

    setFeedback(null);
    try {
      await deletePackage.mutateAsync(pkg.id);
      setFeedback({ tone: 'success', message: `Đã xóa gói "${pkg.name}".` });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof ApiClientError ? err.message : 'Không thể xóa gói thành viên.',
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI tổng quan */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Tổng số gói thành viên</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">{stats.total}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Đang mở bán</p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-600">{stats.active}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Tạm ngưng bán</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-600">{stats.inactive}</p>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.tone === 'error' ? 'alert' : 'status'}
          className={
            feedback.tone === 'success'
              ? 'rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800'
              : 'rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700'
          }
        >
          {feedback.message}
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4 sm:p-5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm theo tên gói hoặc mô tả..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3.5 pl-9 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
            />
          </div>

          <select
            aria-label="Lọc trạng thái gói"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ActiveFilter)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang mở bán</option>
            <option value="INACTIVE">Tạm ngưng bán</option>
          </select>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Tạo gói mới
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-14 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center">
            <p className="text-sm text-rose-600">
              {error instanceof ApiClientError
                ? error.message
                : 'Không thể tải danh sách gói thành viên.'}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Thử lại
            </button>
          </div>
        ) : filteredPackages.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Không có gói thành viên nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500 uppercase">
                  <th className="px-5 py-3">Gói thành viên</th>
                  <th className="px-4 py-3">Giá gói</th>
                  <th className="px-4 py-3">Thời hạn</th>
                  <th className="px-4 py-3">Số buổi</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-5 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPackages.map((pkg) => (
                  <tr key={pkg.id} className="transition hover:bg-slate-50/60">
                    <td className="max-w-xs px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{pkg.name}</p>
                      {pkg.description && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                          {pkg.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-semibold whitespace-nowrap text-slate-900">
                      {formatCurrencyVND(pkg.price)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                      {pkg.durationDays} ngày
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                      {formatSessionLimit(pkg.sessionLimit)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={
                          pkg.isActive
                            ? 'inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 ring-inset'
                            : 'inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200 ring-inset'
                        }
                      >
                        {pkg.isActive ? 'Đang mở bán' : 'Tạm ngưng'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(pkg)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(pkg)}
                          disabled={deletePackage.isPending}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 transition hover:border-rose-200 hover:bg-rose-50 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <PackageFormModal
        open={modalOpen}
        editingPackage={editingPackage}
        onClose={() => setModalOpen(false)}
        onSaved={(saved, mode) => {
          setFeedback({
            tone: 'success',
            message:
              mode === 'create'
                ? `Đã tạo gói thành viên "${saved.name}".`
                : `Đã cập nhật gói thành viên "${saved.name}".`,
          });
        }}
      />
    </div>
  );
}
