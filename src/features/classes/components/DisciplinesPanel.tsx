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

export function DisciplinesPanel({
  canManage,
  activeOnlyCatalog = false,
}: DisciplinesPanelProps) {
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
              ? 'flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800'
              : 'flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700'
          }
        >
          <div className="flex items-center gap-2.5">
            {banner.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Đóng thông báo"
            className="rounded-lg p-1 opacity-70 transition hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filter & action toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo tên hoặc mô tả bộ môn..."
              aria-label="Tìm kiếm bộ môn"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-100"
            />
          </div>

          {!fetchActiveOnly && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ActiveFilter)}
              aria-label="Lọc trạng thái bộ môn"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-100"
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
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Thêm bộ môn
          </button>
        )}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {[1, 2, 3].map((row) => (
            <div key={row} className="h-14 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-200 bg-white px-6 py-12 text-center shadow-sm">
          <AlertCircle className="h-8 w-8 text-rose-500" />
          <div>
            <p className="text-sm font-semibold text-slate-900">Không thể tải danh sách bộ môn</p>
            <p className="mt-1 text-xs text-slate-500">
              {error instanceof Error ? error.message : 'Đã xảy ra lỗi khi kết nối máy chủ.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Thử lại
          </button>
        </div>
      ) : filteredDisciplines.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Layers className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-slate-900">Không có bộ môn phù hợp</p>
          <p className="max-w-sm text-xs text-slate-500">
            {searchTerm || statusFilter !== 'ALL'
              ? 'Hãy thử điều chỉnh từ khóa tìm kiếm hoặc bộ lọc trạng thái.'
              : canManage
                ? 'Chưa có bộ môn nào được tạo. Nhấn "Thêm bộ môn" để bắt đầu.'
                : 'Hiện chưa có bộ môn nào đang mở tại trung tâm.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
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
              <tbody className="divide-y divide-slate-100">
                {filteredDisciplines.map((item) => (
                  <tr key={item.id} className="transition hover:bg-slate-50/60">
                    <td className="px-5 py-4 align-top">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                          <Layers className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{item.name}</p>
                          <p className="text-xs text-slate-400">Mã #{item.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="max-w-md px-5 py-4 align-top text-slate-600">
                      <p className="line-clamp-2 text-sm leading-relaxed">
                        {item.description || (
                          <span className="italic text-slate-400">Chưa có mô tả</span>
                        )}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 align-top">
                      <StatusBadge
                        label={item.isActive ? 'Đang hoạt động' : 'Tạm ngưng'}
                        tone={item.isActive ? 'success' : 'neutral'}
                      />
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 align-top text-xs text-slate-500">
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
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50"
                          >
                            <Power className="h-3.5 w-3.5" />
                            {item.isActive ? 'Tạm ngưng' : 'Kích hoạt'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            disabled={togglingId === item.id || deleteMutation.isPending}
                            aria-label={`Chỉnh sửa bộ môn ${item.name}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50"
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
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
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
          <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-xs text-slate-500">
            Hiển thị <span className="font-semibold text-slate-700">{filteredDisciplines.length}</span> /{' '}
            <span className="font-semibold text-slate-700">{disciplines.length}</span> bộ môn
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
            description="Bộ môn sẽ được đánh dấu xóa mềm và ngừng hoạt động. Các lớp học mới sẽ không thể chọn bộ môn này nữa."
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
