import { useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Copy, Trash2 } from 'lucide-react';
import { PtBookingStatus } from '@/shared/constants/enums';
import { formatLocalDate, formatLocalTime } from '@/shared/utils/format';
import { serverMessage } from '@/shared/utils/serverMessage';
import {
  addDaysToDateKey,
  getMondayOfDateKey,
  getWeekDateKeys,
  weekdayLabel,
} from '@/shared/utils/week';
import { cn } from '@/shared/utils/cn';
import { Button } from '@/shared/components/Button';
import { Modal } from '@/shared/components/Modal';
import { Notice } from '@/shared/components/Notice';
import { ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import {
  useCopyAvailability,
  useCreateAvailability,
  useDeleteAvailability,
  usePtAvailabilities,
} from '@/features/pt/hooks/usePt';
import { PT_ERRORS, toApiTime } from '@/features/pt/ptRules';
import type { PtAvailability, PtBooking } from '@/features/pt/types';

interface AvailabilityWeekProps {
  /** HLV tự quản lý thì để trống (BE lấy từ token); quản lý truyền HLV đang chọn. */
  coachId?: number;
  todayKey: string;
  /** Lịch hẹn của HLV trong tuần, hiện cạnh khung rảnh như thời khóa biểu. */
  bookings: PtBooking[];
}

/**
 * Lịch rảnh PT theo tuần. BE lưu khung giờ theo từng ngày cụ thể (không theo thứ trong tuần như
 * bản phân tích nhóm), nên "lặp lại hằng tuần" làm bằng nút sao chép sang các tuần sau.
 */
export function AvailabilityWeek({ coachId, todayKey, bookings }: AvailabilityWeekProps) {
  const [weekStart, setWeekStart] = useState(getMondayOfDateKey(todayKey));
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [copyFrom, setCopyFrom] = useState<string | null>(null);
  const days = getWeekDateKeys(weekStart);
  const range = { coachId, fromDate: days[0], toDate: days[6] };
  const windows = usePtAvailabilities(range);
  const remove = useDeleteAvailability();

  const removeWindow = async (item: PtAvailability) => {
    setNotice(null);
    try {
      await remove.mutateAsync(item.id);
      setNotice({
        tone: 'success',
        text: `Đã xóa khung ${formatLocalTime(item.startTime)}–${formatLocalTime(item.endTime)} ngày ${formatLocalDate(item.availableDate)}.`,
      });
    } catch (error) {
      setNotice({ tone: 'danger', text: serverMessage(error, PT_ERRORS) });
    }
  };

  return (
    <div className="space-y-4">
      <AddWindowForm
        coachId={coachId}
        todayKey={todayKey}
        onSaved={(text) => setNotice({ tone: 'success', text })}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          aria-label="Tuần trước"
          onClick={() => setWeekStart(addDaysToDateKey(weekStart, -7))}
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </Button>
        <span className="font-semibold tabular-nums">
          {formatLocalDate(days[0])} – {formatLocalDate(days[6])}
        </span>
        <Button
          variant="secondary"
          aria-label="Tuần sau"
          onClick={() => setWeekStart(addDaysToDateKey(weekStart, 7))}
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </Button>
        {weekStart !== getMondayOfDateKey(todayKey) && (
          <Button variant="ghost" onClick={() => setWeekStart(getMondayOfDateKey(todayKey))}>
            Tuần này
          </Button>
        )}
      </div>

      {notice && (
        <Notice tone={notice.tone} onClose={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}

      {windows.isPending ? (
        <LoadingRows rows={4} label="Đang tải lịch rảnh…" />
      ) : windows.isError ? (
        <ErrorState
          message={serverMessage(windows.error, PT_ERRORS, 'Không tải được lịch rảnh.')}
          onRetry={() => void windows.refetch()}
        />
      ) : (
        <ol
          className="grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-7"
          aria-label="Lịch rảnh trong tuần"
        >
          {days.map((day) => {
            const dayWindows = windows.data.filter((item) => item.availableDate === day);
            const dayBookings = bookings
              .filter(
                (item) => item.bookingDate === day && item.status === PtBookingStatus.CONFIRMED,
              )
              .sort((a, b) => a.startTime.localeCompare(b.startTime));
            const past = day < todayKey;
            return (
              <li
                key={day}
                className={cn('min-h-40 bg-surface p-2.5', day === todayKey && 'bg-raised')}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="font-semibold">
                    {weekdayLabel(day)}{' '}
                    <span className="font-normal text-muted tabular-nums">
                      {formatLocalDate(day).slice(0, 5)}
                    </span>
                  </p>
                  {dayWindows.length > 0 && (
                    <button
                      type="button"
                      className="rounded p-1 text-muted hover:bg-raised hover:text-content"
                      aria-label={`Sao chép lịch ${weekdayLabel(day)} ${formatLocalDate(day)} sang các tuần sau`}
                      onClick={() => setCopyFrom(day)}
                    >
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <ul className="space-y-1.5">
                  {dayWindows.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-1 rounded-md border border-line px-2 py-1 text-sm tabular-nums"
                    >
                      <span>
                        {formatLocalTime(item.startTime)}–{formatLocalTime(item.endTime)}
                      </span>
                      {!past && (
                        <button
                          type="button"
                          className="rounded p-0.5 text-muted hover:text-danger"
                          aria-label={`Xóa khung ${formatLocalTime(item.startTime)}–${formatLocalTime(item.endTime)} ngày ${formatLocalDate(day)}`}
                          disabled={remove.isPending}
                          onClick={() => void removeWindow(item)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  ))}
                  {dayBookings.map((item) => (
                    <li
                      key={`b${item.id}`}
                      className="rounded-md bg-brand px-2 py-1 text-sm text-on-brand"
                    >
                      <span className="tabular-nums">
                        {formatLocalTime(item.startTime)}–{formatLocalTime(item.endTime)}
                      </span>{' '}
                      <span className="break-words">{item.memberName}</span>
                    </li>
                  ))}
                  {dayWindows.length === 0 && dayBookings.length === 0 && (
                    <li className="text-sm text-muted">Không mở lịch</li>
                  )}
                </ul>
              </li>
            );
          })}
        </ol>
      )}
      <p className="text-sm text-muted">
        Ô viền là khung rảnh, ô cam là buổi đã có hội viên đặt. Không xóa được khung còn lịch hẹn.
      </p>

      {copyFrom && (
        <CopyWeeksModal
          coachId={coachId}
          sourceDate={copyFrom}
          todayKey={todayKey}
          onClose={() => setCopyFrom(null)}
          onDone={(text) => {
            setCopyFrom(null);
            setNotice({ tone: 'success', text });
          }}
        />
      )}
    </div>
  );
}

function AddWindowForm({
  coachId,
  todayKey,
  onSaved,
}: {
  coachId?: number;
  todayKey: string;
  onSaved: (text: string) => void;
}) {
  const create = useCreateAvailability();
  const [date, setDate] = useState(todayKey);
  const [start, setStart] = useState('17:00');
  const [end, setEnd] = useState('20:00');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    // Kiểm tra trước cho nhanh; BE vẫn kiểm tra lại cùng điều kiện.
    if (date < todayKey) return setError('Không thêm khung giờ cho ngày đã qua.');
    if (end <= start) return setError('Giờ kết thúc phải sau giờ bắt đầu.');
    try {
      await create.mutateAsync({
        coachId,
        availableDate: date,
        startTime: toApiTime(start),
        endTime: toApiTime(end),
      });
      onSaved(`Đã mở khung ${start}–${end} ngày ${formatLocalDate(date)}.`);
    } catch (failure) {
      setError(serverMessage(failure, PT_ERRORS));
    }
  };

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="flex flex-wrap items-end gap-3"
      aria-label="Thêm khung giờ rảnh"
      noValidate
    >
      <div>
        <label htmlFor="pt-window-date" className="mb-1.5 block font-semibold">
          Ngày
        </label>
        <input
          id="pt-window-date"
          type="date"
          className="field"
          min={todayKey}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />
      </div>
      <div>
        <label htmlFor="pt-window-start" className="mb-1.5 block font-semibold">
          Từ
        </label>
        {/* Bước 30 phút theo PT16 nhóm đã chốt; BE cho phép bước 15 phút. */}
        <input
          id="pt-window-start"
          type="time"
          step={1800}
          className="field"
          value={start}
          onChange={(e) => setStart(e.target.value)}
          required
        />
      </div>
      <div>
        <label htmlFor="pt-window-end" className="mb-1.5 block font-semibold">
          Đến
        </label>
        <input
          id="pt-window-end"
          type="time"
          step={1800}
          className="field"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
          required
        />
      </div>
      <Button type="submit" disabled={create.isPending}>
        {create.isPending ? 'Đang lưu…' : 'Mở khung giờ'}
      </Button>
      {error && (
        <p className="w-full text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

function CopyWeeksModal({
  coachId,
  sourceDate,
  todayKey,
  onClose,
  onDone,
}: {
  coachId?: number;
  sourceDate: string;
  todayKey: string;
  onClose: () => void;
  onDone: (text: string) => void;
}) {
  const copy = useCopyAvailability();
  const [weeks, setWeeks] = useState(4);

  const submit = async () => {
    // Luôn sao chép sang các ngày cùng thứ từ hôm nay (Asia/Ho_Chi_Minh) trở đi, tránh bắn ngày quá khứ khi sao chép từ tuần cũ.
    let firstTarget = addDaysToDateKey(sourceDate, 7);
    while (firstTarget < todayKey) {
      firstTarget = addDaysToDateKey(firstTarget, 7);
    }
    const targetDates = Array.from({ length: weeks }, (_, index) =>
      addDaysToDateKey(firstTarget, 7 * index),
    );
    try {
      const result = await copy.mutateAsync({ coachId, sourceDate, targetDates });
      onDone(
        `Đã thêm ${result.created.length} khung giờ` +
          (result.skipped > 0 ? `, bỏ qua ${result.skipped} khung bị trùng hoặc đã qua.` : '.'),
      );
    } catch {
      // Lỗi hiện trong hộp thoại.
    }
  };

  return (
    <Modal
      title="Lặp lại lịch rảnh"
      description={`Sao chép mọi khung giờ của ${weekdayLabel(sourceDate)} ${formatLocalDate(sourceDate)} sang cùng thứ ở các tuần sau.`}
      onClose={onClose}
      busy={copy.isPending}
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="pt-copy-weeks" className="mb-1.5 block font-semibold">
            Số tuần
          </label>
          <select
            id="pt-copy-weeks"
            className="field field-lg"
            value={weeks}
            onChange={(e) => setWeeks(Number(e.target.value))}
          >
            {[1, 2, 3, 4, 6, 8].map((n) => (
              <option key={n} value={n}>
                {n} tuần
              </option>
            ))}
          </select>
        </div>
        {copy.isError && <Notice tone="danger">{serverMessage(copy.error, PT_ERRORS)}</Notice>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={copy.isPending}>
            Quay lại
          </Button>
          <Button onClick={() => void submit()} disabled={copy.isPending}>
            {copy.isPending ? 'Đang sao chép…' : 'Sao chép'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
