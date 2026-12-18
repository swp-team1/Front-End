import { useMemo, useState } from 'react';
import { Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { Modal } from '@/shared/components/Modal';
import { PackageType } from '@/shared/constants/enums';
import { formatCurrencyVND } from '@/shared/utils/format';
import { isPtPackage } from '@/shared/utils/packageType';
import { serverMessage } from '@/shared/utils/serverMessage';
import {
  formatPackageTypeSummary,
  formatSessionLimit,
  resolvePackageType,
} from '@/features/memberships/constants';
import { useDeletePackage, useManagerPackages } from '@/features/memberships/hooks/useMemberships';
import { PackageFormModal } from '@/features/memberships/components/PackageFormModal';
import type { MembershipPackage } from '@/features/memberships/types';

type ActiveFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';
type PackageTypeFilter = 'ALL' | PackageType;

export function ManagerPackagesPanel() {
  const { data: packages = [], isLoading, isError, error, refetch } = useManagerPackages();
  const deletePackage = useDeletePackage();

  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<ActiveFilter>('ALL');
  const [typeFilter, setTypeFilter] = useState<PackageTypeFilter>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<MembershipPackage | null>(null);
  const [deletingPackage, setDeletingPackage] = useState<MembershipPackage | null>(null);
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
      if (typeFilter !== 'ALL' && resolvePackageType(pkg.packageType) !== typeFilter) return false;
      if (!q) return true;
      return (
        pkg.name.toLowerCase().includes(q) || (pkg.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [packages, keyword, statusFilter, typeFilter]);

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

  const handleConfirmDelete = async () => {
    if (!deletingPackage || deletePackage.isPending) return;
    const target = deletingPackage;
    setFeedback(null);
    try {
      await deletePackage.mutateAsync(target.id);
      setDeletingPackage(null);
      setFeedback({ tone: 'success', message: `Đã xóa gói "${target.name}".` });
    } catch (err) {
      setDeletingPackage(null);
      setFeedback({
        tone: 'error',
        message: serverMessage(err, {}, 'Không thể xóa gói thành viên.'),
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI tổng quan */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs font-medium text-muted">Tổng số gói thành viên</p>
          <p className="mt-1.5 text-2xl font-bold text-content">{stats.total}</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs font-medium text-muted">Đang mở bán</p>
          <p className="mt-1.5 text-2xl font-bold text-brand-ink">{stats.active}</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs font-medium text-muted">Tạm ngưng bán</p>
          <p className="mt-1.5 text-2xl font-bold text-muted">{stats.inactive}</p>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.tone === 'error' ? 'alert' : 'status'}
          className={
            feedback.tone === 'success'
              ? 'rounded-md border border-ok/40 bg-ok-soft px-4 py-3 text-sm text-ok'
              : 'rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger'
          }
        >
          {feedback.message}
        </div>
      )}

      <section className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4 sm:p-5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm theo tên gói hoặc mô tả..."
              className="field w-full pr-3.5 pl-9"
            />
          </div>

          <select
            aria-label="Lọc loại gói tập"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as PackageTypeFilter)}
            className="field field-sm"
          >
            <option value="ALL">Tất cả loại gói</option>
            <option value={PackageType.GROUP_CLASS}>Gói lớp nhóm</option>
            <option value={PackageType.PERSONAL_TRAINING}>Gói PT 1-1</option>
          </select>

          <select
            aria-label="Lọc trạng thái gói"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ActiveFilter)}
            className="field field-sm"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang mở bán</option>
            <option value="INACTIVE">Tạm ngưng bán</option>
          </select>

          <button type="button" onClick={handleOpenCreate} className="btn btn-primary">
            <Plus className="h-4 w-4" />
            Tạo gói mới
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-14 animate-pulse rounded-md bg-line/60" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center">
            <p className="text-sm text-danger">
              {serverMessage(error, {}, 'Không thể tải danh sách gói thành viên.')}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="btn btn-secondary btn-sm mt-3"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Thử lại
            </button>
          </div>
        ) : filteredPackages.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted">
            Không có gói thành viên nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-raised text-xs font-semibold text-muted">
                  <th className="px-5 py-3">Gói thành viên</th>
                  <th className="px-4 py-3">Loại gói</th>
                  <th className="px-4 py-3">Giá gói</th>
                  <th className="px-4 py-3">Thời hạn</th>
                  <th className="px-4 py-3">Số buổi</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-5 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredPackages.map((pkg) => {
                  const pt = isPtPackage(pkg.packageType);
                  return (
                    <tr key={pkg.id} className="transition hover:bg-raised">
                      <td className="max-w-xs px-5 py-3.5">
                        <p className="font-semibold text-content">{pkg.name}</p>
                        {pkg.description && (
                          <p className="mt-0.5 line-clamp-2 text-xs text-muted">
                            {pkg.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={
                            pt
                              ? 'inline-flex items-center rounded-md bg-brand/15 px-2.5 py-0.5 text-xs font-medium text-brand-ink ring-1 ring-brand/40 ring-inset'
                              : 'inline-flex items-center rounded-md bg-info-soft px-2.5 py-0.5 text-xs font-medium text-info ring-1 ring-info/40 ring-inset'
                          }
                        >
                          {formatPackageTypeSummary(pkg.packageType, pkg.sessionDurationMinutes)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-semibold whitespace-nowrap text-content">
                        {formatCurrencyVND(pkg.price)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-content">
                        {pkg.durationDays} ngày
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-content">
                        {formatSessionLimit(pkg.sessionLimit)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={
                            pkg.isActive
                              ? 'inline-flex items-center rounded-md bg-ok-soft px-2.5 py-0.5 text-xs font-medium text-ok ring-1 ring-ok/40 ring-inset'
                              : 'inline-flex items-center rounded-md bg-raised px-2.5 py-0.5 text-xs font-medium text-muted ring-1 ring-line ring-inset'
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
                            className="btn btn-secondary btn-sm"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingPackage(pkg)}
                            disabled={deletePackage.isPending}
                            className="btn btn-danger btn-sm"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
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

      {deletingPackage && (
        <Modal
          title="Xóa gói thành viên"
          description={deletingPackage.name}
          onClose={() => {
            if (!deletePackage.isPending) setDeletingPackage(null);
          }}
          busy={deletePackage.isPending}
          className="max-w-md"
        >
          <div className="space-y-4">
            <p className="text-sm text-content">
              Xóa gói thành viên <strong>{deletingPackage.name}</strong>? Các hội viên đã mua trước
              đó vẫn giữ nguyên gói đang dùng.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={deletePackage.isPending}
                onClick={() => setDeletingPackage(null)}
                className="btn btn-secondary"
              >
                Quay lại
              </button>
              <button
                type="button"
                disabled={deletePackage.isPending}
                onClick={() => void handleConfirmDelete()}
                className="btn btn-danger-solid"
              >
                {deletePackage.isPending ? 'Đang xóa…' : 'Xác nhận xóa'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
