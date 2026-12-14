import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Layers,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { ApiClientError } from '@/shared/types/api';
import { formatDateTimeVN } from '@/shared/utils/format';
import { ACTIVE_FILTER_OPTIONS } from '@/features/classes/constants';
import {
  useCreateDiscipline,
  useDeleteDiscipline,
  useDisciplines,
  useSportClasses,
  useUpdateDiscipline,
} from '@/features/classes/hooks/useClasses';
import type { ActiveFilter, Discipline, DisciplinePayload } from '@/features/classes/types';
import { DeleteConfirmModal } from '@/features/classes/components/DeleteConfirmModal';
import { DisciplineFormModal } from '@/features/classes/components/DisciplineFormModal';

interface DisciplinesPanelProps {
  canManage: boolean;
  activeOnlyCatalog?: boolean;
}

interface BannerMessage {
  tone: 'success' | 'error';
  text: string;
}

export function DisciplinesPanel({ canManage, activeOnlyCatalog = false }: DisciplinesPanelProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<ActiveFilter>('ALL');
  const [banner, setBanner] = useState<BannerMessage | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingDiscipline, setEditingDiscipline] = useState<Discipline | null>(null);
  const [deletingDiscipline, setDeletingDiscipline] = useState<Discipline | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const fetchActiveOnly = !canManage && activeOnlyCatalog;
  const {
    data: disciplines = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useDisciplines(fetchActiveOnly);
  const { data: allSportClasses = [] } = useSportClasses({ activeOnly: false });

  const deletingClassCount = useMemo(
    () =>
      deletingDiscipline
        ? allSportClasses.filter((item) => item.disciplineId === deletingDiscipline.id).length
        : 0,
    [allSportClasses, deletingDiscipline],
  );

  const createMutation = useCreateDiscipline();
  const updateMutation = useUpdateDiscipline();
  const deleteMutation = useDeleteDiscipline();

  const filteredDisciplines = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    return disciplines.filter((item) => {
      if (!fetchActiveOnly) {
        if (statusFilter === 'ACTIVE' && !item.isActive) return false;
        if (statusFilter === 'INACTIVE' && item.isActive) return false;
      }
      if (!keyword) return true;
      return (
        item.name.toLowerCase().includes(keyword) ||
        (item.description?.toLowerCase().includes(keyword) ?? false)
      );
    });
  }, [disciplines, fetchActiveOnly, searchTerm, statusFilter]);

  const handleOpenCreate = () => {
    setBanner(null);
    setEditingDiscipline(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (item: Discipline) => {
    setBanner(null);
    setEditingDiscipline(item);
    setFormOpen(true);
  };

  const handleSubmitForm = async (payload: DisciplinePayload) => {
    if (editingDiscipline) {
      const updated = await updateMutation.mutateAsync({ id: editingDiscipline.id, payload });
      setFormOpen(false);
      setEditingDiscipline(null);
      setBanner({
        tone: 'success',
        text: `Đã cập nhật bộ môn "${updated.name}".`,
      });
    } else {
      const created = await createMutation.mutateAsync(payload);
      setFormOpen(false);
      setBanner({
        tone: 'success',
        text: `Đã tạo bộ môn mới "${created.name}".`,
      });
    }
  };

  const handleToggleActive = async (item: Discipline) => {
    setBanner(null);
    setTogglingId(item.id);
    try {
      const nextActive = !item.isActive;
      await updateMutation.mutateAsync({
        id: item.id,
        payload: {
          name: item.name,
          description: item.description,
          isActive: nextActive,
        },
      });
      setBanner({
        tone: 'success',
        text: nextActive
          ? `Đã kích hoạt lại bộ môn "${item.name}".`
          : `Đã tạm ngưng bộ môn "${item.name}".`,
      });
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.message : 'Không thể cập nhật trạng thái bộ môn.';
      setBanner({ tone: 'error', text: message });
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingDiscipline) return;
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(deletingDiscipline.id);
      const removedName = deletingDiscipline.name;
      setDeletingDiscipline(null);
      setBanner({
        tone: 'success',
        text: `Đã xóa mềm bộ môn "${removedName}".`,
      });
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.message : 'Không thể xóa bộ môn. Vui lòng thử lại.';
      setDeleteError(message);
    }
  };

  return (
    <div className="space-y-4">
      {banner && (
        <div
          role={banner.tone === 'error' ? 'alert' : 'status'}
          className={
            banner.tone === 'success'
              ? 'flex items-center justify-between gap-3 rounded-md border border-ok/40 bg-ok-soft px-4 py-3 text-sm text-ok'
              : 'flex items-center justify-between gap-3 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger'
          }
        >
          <div className="flex items-center gap-2.5">
            {banner.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-ink" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-danger" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Đóng thông báo"
            className="rounded-md p-1 opacity-70 transition hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filter & action toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo tên hoặc mô tả bộ môn..."
              aria-label="Tìm kiếm bộ môn"
              className="field w-full pl-9 pr-3"
            />
          </div>

          {!fetchActiveOnly && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ActiveFilter)}
              aria-label="Lọc trạng thái bộ môn"
              className="field"
            >
              {ACTIVE_FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
        </div>

        {canManage && (
          <button type="button" onClick={handleOpenCreate} className="btn btn-primary">
            <Plus className="h-4 w-4" />
            Thêm bộ môn
          </button>
        )}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-3 rounded-lg border border-line bg-surface p-6">
          {[1, 2, 3].map((row) => (
            <div key={row} className="h-14 animate-pulse rounded-md bg-line/60" />
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-danger/40 bg-surface px-6 py-12 text-center">
          <AlertCircle className="h-8 w-8 text-danger" />
          <div>
            <p className="text-sm font-semibold text-content">Không thể tải danh sách bộ môn</p>
            <p className="mt-1 text-xs text-muted">
              {error instanceof Error ? error.message : 'Đã xảy ra lỗi khi kết nối máy chủ.'}
            </p>
          </div>
          <button type="button" onClick={() => void refetch()} className="btn btn-secondary btn-sm">
            <RefreshCw className="h-3.5 w-3.5" />
            Thử lại
          </button>
        </div>
      ) : filteredDisciplines.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-surface px-6 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-raised text-muted">
            <Layers className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-content">Không có bộ môn phù hợp</p>
          <p className="max-w-sm text-xs text-muted">
            {searchTerm || statusFilter !== 'ALL'
              ? 'Hãy thử điều chỉnh từ khóa tìm kiếm hoặc bộ lọc trạng thái.'
              : canManage
                ? 'Chưa có bộ môn nào được tạo. Nhấn "Thêm bộ môn" để bắt đầu.'
                : 'Hiện chưa có bộ môn nào đang mở tại trung tâm.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line text-left text-sm">
              <thead className="bg-raised text-xs font-semibold text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Bộ môn
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Mô tả
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Trạng thái
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Cập nhật
                  </th>
                  {canManage && (
                    <th scope="col" className="px-5 py-3.5 text-right">
                      Thao tác
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredDisciplines.map((item) => (
                  <tr key={item.id} className="transition hover:bg-raised">
                    <td className="px-5 py-4 align-top">
                      <div className="flex items-center gap-3">
                        <div>
                          <p className="font-semibold text-content">{item.name}</p>
                          <p className="text-xs text-muted">Mã #{item.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="max-w-md px-5 py-4 align-top text-muted">
                      <p className="line-clamp-2 text-sm leading-relaxed">
                        {item.description || (
                          <span className="italic text-muted">Chưa có mô tả</span>
                        )}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 align-top">
                      <StatusBadge
                        label={item.isActive ? 'Đang hoạt động' : 'Tạm ngưng'}
                        tone={item.isActive ? 'success' : 'neutral'}
                      />
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 align-top text-xs text-muted">
                      {formatDateTimeVN(item.updatedAt)}
                    </td>
                    {canManage && (
                      <td className="whitespace-nowrap px-5 py-4 align-top text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(item)}
                            disabled={togglingId === item.id}
                            title={item.isActive ? 'Tạm ngưng bộ môn' : 'Kích hoạt bộ môn'}
                            className="btn btn-secondary btn-sm"
                          >
                            <Power className="h-3.5 w-3.5" />
                            {item.isActive ? 'Tạm ngưng' : 'Kích hoạt'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            disabled={togglingId === item.id || deleteMutation.isPending}
                            aria-label={`Chỉnh sửa bộ môn ${item.name}`}
                            className="btn btn-secondary btn-sm"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setDeletingDiscipline(item);
                            }}
                            disabled={togglingId === item.id || deleteMutation.isPending}
                            aria-label={`Xóa bộ môn ${item.name}`}
                            className="btn btn-danger btn-sm"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Xóa
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-line bg-raised px-5 py-3 text-xs text-muted">
            Hiển thị{' '}
            <span className="font-semibold text-content">{filteredDisciplines.length}</span> /{' '}
            <span className="font-semibold text-content">{disciplines.length}</span> bộ môn
          </div>
        </div>
      )}

      {canManage && (
        <>
          <DisciplineFormModal
            open={formOpen}
            editingDiscipline={editingDiscipline}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
            onClose={() => {
              setFormOpen(false);
              setEditingDiscipline(null);
            }}
            onSubmit={handleSubmitForm}
          />
          <DeleteConfirmModal
            open={deletingDiscipline !== null}
            title="Xóa mềm bộ môn"
            itemName={deletingDiscipline?.name ?? ''}
            description={
              deletingClassCount > 0
                ? `Hiện có ${deletingClassCount} lớp học đang thuộc bộ môn này. Bộ môn sẽ bị xóa mềm và ngừng hoạt động; các lớp hiện có cần đổi sang bộ môn đang hoạt động trước khi cập nhật.`
                : 'Bộ môn sẽ được đánh dấu xóa mềm và ngừng hoạt động. Các lớp học mới sẽ không thể chọn bộ môn này nữa.'
            }
            isSubmitting={deleteMutation.isPending}
            errorMessage={deleteError}
            onClose={() => {
              setDeletingDiscipline(null);
              setDeleteError(null);
            }}
            onConfirm={() => void handleConfirmDelete()}
          />
        </>
      )}
    </div>
  );
}
