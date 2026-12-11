import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Ban,
  Calendar,
  Clock,
  Edit3,
  MapPin,
  Repeat,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { ClassSessionStatus } from '@/shared/constants/enums';
import { cn } from '@/shared/utils/cn';
import { formatDateTimeVN, formatLocalDate, formatLocalTime } from '@/shared/utils/format';
import { getSessionEditability, SESSION_STATUS_CONFIG } from '@/features/schedule/constants';
import type { ClassSession } from '@/features/schedule/types';

interface SessionDetailPanelProps {
  session: ClassSession | null;
  isRefreshing?: boolean;
  canManage?: boolean;
  isMemberView?: boolean;
  isCancelling?: boolean;
  isDeleting?: boolean;
  onBook?: (session: ClassSession) => void;
  onEdit?: (session: ClassSession) => void;
  onCancel?: (session: ClassSession) => void;
  onDelete?: (session: ClassSession) => void;
}

export function SessionDetailPanel({
  session,
  isRefreshing = false,
  canManage = false,
  isMemberView = false,
  isCancelling = false,
  isDeleting = false,
  onBook,
  onEdit,
  onCancel,
  onDelete,
}: SessionDetailPanelProps) {
  const [confirmAction, setConfirmAction] = useState<'cancel' | 'delete' | null>(null);

  useEffect(() => {
    setConfirmAction(null);
  }, [session?.id, session?.status]);

  if (!session) {
    return (
      <aside
        aria-label="Chi tiết buổi học"
        className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center"
      >
        <Calendar className="h-8 w-8 text-slate-300" />
        <p className="mt-3 text-sm font-semibold text-slate-700">Chưa chọn buổi học</p>
        <p className="mt-1 text-xs text-slate-500">
          Nhấn vào một buổi học trên lịch tuần để xem chi tiết phòng tập, huấn luyện viên và sĩ số.
        </p>
      </aside>
    );
  }

  const statusMeta = SESSION_STATUS_CONFIG[session.status];
  const editability = getSessionEditability(session);
  const occupancyPct = Math.min(
    Math.round((session.currentBookings / Math.max(session.capacity, 1)) * 100),
    100,
  );

  return (
    <aside
      aria-label="Chi tiết buổi học"
      className="self-start rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
            {session.disciplineName} • Buổi #{session.id}
          </span>
          <h2 className="mt-0.5 text-base font-bold text-slate-900">{session.sportClassName}</h2>
          {isRefreshing && (
            <p className="mt-0.5 text-[11px] text-slate-400">Đang đồng bộ dữ liệu mới nhất...</p>
          )}
        </div>
        <span
          className={cn(
            'shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
            statusMeta.badgeClass,
          )}
        >
          {statusMeta.label}
        </span>
      </div>

      <dl className="mt-4 space-y-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <dt className="inline-flex items-center gap-1.5 text-slate-500">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            Ngày học
          </dt>
          <dd className="font-semibold text-slate-900 tabular-nums">
            {formatLocalDate(session.sessionDate)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="inline-flex items-center gap-1.5 text-slate-500">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            Khung giờ
          </dt>
          <dd className="font-semibold text-slate-900 tabular-nums">
            {formatLocalTime(session.startTime)} – {formatLocalTime(session.endTime)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="inline-flex items-center gap-1.5 text-slate-500">
            <MapPin className="h-3.5 w-3.5 text-slate-400" />
            Phòng tập
          </dt>
          <dd className="font-semibold text-slate-900">{session.roomName}</dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="inline-flex items-center gap-1.5 text-slate-500">
            <User className="h-3.5 w-3.5 text-slate-400" />
            HLV chính
          </dt>
          <dd className="font-semibold text-slate-900">{session.coachName}</dd>
        </div>

        {session.substituteCoachName && (
          <div className="flex items-center justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 text-amber-700">
              <User className="h-3.5 w-3.5 text-amber-500" />
              HLV dạy thay
            </dt>
            <dd className="font-semibold text-amber-800">{session.substituteCoachName}</dd>
          </div>
        )}

        {session.scheduleRuleId !== null && (
          <div className="flex items-center justify-between gap-2">
            <dt className="inline-flex items-center gap-1.5 text-slate-500">
              <Repeat className="h-3.5 w-3.5 text-slate-400" />
              Sinh từ quy tắc
            </dt>
            <dd className="font-semibold text-slate-700">Quy tắc #{session.scheduleRuleId}</dd>
          </div>
        )}
      </dl>

      {/* Occupancy progress */}
      <div className="mt-4 rounded-xl border border-slate-100 p-3.5">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
            <Users className="h-3.5 w-3.5 text-slate-400" />
            Sĩ số đăng ký
          </span>
          <span className="font-bold text-slate-900 tabular-nums">
            {session.currentBookings}/{session.capacity} ({occupancyPct}%)
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className={cn(
              'h-full rounded-full transition-all',
              session.status === ClassSessionStatus.CANCELLED
                ? 'bg-rose-400'
                : session.status === ClassSessionStatus.COMPLETED
                  ? 'bg-slate-400'
                  : session.availableSpots <= 0
                    ? 'bg-rose-500'
                    : 'bg-emerald-600',
            )}
            style={{ width: `${occupancyPct}%` }}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">
          {session.status === ClassSessionStatus.CANCELLED
            ? 'Buổi học đã bị hủy và không tiếp nhận đặt chỗ.'
            : session.status === ClassSessionStatus.COMPLETED
              ? 'Buổi học đã hoàn thành.'
              : editability.isPast
                ? 'Buổi học đã qua thời gian diễn ra.'
                : session.availableSpots <= 0
                  ? 'Buổi học đã đủ sức chứa.'
                  : `Còn trống ${session.availableSpots} chỗ.`}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
        <span>Tạo: {formatDateTimeVN(session.createdAt)}</span>
        <span>Cập nhật: {formatDateTimeVN(session.updatedAt)}</span>
      </div>

      {isMemberView && onBook && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          {editability.canBook ? (
            <button
              type="button"
              onClick={() => onBook(session)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
            >
              <span>
                {session.availableSpots > 0 ? 'Đặt lịch buổi học này' : 'Xem / Quản lý đặt chỗ'}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-xs font-semibold text-slate-400"
            >
              {session.status === ClassSessionStatus.CANCELLED
                ? 'Buổi học đã bị hủy'
                : session.status === ClassSessionStatus.COMPLETED
                  ? 'Buổi học đã hoàn thành'
                  : 'Buổi học đã qua thời gian diễn ra'}
            </button>
          )}
        </div>
      )}

      {canManage && (onEdit || onCancel || onDelete) && (
        <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
          {confirmAction ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs">
              <p className="font-semibold text-amber-900">
                {confirmAction === 'cancel'
                  ? `Xác nhận hủy buổi học #${session.id}?`
                  : `Xác nhận xóa vĩnh viễn buổi học #${session.id}?`}
              </p>
              <p className="mt-1 text-[11px] text-amber-800">
                {confirmAction === 'cancel'
                  ? 'Trạng thái buổi học sẽ chuyển sang Đã hủy (CANCELLED) theo API cập nhật buổi học.'
                  : 'Hành động này sẽ xóa buổi học khỏi lịch trung tâm và không thể hoàn tác.'}
              </p>
              <div className="mt-2.5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Quay lại
                </button>
                <button
                  type="button"
                  disabled={confirmAction === 'cancel' ? isCancelling : isDeleting}
                  onClick={() => {
                    if (confirmAction === 'cancel') {
                      onCancel?.(session);
                    } else {
                      onDelete?.(session);
                    }
                    setConfirmAction(null);
                  }}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition disabled:opacity-60',
                    confirmAction === 'cancel'
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-rose-600 hover:bg-rose-700',
                  )}
                >
                  {confirmAction === 'cancel'
                    ? isCancelling
                      ? 'Đang hủy...'
                      : 'Xác nhận hủy buổi'
                    : isDeleting
                      ? 'Đang xóa...'
                      : 'Xác nhận xóa'}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {onEdit && (
                  <button
                    type="button"
                    disabled={!editability.canEdit}
                    title={editability.reason ?? 'Chỉnh sửa buổi học'}
                    onClick={() => onEdit(session)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Chỉnh sửa buổi học
                  </button>
                )}
                {onCancel && editability.canCancel && (
                  <button
                    type="button"
                    disabled={isCancelling}
                    onClick={() => setConfirmAction('cancel')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    Hủy buổi
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    disabled={isDeleting || session.currentBookings > 0}
                    title={
                      session.currentBookings > 0
                        ? 'Không thể xóa buổi đã có học viên đăng ký. Hãy dùng Hủy buổi.'
                        : 'Xóa buổi học'
                    }
                    onClick={() => setConfirmAction('delete')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {isDeleting ? 'Đang xóa...' : 'Xóa'}
                  </button>
                )}
              </div>
              {editability.reason && (
                <p className="text-[11px] text-slate-500">{editability.reason}</p>
              )}
              {onDelete && session.currentBookings > 0 && editability.canCancel && (
                <p className="text-[11px] text-slate-500">
                  Buổi học đã có {session.currentBookings} lượt đặt nên không thể xóa — hãy dùng{' '}
                  <span className="font-semibold text-amber-700">Hủy buổi</span>.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </aside>
  );
}
