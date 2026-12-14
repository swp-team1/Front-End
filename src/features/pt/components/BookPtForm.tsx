import { useRef, useState } from 'react';
import { CalendarX } from 'lucide-react';
import { UserRole } from '@/shared/constants/enums';
import { formatDateTimeVN, formatLocalDate, formatLocalTime } from '@/shared/utils/format';
import { serverMessage } from '@/shared/utils/serverMessage';
import { weekdayLabel } from '@/shared/utils/week';
import { cn } from '@/shared/utils/cn';
import { Button } from '@/shared/components/Button';
import { Modal } from '@/shared/components/Modal';
import { Notice } from '@/shared/components/Notice';
import { EmptyState, ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import { TextAreaField } from '@/shared/components/TextAreaField';
import { useBookPt, usePtCoaches, usePtSlots } from '@/features/pt/hooks/usePt';
import {
  firstBookableDate,
  onTeamGrid,
  PT_CANCEL_CUTOFF_MS,
  PT_DEFAULT_DURATION,
  PT_ERRORS,
} from '@/features/pt/ptRules';
import { vietnamTime } from '@/shared/utils/week';
import type { PtSlot, PtSubscription } from '@/features/pt/types';

interface BookPtFormProps {
  role: UserRole;
  memberId: number;
  memberName: string;
  /** Đã lọc bằng usablePtSubscriptions: gói PT đã thanh toán, còn buổi. */
  subscriptions: PtSubscription[];
  todayKey: string;
  onBooked: (message: string | null) => void;
}

/**
 * UC đặt lịch PT: chọn gói → HLV → ngày → giờ trống → xác nhận.
 * BE kiểm tra lại toàn bộ (PT03–PT07) và xác nhận ngay khi đặt thành công.
 */
export function BookPtForm({
  role,
  memberId,
  memberName,
  subscriptions,
  todayKey,
  onBooked,
}: BookPtFormProps) {
  const [subscriptionId, setSubscriptionId] = useState<number | null>(subscriptions[0]?.id ?? null);
  const [coachId, setCoachId] = useState<number | null>(null);
  const subscription = subscriptions.find((item) => item.id === subscriptionId) ?? null;
  const minDate = subscription ? firstBookableDate(subscription, todayKey) : todayKey;
  const [date, setDate] = useState(minDate);
  const [slot, setSlot] = useState<PtSlot | null>(null);

  const coaches = usePtCoaches();
  const validDate =
    Boolean(subscription) && date >= minDate && date <= (subscription?.endDate ?? '');
  const slots = usePtSlots(validDate ? coachId : null, date, subscriptionId);
  const coach = coaches.data?.find((item) => item.coachId === coachId);
  const shown = (slots.data ?? []).filter((item) => onTeamGrid(item.startTime));
  const offGrid = (slots.data ?? [])
    .filter((item) => !onTeamGrid(item.startTime))
    .map((item) => item.startTime.slice(0, 5));

  const pickSubscription = (id: number) => {
    const next = subscriptions.find((item) => item.id === id);
    setSubscriptionId(id);
    setSlot(null);
    if (next && (date < firstBookableDate(next, todayKey) || date > next.endDate)) {
      setDate(firstBookableDate(next, todayKey));
    }
  };

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-2 font-semibold">Gói PT</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {subscriptions.map((item) => (
            <label
              key={item.id}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5',
                item.id === subscriptionId ? 'border-brand bg-raised' : 'border-line',
              )}
            >
              <input
                type="radio"
                name="pt-subscription"
                className="mt-1"
                checked={item.id === subscriptionId}
                onChange={() => pickSubscription(item.id)}
              />
              <span className="min-w-0">
                <b className="block break-words">{item.membershipPackageName}</b>
                <span className="text-sm text-muted tabular-nums">
                  Còn {item.remainingSessions} buổi ·{' '}
                  {item.sessionDurationMinutes ?? PT_DEFAULT_DURATION} phút · đến{' '}
                  {formatLocalDate(item.endDate)}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pt-coach" className="mb-1.5 block font-semibold">
            Huấn luyện viên
          </label>
          <select
            id="pt-coach"
            className="field field-lg w-full"
            value={coachId ?? ''}
            disabled={!coaches.data}
            onChange={(event) => {
              setCoachId(event.target.value ? Number(event.target.value) : null);
              setSlot(null);
            }}
          >
            <option value="">{coaches.isPending ? 'Đang tải…' : 'Chọn HLV'}</option>
            {coaches.data?.map((item) => (
              <option key={item.coachId} value={item.coachId}>
                {item.fullName}
                {item.specialization ? ` · ${item.specialization}` : ''}
              </option>
            ))}
          </select>
          {coaches.isError && (
            <p className="mt-1 text-sm text-danger">Không tải được danh sách HLV.</p>
          )}
          {coaches.data?.length === 0 && (
            <p className="mt-1 text-sm text-muted">Chưa HLV nào mở lịch PT.</p>
          )}
        </div>
        <div>
          <label htmlFor="pt-date" className="mb-1.5 block font-semibold">
            Ngày tập
          </label>
          <input
            id="pt-date"
            type="date"
            className="field field-lg w-full"
            value={date}
            min={minDate}
            max={subscription?.endDate}
            onChange={(event) => {
              setDate(event.target.value);
              setSlot(null);
            }}
          />
          {date !== '' && !validDate && subscription && (
            <p className="mt-1 text-sm text-danger">
              Chọn ngày từ {formatLocalDate(minDate)} đến {formatLocalDate(subscription.endDate)}.
            </p>
          )}
        </div>
      </div>

      {coach?.bio && <p className="text-sm text-muted">{coach.bio}</p>}

      <section aria-label="Giờ trống">
        <h3 className="mb-2 font-semibold">Giờ trống</h3>
        {coachId === null || !validDate ? (
          <p className="text-muted">Chọn HLV và ngày để xem giờ trống.</p>
        ) : slots.isPending ? (
          <LoadingRows rows={2} label="Đang tìm giờ trống…" />
        ) : slots.isError ? (
          <ErrorState
            message={serverMessage(slots.error, PT_ERRORS, 'Không tải được giờ trống.')}
            onRetry={() => void slots.refetch()}
          />
        ) : shown.length === 0 && offGrid.length > 0 ? (
          // PT16: BE còn giờ trống nhưng không rơi vào phút 00 hoặc 30, thường gặp với gói 45 phút.
          <EmptyState icon={CalendarX} title="Không còn giờ bắt đầu tròn hoặc rưỡi">
            <p>
              HLV vẫn trống lúc {offGrid.join(', ')}, nhưng trên trang này bạn chỉ chọn được giờ bắt
              đầu ở phút 00 hoặc 30. Thử ngày khác hoặc HLV khác.
            </p>
          </EmptyState>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={CalendarX}
            title="Không có giờ phù hợp với thời lượng gói trong ngày này"
          >
            <p>Thử ngày khác hoặc HLV khác.</p>
          </EmptyState>
        ) : (
          <div className="flex flex-wrap gap-2">
            {shown.map((item) => (
              <Button
                key={item.startTime}
                variant="secondary"
                aria-label={`Chọn ${formatLocalTime(item.startTime)} đến ${formatLocalTime(item.endTime)}`}
                disabled={slots.isFetching}
                onClick={() => {
                  onBooked(null);
                  setSlot(item);
                }}
                className="tabular-nums"
              >
                {formatLocalTime(item.startTime)}
              </Button>
            ))}
          </div>
        )}
      </section>

      {slot && subscription && coach && (
        <ConfirmBooking
          role={role}
          memberId={memberId}
          memberName={memberName}
          subscription={subscription}
          coachId={coach.coachId}
          coachName={coach.fullName}
          date={date}
          slot={slot}
          checking={slots.isFetching}
          available={
            validDate &&
            !slots.isError &&
            shown.some((item) => item.startTime === slot.startTime && item.endTime === slot.endTime)
          }
          onClose={() => setSlot(null)}
          onBooked={(message) => {
            setSlot(null);
            onBooked(message);
          }}
        />
      )}
    </div>
  );
}

function ConfirmBooking({
  role,
  memberId,
  memberName,
  subscription,
  coachId,
  coachName,
  date,
  slot,
  available,
  checking,
  onClose,
  onBooked,
}: {
  role: UserRole;
  memberId: number;
  memberName: string;
  subscription: PtSubscription;
  coachId: number;
  coachName: string;
  date: string;
  slot: PtSlot;
  available: boolean;
  checking: boolean;
  onClose: () => void;
  onBooked: (message: string) => void;
}) {
  const book = useBookPt(role);
  const [notes, setNotes] = useState('');
  const cancelUntil = new Date(
    vietnamTime(date, slot.startTime) - PT_CANCEL_CUTOFF_MS,
  ).toISOString();
  const time = `${formatLocalTime(slot.startTime)}–${formatLocalTime(slot.endTime)}`;

  // Khóa đồng bộ vì hai lần nhấn có thể đến trước lần render isPending.
  const submitting = useRef(false);
  const submit = async () => {
    if (submitting.current) return;
    if (!available || checking || book.isPending) return;
    submitting.current = true;
    try {
      await book.mutateAsync({
        memberId,
        coachId,
        subscriptionId: subscription.id,
        bookingDate: date,
        startTime: slot.startTime,
        notes: notes.trim() || undefined,
      });
      onBooked(
        `Đã đặt buổi PT ${time} ngày ${formatLocalDate(date)} với ${coachName}. Gói trừ 1 buổi.`,
      );
    } catch {
      submitting.current = false;
      // Lỗi hiện trong hộp thoại; giờ trống được tải lại sau khi đặt thất bại.
    }
  };

  return (
    <Modal title="Xác nhận buổi PT" onClose={onClose} busy={book.isPending}>
      <div className="space-y-4">
        <dl className="grid grid-cols-[7rem_1fr] gap-y-1.5">
          {role !== UserRole.MEMBER && (
            <>
              <dt className="text-muted">Hội viên</dt>
              <dd className="font-semibold">{memberName}</dd>
            </>
          )}
          <dt className="text-muted">HLV</dt>
          <dd className="font-semibold">{coachName}</dd>
          <dt className="text-muted">Thời gian</dt>
          <dd className="font-semibold tabular-nums">
            {time}, {weekdayLabel(date)} {formatLocalDate(date)}
          </dd>
          <dt className="text-muted">Gói</dt>
          <dd>
            {subscription.membershipPackageName}, còn {subscription.remainingSessions} buổi
          </dd>
        </dl>
        <p className="text-sm text-muted">
          Đặt xong được xác nhận ngay và trừ 1 buổi. Hủy được đến {formatDateTimeVN(cancelUntil)}{' '}
          (12 giờ trước giờ tập), sau đó chỉ HLV hoặc quản lý hủy được.
        </p>
        <TextAreaField
          id="pt-notes"
          label="Ghi chú cho HLV (không bắt buộc)"
          maxLength={500}
          rows={3}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
        {!book.isPending && !checking && !available && (
          <Notice tone="danger">Giờ đã chọn không còn khả dụng. Vui lòng chọn lại.</Notice>
        )}
        {book.isError && <Notice tone="danger">{serverMessage(book.error, PT_ERRORS)}</Notice>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={book.isPending}>
            Chọn giờ khác
          </Button>
          <Button onClick={() => void submit()} disabled={book.isPending || !available || checking}>
            {book.isPending ? 'Đang đặt…' : 'Đặt buổi PT'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
