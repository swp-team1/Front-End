import { useEffect, useState } from 'react';
import { ArrowRight, Ban, Pencil, Trash2, X } from 'lucide-react';
import { Button } from '@/shared/components/Button';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { ClassSessionStatus, UserRole } from '@/shared/constants/enums';
import { cn } from '@/shared/utils/cn';
import { formatDateTimeVN, formatLocalDate, formatLocalTime } from '@/shared/utils/format';
import {
  DAY_OF_WEEK_LABELS,
  getDayOfWeekFromDateKey,
  getSessionEditability,
} from '@/features/schedule/constants';
import { getSessionView } from '@/features/schedule/sessionView';
import { SessionRosterSection } from '@/features/schedule/components/SessionRosterSection';
import type { ClassSession } from '@/features/schedule/types';

interface SessionDetailPanelProps {
  session: ClassSession | null;
  viewerId?: number;
  viewerRole?: UserRole;
  isRefreshing?: boolean;
  canManage?: boolean;
  isMemberView?: boolean;
  isBooked?: boolean;
  /** Dưới 1240px bảng chi tiết là tấm trượt ở đáy màn hình, chỉ hiện khi người dùng chọn buổi. */
  isSheetOpen?: boolean;
  onCloseSheet?: () => void;
  onViewBookings?: () => void;
  isCancelling?: boolean;
  isDeleting?: boolean;
  onBook?: (session: ClassSession) => void;
  onEdit?: (session: ClassSession) => void;
  onCancel?: (session: ClassSession) => void;
  onDelete?: (session: ClassSession) => void;
}

export function SessionDetailPanel({
  session,
  viewerId,
  viewerRole,
  isRefreshing = false,
  canManage = false,
  isMemberView = false,
  isBooked = false,
  isSheetOpen = false,
  onCloseSheet,
  onViewBookings,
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

  // Esc đóng tấm trượt, trừ khi đang mở hộp thoại khác ở trên.
  useEffect(() => {
    if (!isSheetOpen || !onCloseSheet) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) onCloseSheet();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isSheetOpen, onCloseSheet]);

  if (!session) return null;

  const isTeaching =
    viewerRole === UserRole.COACH &&
    viewerId !== undefined &&
    (session.coachId === viewerId || session.substituteCoachId === viewerId);
  const view = getSessionView(session, isBooked, isTeaching);
  const editability = getSessionEditability(session);
  const details = [
    { label: 'Huấn luyện viên', value: session.coachName },
    ...(session.substituteCoachName
      ? [{ label: 'Dạy thay', value: session.substituteCoachName }]
      : []),
    { label: 'Phòng', value: session.roomName },
    { label: 'Chỗ đã đặt', value: `${session.currentBookings}/${session.capacity}` },
  ];

  return (
    <aside
      aria-label="Chi tiết buổi học"
      aria-live="polite"
      className={cn(
        'rounded-lg border border-line bg-surface p-5 min-[1240px]:sticky min-[1240px]:top-24',
        'max-[1239px]:fixed max-[1239px]:inset-x-0 max-[1239px]:lg:left-60 max-[1239px]:bottom-0 max-[1239px]:z-30 max-[1239px]:max-h-[75dvh] max-[1239px]:overflow-auto max-[1239px]:rounded-b-none max-[1239px]:border-x-0 max-[1239px]:border-t-2 max-[1239px]:border-b-0 max-[1239px]:border-t-content max-[1239px]:shadow-[0_-16px_48px_rgb(0_0_0/0.3)]',
        !isSheetOpen && 'max-[1239px]:hidden',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[22px] leading-tight font-bold">{session.sportClassName}</h2>
        <button
          type="button"
          onClick={onCloseSheet}
          aria-label="Đóng chi tiết"
          className="icon-btn -mt-2 -mr-2 shrink-0 min-[1240px]:hidden"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <p className="mt-1 flex flex-wrap items-center gap-2 text-muted">
        {session.disciplineName}
        <StatusBadge label={view.label} tone={view.badge} />
        {isRefreshing && <span className="sr-only">Đang cập nhật</span>}
      </p>

      <p className="my-4 border-y border-line py-3">
        <b className="block text-[22px] leading-tight tabular-nums">
          {formatLocalTime(session.startTime)} đến {formatLocalTime(session.endTime)}
        </b>
        {DAY_OF_WEEK_LABELS[getDayOfWeekFromDateKey(session.sessionDate)]},{' '}
        {formatLocalDate(session.sessionDate)}
      </p>

      <dl>
        {details.map((item) => (
          <div key={item.label} className="flex justify-between gap-4 py-1.5">
            <dt className="text-muted">{item.label}</dt>
            <dd className="text-right font-semibold tabular-nums">{item.value}</dd>
          </div>
        ))}
      </dl>

      {onBook && (
        <div className="mt-4">
          {isBooked ? (
            <Button variant="secondary" className="w-full" onClick={onViewBookings}>
              Xem trong Buổi đã đặt
            </Button>
          ) : editability.canBook && session.availableSpots > 0 ? (
            <>
              <Button className="w-full" onClick={() => onBook(session)}>
                {isMemberView ? 'Đặt lịch buổi học này' : 'Đặt hộ học viên'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              {isMemberView && (
                <p className="mt-3 text-sm text-muted">
                  Gói tính theo buổi sẽ trừ 1 buổi. Hủy trước giờ học ít nhất 12 giờ thì được hoàn
                  buổi.
                </p>
              )}
            </>
          ) : editability.canBook ? (
            <p className="text-sm text-muted">
              Buổi này đã hết chỗ. Thử một buổi khác cùng bộ môn.
            </p>
          ) : (
            <Button variant="secondary" className="w-full" disabled>
              {session.status === ClassSessionStatus.CANCELLED
                ? 'Buổi học đã bị hủy'
                : session.status === ClassSessionStatus.COMPLETED
                  ? 'Buổi học đã hoàn thành'
                  : 'Buổi học đã bắt đầu hoặc đã qua'}
            </Button>
          )}
        </div>
      )}

      {canManage && (onEdit || onCancel || onDelete) && (
        <div className="mt-4 space-y-2.5 border-t border-line pt-4">
          {confirmAction ? (
            <div className="rounded-md bg-warn-soft p-3 text-sm">
              <p className="font-semibold text-warn">
                {confirmAction === 'cancel'
                  ? `Xác nhận hủy buổi học #${session.id}?`
                  : `Xác nhận xóa vĩnh viễn buổi học #${session.id}?`}
              </p>
              <p className="mt-1 text-warn">
                {confirmAction === 'cancel'
                  ? `Buổi học chuyển sang Đã hủy và không mở lại được. ${session.currentBookings} người đang giữ chỗ.`
                  : 'Hành động này sẽ xóa buổi học khỏi lịch trung tâm và không thể hoàn tác.'}
              </p>
              <div className="mt-2.5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="btn btn-secondary btn-sm"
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
                  className="btn btn-danger-solid btn-sm"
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
                    className="btn btn-secondary btn-sm flex-1 whitespace-nowrap"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    Chỉnh sửa buổi học
                  </button>
                )}
                {onCancel && editability.canCancel && (
                  <button
                    type="button"
                    disabled={isCancelling}
                    onClick={() => setConfirmAction('cancel')}
                    className="btn btn-danger btn-sm flex-1"
                  >
                    <Ban className="h-4 w-4" aria-hidden="true" />
                    Hủy buổi
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    disabled={
                      isDeleting ||
                      session.currentBookings > 0 ||
                      editability.isPast ||
                      session.status === ClassSessionStatus.COMPLETED
                    }
                    title={
                      session.currentBookings > 0
                        ? 'Không thể xóa buổi đã có học viên đăng ký. Hãy dùng Hủy buổi.'
                        : editability.isPast || session.status === ClassSessionStatus.COMPLETED
                          ? 'Không thể xóa buổi học đã bắt đầu, đã qua hoặc đã hoàn thành.'
                          : 'Xóa buổi học'
                    }
                    onClick={() => setConfirmAction('delete')}
                    className="btn btn-danger btn-sm flex-1"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    {isDeleting ? 'Đang xóa...' : 'Xóa'}
                  </button>
                )}
              </div>
              {editability.reason && <p className="text-xs text-muted">{editability.reason}</p>}
              {onDelete && session.currentBookings > 0 && editability.canCancel && (
                <p className="text-xs text-muted">
                  Buổi học đã có {session.currentBookings} lượt đặt nên không thể xóa — hãy dùng{' '}
                  <span className="font-semibold text-warn">Hủy buổi</span>.
                </p>
              )}
            </>
          )}
        </div>
      )}

      {viewerId !== undefined && viewerRole !== undefined && (
        <SessionRosterSection session={session} viewerId={viewerId} viewerRole={viewerRole} />
      )}

      {canManage && (
        <details className="mt-4 text-sm text-muted">
          <summary className="min-h-8 cursor-pointer">Thông tin hệ thống</summary>
          <p>
            Buổi #{session.id}
            {session.scheduleRuleId !== null && `, sinh từ quy tắc lặp #${session.scheduleRuleId}`}.
          </p>
          <p>Tạo {formatDateTimeVN(session.createdAt)}.</p>
          <p>Cập nhật {formatDateTimeVN(session.updatedAt)}.</p>
        </details>
      )}
    </aside>
  );
}
