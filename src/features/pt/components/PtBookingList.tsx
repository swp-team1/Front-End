import { useEffect, useRef, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { PtBookingStatus, UserRole } from '@/shared/constants/enums';
import { formatDateTimeVN, formatLocalDate, formatLocalTime } from '@/shared/utils/format';
import { serverMessage } from '@/shared/utils/serverMessage';
import { weekdayLabel } from '@/shared/utils/week';
import { Button } from '@/shared/components/Button';
import { Modal } from '@/shared/components/Modal';
import { Notice } from '@/shared/components/Notice';
import { EmptyState } from '@/shared/components/StateBlock';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TextAreaField } from '@/shared/components/TextAreaField';
import { useCancelPt, useUpdatePtStatus } from '@/features/pt/hooks/usePt';
import {
  cancelBlockedReason,
  canCancelPt,
  canMarkPt,
  PT_CREDIT,
  PT_ERRORS,
  PT_STATUS,
  ptEnd,
} from '@/features/pt/ptRules';
import type { PtBooking } from '@/features/pt/types';

type Action = { kind: 'cancel' | 'COMPLETED' | 'NO_SHOW'; booking: PtBooking };

interface PtBookingListProps {
  role: UserRole;
  bookings: PtBooking[];
  emptyTitle: string;
}

/** Lịch hẹn PT chia hai nhóm: sắp tới (chưa kết thúc) và đã qua hoặc đã hủy. */
export function PtBookingList({ role, bookings, emptyTitle }: PtBookingListProps) {
  const [action, setAction] = useState<Action | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const selected = bookings.find((item) => item.id === action?.booking.id);

  const upcoming = bookings
    .filter((b) => b.status === PtBookingStatus.CONFIRMED && ptEnd(b) > now)
    .sort((a, b) => (a.bookingDate + a.startTime).localeCompare(b.bookingDate + b.startTime));
  const past = bookings.filter((b) => !upcoming.includes(b));

  if (bookings.length === 0) {
    return <EmptyState icon={CalendarClock} title={emptyTitle} />;
  }

  return (
    <div className="space-y-5">
      {notice && (
        <Notice tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Notice>
      )}
      <BookingGroup title="Sắp tới" items={upcoming} role={role} now={now} onAction={setAction} />
      <BookingGroup
        title="Đã qua và đã hủy"
        items={past}
        role={role}
        now={now}
        onAction={setAction}
      />
      {action && (
        <ActionModal
          action={action}
          current={selected}
          now={now}
          role={role}
          onClose={() => setAction(null)}
          onDone={(message) => {
            setAction(null);
            setNotice(message);
          }}
        />
      )}
    </div>
  );
}

function BookingGroup({
  title,
  items,
  role,
  now,
  onAction,
}: {
  title: string;
  items: PtBooking[];
  role: UserRole;
  now: number;
  onAction: (action: Action) => void;
}) {
  if (items.length === 0) return null;
  return (
    <section aria-label={title}>
      <h3 className="mb-2 font-semibold text-muted">{title}</h3>
      <ul>
        {items.map((booking) => (
          <BookingRow
            key={booking.id}
            booking={booking}
            role={role}
            now={now}
            onAction={onAction}
          />
        ))}
      </ul>
    </section>
  );
}

function BookingRow({
  booking,
  role,
  now,
  onAction,
}: {
  booking: PtBooking;
  role: UserRole;
  now: number;
  onAction: (action: Action) => void;
}) {
  const status = PT_STATUS[booking.status];
  const blocked = cancelBlockedReason(role, booking, now);
  // Hội viên xem lịch của mình nên chỉ cần tên HLV; HLV cần tên hội viên; nhân viên cần cả hai.
  const who =
    role === UserRole.MEMBER
      ? booking.coachName
      : role === UserRole.COACH
        ? booking.memberName
        : `${booking.memberName} với ${booking.coachName}`;

  return (
    <li className="grid gap-x-4 gap-y-2 border-t border-line py-3 first:border-0 sm:grid-cols-[9rem_1fr_auto] sm:items-center">
      <div className="tabular-nums">
        <p className="font-semibold">
          {formatLocalTime(booking.startTime)}–{formatLocalTime(booking.endTime)}
        </p>
        <p className="text-sm text-muted">
          {weekdayLabel(booking.bookingDate)}, {formatLocalDate(booking.bookingDate)}
        </p>
      </div>
      <div className="min-w-0">
        <p className="font-semibold break-words">{who}</p>
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <StatusBadge label={status.label} tone={status.tone} />
          <span>{PT_CREDIT[booking.creditStatus]}</span>
        </p>
        {booking.notes && <p className="mt-1 text-sm break-words">Ghi chú: {booking.notes}</p>}
        {booking.cancellationReason && (
          <p className="mt-1 text-sm break-words text-muted">
            Lý do hủy: {booking.cancellationReason}
          </p>
        )}
        {booking.cancelledAt && (
          <p className="text-sm text-muted">Hủy lúc {formatDateTimeVN(booking.cancelledAt)}</p>
        )}
        {blocked && <p className="mt-1 text-sm text-muted">{blocked}</p>}
      </div>
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {canMarkPt(role, booking, now) && (
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onAction({ kind: PtBookingStatus.COMPLETED, booking })}
            >
              Đã tập
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onAction({ kind: PtBookingStatus.NO_SHOW, booking })}
            >
              Vắng mặt
            </Button>
          </>
        )}
        {canCancelPt(role, booking, now) && (
          <Button variant="danger" size="sm" onClick={() => onAction({ kind: 'cancel', booking })}>
            Hủy lịch
          </Button>
        )}
      </div>
    </li>
  );
}

const ACTION_TEXT = {
  cancel: {
    title: 'Hủy lịch hẹn PT',
    confirm: 'Hủy lịch hẹn',
    body: 'Hội viên được hoàn lại 1 buổi vào gói PT.',
    done: 'Đã hủy lịch hẹn và hoàn 1 buổi.',
  },
  COMPLETED: {
    title: 'Ghi buổi PT đã tập',
    confirm: 'Ghi đã tập',
    body: 'Buổi đã trừ giữ nguyên. Không sửa được sau khi ghi.',
    done: 'Đã ghi buổi PT là đã tập.',
  },
  NO_SHOW: {
    title: 'Ghi hội viên vắng mặt',
    confirm: 'Ghi vắng mặt',
    body: 'Hội viên mất buổi đã trừ và không được hoàn (PT11). Không sửa được sau khi ghi.',
    done: 'Đã ghi hội viên vắng mặt.',
  },
} as const;

function ActionModal({
  action,
  current,
  now,
  role,
  onClose,
  onDone,
}: {
  action: Action;
  current: PtBooking | undefined;
  now: number;
  role: UserRole;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const cancel = useCancelPt();
  const mark = useUpdatePtStatus();
  const [text, setText] = useState('');
  const mutation = action.kind === 'cancel' ? cancel : mark;
  const copy = ACTION_TEXT[action.kind];
  const { booking } = action;

  const allowed = (at: number) =>
    current &&
    (action.kind === 'cancel' ? canCancelPt(role, current, at) : canMarkPt(role, current, at));
  const [expired, setExpired] = useState(false);
  const blocked = expired || !allowed(now);
  // Khóa đồng bộ vì hai lần nhấn có thể đến trước lần render isPending.
  const submitting = useRef(false);
  const submit = async () => {
    if (submitting.current) return;
    if (!allowed(Date.now())) {
      setExpired(true);
      return;
    }
    submitting.current = true;
    try {
      if (action.kind === 'cancel') {
        await cancel.mutateAsync({ id: booking.id, reason: text, actorRole: role });
      } else {
        await mark.mutateAsync({ id: booking.id, status: action.kind, notes: text });
      }
      onDone(copy.done);
    } catch {
      submitting.current = false;
      // Lỗi hiện trong hộp thoại.
    }
  };

  return (
    <Modal
      title={copy.title}
      description={`${booking.memberName} với ${booking.coachName}, ${formatLocalTime(booking.startTime)} ngày ${formatLocalDate(booking.bookingDate)}.`}
      onClose={onClose}
      busy={mutation.isPending}
    >
      <div className="space-y-4">
        {blocked && !mutation.isPending ? (
          <Notice tone="danger">
            Lịch hẹn đã thay đổi hoặc đã qua thời hạn thao tác. Vui lòng quay lại.
          </Notice>
        ) : (
          <p>{copy.body}</p>
        )}
        <TextAreaField
          id="pt-action-text"
          label={
            action.kind === 'cancel' ? 'Lý do hủy (không bắt buộc)' : 'Ghi chú (không bắt buộc)'
          }
          maxLength={500}
          rows={3}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        {mutation.isError && (
          <Notice tone="danger">{serverMessage(mutation.error, PT_ERRORS)}</Notice>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Quay lại
          </Button>
          <Button
            variant={action.kind === 'COMPLETED' ? 'primary' : 'danger-solid'}
            onClick={() => void submit()}
            disabled={mutation.isPending || blocked}
          >
            {mutation.isPending ? 'Đang lưu…' : copy.confirm}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
