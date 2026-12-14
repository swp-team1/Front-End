import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Dumbbell,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { ROUTES } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { formatDateTimeVN } from '@/shared/utils/format';
import { ACTIVE_FILTER_OPTIONS } from '@/features/classes/constants';
import {
  useCreateSportClass,
  useDeleteSportClass,
  useDisciplines,
  useSportClasses,
  useUpdateSportClass,
} from '@/features/classes/hooks/useClasses';
import type { ActiveFilter, SportClass, SportClassPayload } from '@/features/classes/types';
import { DeleteConfirmModal } from '@/features/classes/components/DeleteConfirmModal';
import { SportClassFormModal } from '@/features/classes/components/SportClassFormModal';

interface SportClassesPanelProps {
  canManage: boolean;
  activeOnlyCatalog?: boolean;
}

interface BannerMessage {
  tone: 'success' | 'error';
  text: string;
}

export function SportClassesPanel({
  canManage,
  activeOnlyCatalog = false,
}: SportClassesPanelProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDisciplineId, setSelectedDisciplineId] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<ActiveFilter>('ALL');
  const [banner, setBanner] = useState<BannerMessage | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<SportClass | null>(null);
  const [deletingClass, setDeletingClass] = useState<SportClass | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const fetchActiveOnly = !canManage && activeOnlyCatalog;
  const parsedDisciplineId =
    selectedDisciplineId === 'ALL' ? undefined : Number(selectedDisciplineId);

  const { data: disciplines = [] } = useDisciplines(fetchActiveOnly);
  const activeDisciplines = useMemo(() => disciplines.filter((d) => d.isActive), [disciplines]);

  const {
    data: sportClasses = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useSportClasses({
    disciplineId: parsedDisciplineId,
    activeOnly: fetchActiveOnly,
  });

  const createMutation = useCreateSportClass();
  const updateMutation = useUpdateSportClass();
  const deleteMutation = useDeleteSportClass();

  const filteredClasses = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    return sportClasses.filter((item) => {
      if (!fetchActiveOnly) {
        if (statusFilter === 'ACTIVE' && !item.isActive) return false;
        if (statusFilter === 'INACTIVE' && item.isActive) return false;
      }
      if (!keyword) return true;
      return (
        item.name.toLowerCase().includes(keyword) ||
        item.disciplineName.toLowerCase().includes(keyword) ||
        (item.description?.toLowerCase().includes(keyword) ?? false)
      );
    });
  }, [sportClasses, fetchActiveOnly, searchTerm, statusFilter]);

  const handleOpenCreate = () => {
    setBanner(null);
    setEditingClass(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (item: SportClass) => {
    setBanner(null);
    setEditingClass(item);
    setFormOpen(true);
  };

  const handleSubmitForm = async (payload: SportClassPayload) => {
    if (editingClass) {
      const updated = await updateMutation.mutateAsync({ id: editingClass.id, payload });
      setFormOpen(false);
      setEditingClass(null);
      setBanner({
        tone: 'success',
        text: `Đã cập nhật lớp học "${updated.name}".`,
      });
    } else {
      const created = await createMutation.mutateAsync(payload);
      setFormOpen(false);
      setBanner({
        tone: 'success',
        text: `Đã tạo lớp học mới "${created.name}".`,
      });
    }
  };

  const handleToggleActive = async (item: SportClass) => {
    setBanner(null);
    setTogglingId(item.id);
    try {
      const nextActive = !item.isActive;
      await updateMutation.mutateAsync({
        id: item.id,
        payload: {
          name: item.name,
          description: item.description,
          disciplineId: item.disciplineId,
          maxCapacity: item.maxCapacity,
          isActive: nextActive,
        },
      });
      setBanner({
        tone: 'success',
        text: nextActive
          ? `Đã mở lại lớp học "${item.name}".`
          : `Đã tạm ngưng lớp học "${item.name}".`,
      });
    } catch (err) {
      const message =
        err instanceof ApiClientError && err.code === 400
          ? `Không thể cập nhật lớp "${item.name}" vì bộ môn "${item.disciplineName}" hiện đang tạm ngưng. Hãy kích hoạt lại bộ môn hoặc nhấn Sửa để đổi bộ môn.`
          : err instanceof ApiClientError
            ? err.message
            : 'Không thể cập nhật trạng thái lớp học.';
      setBanner({ tone: 'error', text: message });
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingClass) return;
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(deletingClass.id);
      const removedName = deletingClass.name;
      setDeletingClass(null);
      setBanner({
        tone: 'success',
        text: `Đã xóa mềm lớp học "${removedName}".`,
      });
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.message : 'Không thể xóa lớp học. Vui lòng thử lại.';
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
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative flex-1 sm:min-w-44 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo tên lớp, bộ môn, mô tả..."
              aria-label="Tìm kiếm lớp học"
              className="field w-full pl-9 pr-3"
            />
          </div>

          <select
            value={selectedDisciplineId}
            onChange={(e) => setSelectedDisciplineId(e.target.value)}
            aria-label="Lọc lớp theo bộ môn"
            className="field"
          >
            <option value="ALL">Tất cả bộ môn</option>
            {disciplines.map((discipline) => (
              <option key={discipline.id} value={discipline.id}>
                {discipline.name}
                {!discipline.isActive ? ' (Tạm ngưng)' : ''}
              </option>
            ))}
          </select>

          {!fetchActiveOnly && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ActiveFilter)}
              aria-label="Lọc trạng thái lớp học"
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

        <div className="flex flex-wrap items-center gap-2">
          <Link to={ROUTES.SCHEDULE} className="btn btn-secondary">
            <CalendarDays className="h-4 w-4 text-brand-ink" />
            {canManage ? 'Xếp lịch & phân công HLV' : 'Xem lịch học'}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>

          {canManage && (
            <button type="button" onClick={handleOpenCreate} className="btn btn-primary">
              <Plus className="h-4 w-4" />
              Thêm lớp học
            </button>
          )}
        </div>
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
            <p className="text-sm font-semibold text-content">Không thể tải danh sách lớp học</p>
            <p className="mt-1 text-xs text-muted">
              {error instanceof Error ? error.message : 'Đã xảy ra lỗi khi kết nối máy chủ.'}
            </p>
          </div>
          <button type="button" onClick={() => void refetch()} className="btn btn-secondary btn-sm">
            <RefreshCw className="h-3.5 w-3.5" />
            Thử lại
          </button>
        </div>
      ) : filteredClasses.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-surface px-6 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-raised text-muted">
            <Dumbbell className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-content">Không có lớp học phù hợp</p>
          <p className="max-w-sm text-xs text-muted">
            {searchTerm || selectedDisciplineId !== 'ALL' || statusFilter !== 'ALL'
              ? 'Hãy thử thay đổi bộ môn, trạng thái hoặc từ khóa tìm kiếm.'
              : canManage
                ? 'Chưa có lớp học nào được tạo. Nhấn "Thêm lớp học" để khởi tạo.'
                : 'Hiện chưa có lớp học nào đang mở tại trung tâm.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line text-left text-sm">
              <thead className="bg-raised text-xs font-semibold text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3.5">
                    Lớp học
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Bộ môn
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Sĩ số tối đa
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Trạng thái
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Cập nhật
                  </th>
                  {canManage && (
                    <th scope="col" className="px-4 py-3.5 text-right">
                      Thao tác
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredClasses.map((item) => (
                  <tr key={item.id} className="transition hover:bg-raised">
                    <td className="max-w-md min-w-56 px-4 py-4 align-top">
                      <div className="flex items-start gap-3">
                        <div>
                          <p className="font-semibold text-content">{item.name}</p>
                          <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted">
                            {item.description || 'Chưa có mô tả chi tiết cho lớp học này.'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 align-top">{item.disciplineName}</td>
                    <td className="whitespace-nowrap px-4 py-4 align-top">
                      {item.maxCapacity} học viên
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 align-top">
                      <StatusBadge
                        label={item.isActive ? 'Đang mở' : 'Tạm ngưng'}
                        tone={item.isActive ? 'success' : 'neutral'}
                      />
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 align-top text-xs text-muted">
                      {formatDateTimeVN(item.updatedAt)}
                    </td>
                    {canManage && (
                      <td className="whitespace-nowrap px-4 py-4 align-top text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(item)}
                            disabled={togglingId === item.id}
                            title={item.isActive ? 'Tạm ngưng lớp học' : 'Mở lại lớp học'}
                            className="btn btn-secondary btn-sm"
                          >
                            <Power className="h-3.5 w-3.5" />
                            {item.isActive ? 'Tạm ngưng' : 'Mở lại'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            disabled={togglingId === item.id || deleteMutation.isPending}
                            aria-label={`Chỉnh sửa lớp học ${item.name}`}
                            className="btn btn-secondary btn-sm"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setDeletingClass(item);
                            }}
                            disabled={togglingId === item.id || deleteMutation.isPending}
                            aria-label={`Xóa lớp học ${item.name}`}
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
            Hiển thị <span className="font-semibold text-content">{filteredClasses.length}</span> /{' '}
            <span className="font-semibold text-content">{sportClasses.length}</span> lớp học
          </div>
        </div>
      )}

      {canManage && (
        <>
          <SportClassFormModal
            open={formOpen}
            editingClass={editingClass}
            activeDisciplines={activeDisciplines}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
            onClose={() => {
              setFormOpen(false);
              setEditingClass(null);
            }}
            onSubmit={handleSubmitForm}
          />
          <DeleteConfirmModal
            open={deletingClass !== null}
            title="Xóa mềm lớp học"
            itemName={deletingClass?.name ?? ''}
            description="Lớp học sẽ được đánh dấu xóa mềm và ngừng hoạt động. Các buổi học mới sẽ không thể gán vào lớp học này."
            isSubmitting={deleteMutation.isPending}
            errorMessage={deleteError}
            onClose={() => {
              setDeletingClass(null);
              setDeleteError(null);
            }}
            onConfirm={() => void handleConfirmDelete()}
          />
        </>
      )}
    </div>
  );
}
