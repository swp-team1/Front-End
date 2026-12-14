import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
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
import { ApiClientError } from '@/shared/types/api';
import { formatDateTimeVN } from '@/shared/utils/format';
import { ACTIVE_FILTER_OPTIONS } from '@/features/classes/constants';
import {
  useCreateRoom,
  useDeleteRoom,
  useRooms,
  useUpdateRoom,
} from '@/features/classes/hooks/useClasses';
import type { ActiveFilter, Room, RoomPayload } from '@/features/classes/types';
import { DeleteConfirmModal } from '@/features/classes/components/DeleteConfirmModal';
import { RoomFormModal } from '@/features/classes/components/RoomFormModal';

interface RoomsPanelProps {
  canManage: boolean;
  activeOnlyCatalog?: boolean;
}

interface BannerMessage {
  tone: 'success' | 'error';
  text: string;
}

export function RoomsPanel({ canManage, activeOnlyCatalog = false }: RoomsPanelProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<ActiveFilter>('ALL');
  const [banner, setBanner] = useState<BannerMessage | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [deletingRoom, setDeletingRoom] = useState<Room | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const fetchActiveOnly = !canManage && activeOnlyCatalog;
  const { data: rooms = [], isLoading, isError, error, refetch } = useRooms(fetchActiveOnly);

  const createMutation = useCreateRoom();
  const updateMutation = useUpdateRoom();
  const deleteMutation = useDeleteRoom();

  const filteredRooms = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    return rooms.filter((item) => {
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
  }, [rooms, fetchActiveOnly, searchTerm, statusFilter]);

  const totalActiveCapacity = useMemo(
    () => rooms.filter((r) => r.isActive).reduce((sum, r) => sum + r.capacity, 0),
    [rooms],
  );

  const handleOpenCreate = () => {
    setBanner(null);
    setEditingRoom(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (item: Room) => {
    setBanner(null);
    setEditingRoom(item);
    setFormOpen(true);
  };

  const handleSubmitForm = async (payload: RoomPayload) => {
    if (editingRoom) {
      const updated = await updateMutation.mutateAsync({ id: editingRoom.id, payload });
      setFormOpen(false);
      setEditingRoom(null);
      setBanner({
        tone: 'success',
        text: `Đã cập nhật phòng tập "${updated.name}".`,
      });
    } else {
      const created = await createMutation.mutateAsync(payload);
      setFormOpen(false);
      setBanner({
        tone: 'success',
        text: `Đã tạo phòng tập mới "${created.name}".`,
      });
    }
  };

  const handleToggleActive = async (item: Room) => {
    setBanner(null);
    setTogglingId(item.id);
    try {
      const nextActive = !item.isActive;
      await updateMutation.mutateAsync({
        id: item.id,
        payload: {
          name: item.name,
          description: item.description,
          capacity: item.capacity,
          isActive: nextActive,
        },
      });
      setBanner({
        tone: 'success',
        text: nextActive
          ? `Đã mở lại phòng tập "${item.name}".`
          : `Đã tạm ngưng sử dụng phòng tập "${item.name}".`,
      });
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.message : 'Không thể cập nhật trạng thái phòng tập.';
      setBanner({ tone: 'error', text: message });
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingRoom) return;
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(deletingRoom.id);
      const removedName = deletingRoom.name;
      setDeletingRoom(null);
      setBanner({
        tone: 'success',
        text: `Đã xóa mềm phòng tập "${removedName}".`,
      });
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.message : 'Không thể xóa phòng tập. Vui lòng thử lại.';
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
              placeholder="Tìm theo tên phòng hoặc mô tả..."
              aria-label="Tìm kiếm phòng tập"
              className="field w-full pl-9 pr-3"
            />
          </div>

          {!fetchActiveOnly && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ActiveFilter)}
              aria-label="Lọc trạng thái phòng tập"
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
            Thêm phòng tập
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
            <p className="text-sm font-semibold text-content">Không thể tải danh sách phòng tập</p>
            <p className="mt-1 text-xs text-muted">
              {error instanceof Error ? error.message : 'Đã xảy ra lỗi khi kết nối máy chủ.'}
            </p>
          </div>
          <button type="button" onClick={() => void refetch()} className="btn btn-secondary btn-sm">
            <RefreshCw className="h-3.5 w-3.5" />
            Thử lại
          </button>
        </div>
      ) : filteredRooms.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-surface px-6 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-raised text-muted">
            <Building2 className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-content">Không có phòng tập phù hợp</p>
          <p className="max-w-sm text-xs text-muted">
            {searchTerm || statusFilter !== 'ALL'
              ? 'Hãy thử điều chỉnh từ khóa tìm kiếm hoặc bộ lọc trạng thái.'
              : canManage
                ? 'Chưa có phòng tập nào được khai báo. Nhấn "Thêm phòng tập" để bắt đầu.'
                : 'Hiện chưa có phòng tập nào sẵn sàng sử dụng.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line text-left text-sm">
              <thead className="bg-raised text-xs font-semibold text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Phòng tập / Sân
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Mô tả
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Sức chứa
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
                {filteredRooms.map((item) => (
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
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-raised px-2.5 py-1 text-xs font-semibold text-content">
                        <Users className="h-3.5 w-3.5 text-brand-ink" />
                        {item.capacity} người
                      </span>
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
                            title={item.isActive ? 'Tạm ngưng phòng tập' : 'Mở lại phòng tập'}
                            className="btn btn-secondary btn-sm"
                          >
                            <Power className="h-3.5 w-3.5" />
                            {item.isActive ? 'Tạm ngưng' : 'Mở lại'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            disabled={togglingId === item.id || deleteMutation.isPending}
                            aria-label={`Chỉnh sửa phòng tập ${item.name}`}
                            className="btn btn-secondary btn-sm"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setDeletingRoom(item);
                            }}
                            disabled={togglingId === item.id || deleteMutation.isPending}
                            aria-label={`Xóa phòng tập ${item.name}`}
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
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-raised px-5 py-3 text-xs text-muted">
            <span>
              Hiển thị <span className="font-semibold text-content">{filteredRooms.length}</span> /{' '}
              <span className="font-semibold text-content">{rooms.length}</span> phòng tập
            </span>
            <span>
              Tổng sức chứa đang mở:{' '}
              <span className="font-semibold text-brand-ink">{totalActiveCapacity} người</span>
            </span>
          </div>
        </div>
      )}

      {canManage && (
        <>
          <RoomFormModal
            open={formOpen}
            editingRoom={editingRoom}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
            onClose={() => {
              setFormOpen(false);
              setEditingRoom(null);
            }}
            onSubmit={handleSubmitForm}
          />
          <DeleteConfirmModal
            open={deletingRoom !== null}
            title="Xóa mềm phòng tập"
            itemName={deletingRoom?.name ?? ''}
            description="Phòng tập sẽ được đánh dấu xóa mềm và ngừng hoạt động. Phòng này sẽ không còn khả dụng để xếp lịch các buổi học mới."
            isSubmitting={deleteMutation.isPending}
            errorMessage={deleteError}
            onClose={() => {
              setDeletingRoom(null);
              setDeleteError(null);
            }}
            onConfirm={() => void handleConfirmDelete()}
          />
        </>
      )}
    </div>
  );
}
