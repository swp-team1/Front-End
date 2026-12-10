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
  Users,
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
  const activeDisciplines = useMemo(
    () => disciplines.filter((d) => d.isActive),
    [disciplines],
  );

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
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative flex-1 sm:min-w-[220px] sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo tên lớp, bộ môn, mô tả..."
              aria-label="Tìm kiếm lớp học"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-100"
            />
          </div>

          <select
            value={selectedDisciplineId}
            onChange={(e) => setSelectedDisciplineId(e.target.value)}
            aria-label="Lọc lớp theo bộ môn"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-100"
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

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={ROUTES.SCHEDULE}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
          >
            <CalendarDays className="h-4 w-4 text-emerald-600" />
            {canManage ? 'Xếp lịch & phân công HLV' : 'Xem lịch học'}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>

          {canManage && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              Thêm lớp học
            </button>
          )}
        </div>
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
            <p className="text-sm font-semibold text-slate-900">Không thể tải danh sách lớp học</p>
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
      ) : filteredClasses.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Dumbbell className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-slate-900">Không có lớp học phù hợp</p>
          <p className="max-w-sm text-xs text-slate-500">
            {searchTerm || selectedDisciplineId !== 'ALL' || statusFilter !== 'ALL'
              ? 'Hãy thử thay đổi bộ môn, trạng thái hoặc từ khóa tìm kiếm.'
              : canManage
                ? 'Chưa có lớp học nào được tạo. Nhấn "Thêm lớp học" để khởi tạo.'
                : 'Hiện chưa có lớp học nào đang mở tại trung tâm.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Lớp học
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Bộ môn
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Sĩ số tối đa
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
                {filteredClasses.map((item) => (
                  <tr key={item.id} className="transition hover:bg-slate-50/60">
                    <td className="max-w-md px-5 py-4 align-top">
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                          <Dumbbell className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{item.name}</p>
                          <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                            {item.description || 'Chưa có mô tả chi tiết cho lớp học này.'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 align-top">
                      <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                        {item.disciplineName}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 align-top">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        <Users className="h-3.5 w-3.5 text-emerald-600" />
                        {item.maxCapacity} học viên
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 align-top">
                      <StatusBadge
                        label={item.isActive ? 'Đang mở' : 'Tạm ngưng'}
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
                            title={item.isActive ? 'Tạm ngưng lớp học' : 'Mở lại lớp học'}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50"
                          >
                            <Power className="h-3.5 w-3.5" />
                            {item.isActive ? 'Tạm ngưng' : 'Mở lại'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            disabled={togglingId === item.id || deleteMutation.isPending}
                            aria-label={`Chỉnh sửa lớp học ${item.name}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50"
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
            Hiển thị <span className="font-semibold text-slate-700">{filteredClasses.length}</span>{' '}
            / <span className="font-semibold text-slate-700">{sportClasses.length}</span> lớp học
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
