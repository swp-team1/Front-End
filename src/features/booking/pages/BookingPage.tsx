import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { BookingCreditStatus, BookingStatus, UserRole } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { formatLocalDate, formatLocalTime, toDateKeyVN } from '@/shared/utils/format';
import {
  bookingIssue,
  bookingRealWrites,
  CREATE_BOOKING_LOCKED,
  eligibleSubscription,
  mondayOf,
  validDateKey,
} from '@/features/booking/bookingRules';
import { BookingHistory } from '@/features/booking/components/BookingHistory';
import { BookingWeek } from '@/features/booking/components/BookingWeek';
import {
  bookingButton,
  bookingFocus,
  bookingInput,
  bookingPrimary,
} from '@/features/booking/components/bookingStyles';
import { useBookingActions, useBookingData } from '@/features/booking/hooks/useBooking';
import type {
  BookingMember,
  BookingRecord,
  BookingSession,
  BookingViewer,
} from '@/features/booking/types';

function ErrorNotice({ error }: { error: Error | null }) {
  return (
    error && (
      <p
        role="alert"
        className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-950"
      >
        {error.message}
      </p>
    )
  );
}

export function BookingPage({ viewer }: { viewer: BookingViewer }) {
  const [params, setParams] = useSearchParams();
  const paramWeek = params.get('week');
  const week = validDateKey(paramWeek) ? mondayOf(paramWeek) : mondayOf();
  const idParam = params.get('sessionId');
  const id = idParam && /^[1-9]\d*$/.test(idParam) ? Number(idParam) : 0;
  const sessionId = Number.isSafeInteger(id) && id > 0 ? id : undefined;
  const [day, setDay] = useState<string | null>(null);
  const [keyword, setKeyword] = useState<string | null>(null);
  const isStaff = viewer.role === UserRole.RECEPTIONIST;
  const [selectedMember, setSelectedMember] = useState<BookingMember | null>(null);
  const member = isStaff ? selectedMember : { id: viewer.id, fullName: viewer.fullName, email: '' };
  const [selectedSubscription, setSelectedSubscription] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const submitting = useRef(false);
  const {
    week: weekQuery,
    session,
    members,
    subscriptions,
    bookings,
  } = useBookingData(viewer, member?.id, week, sessionId, keyword);
  const { create, cancel } = useBookingActions(viewer);
  const busy = create.isPending || cancel.isPending;

  const pickedSession = session.isSuccess ? session.data : undefined;
  const entries = bookings.isSuccess ? bookings.data : undefined;
  const focusedDay =
    day ??
    weekQuery.data?.find((item) => item.id === sessionId)?.sessionDate ??
    (mondayOf(toDateKeyVN(new Date(now))) === week ? toDateKeyVN(new Date(now)) : week);
  const issue = pickedSession && entries ? bookingIssue(pickedSession, entries, now) : null;
  const packages =
    pickedSession && subscriptions.isSuccess
      ? subscriptions.data.filter((subscription) =>
          eligibleSubscription(subscription, pickedSession),
        )
      : [];
  const selected = packages.find((subscription) => subscription.id === selectedSubscription);
  const canCreate = USE_MOCK_API || bookingRealWrites.create;

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(interval);
  }, []);

  function changeWeek(nextWeek: string) {
    setDay(null);
    setSelectedSubscription(null);
    setError(null);
    setParams({ week: nextWeek });
  }

  function chooseSession(item: BookingSession) {
    setDay(item.sessionDate);
    setSelectedSubscription(null);
    setError(null);
    setNotice('');
    setParams({ week, sessionId: String(item.id) });
    detailHeading.current?.focus();
  }

  function chooseMember(item: BookingMember) {
    setSelectedMember(item);
    setSelectedSubscription(null);
    setError(null);
    setNotice('');
  }

  async function reserve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !canCreate ||
      submitting.current ||
      busy ||
      !member ||
      !pickedSession ||
      !entries ||
      !selected ||
      session.isFetching ||
      bookings.isFetching ||
      subscriptions.isFetching ||
      bookingIssue(pickedSession, entries)
    )
      return;
    submitting.current = true;
    setError(null);
    setNotice('');
    try {
      const booking = await create.mutateAsync({
        member,
        payload: { classSessionId: pickedSession.id, subscriptionId: selected.id },
      });
      if (
        booking.status !== BookingStatus.CONFIRMED ||
        booking.memberId !== member.id ||
        booking.classSessionId !== pickedSession.id ||
        booking.subscriptionId !== selected.id
      )
        throw new ApiClientError(409, 'Máy chủ chưa xác nhận đúng chỗ đã chọn.');
      setNotice('Đã đặt chỗ ' + booking.className + ' cho ' + booking.memberName + '.');
    } catch (failure) {
      const ambiguous =
        !(failure instanceof ApiClientError) || failure.code === 409 || failure.code >= 500;
      setError(
        ambiguous
          ? new Error(
              'Chưa xác nhận được kết quả. Kiểm tra chỗ đã đặt và số chỗ trống trước khi thử lại.',
            )
          : failure,
      );
    } finally {
      submitting.current = false;
    }
  }

  async function cancelBooking(booking: BookingRecord, reason: string) {
    if (!member) return;
    setNotice('');
    const result = await cancel.mutateAsync({ memberId: member.id, booking, reason });
    if (
      result.status !== BookingStatus.CANCELLED ||
      result.id !== booking.id ||
      result.memberId !== member.id
    ) {
      throw new ApiClientError(
        409,
        'Máy chủ chưa xác nhận hủy chỗ này. Kiểm tra lại danh sách chỗ đã đặt.',
      );
    }
    setNotice(
      result.creditStatus === BookingCreditStatus.REFUNDED
        ? 'Đã hủy chỗ và hoàn 1 buổi tập.'
        : 'Đã hủy chỗ.',
    );
  }

  return (
    <div className="min-w-0 space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Đặt chỗ buổi học</h1>
        {entries && (
          <a href="#booking-history" className={bookingButton}>
            Xem chỗ đã đặt
          </a>
        )}
      </header>
      {!canCreate && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          {CREATE_BOOKING_LOCKED}
        </p>
      )}
      {USE_MOCK_API && (
        <p className="text-sm text-slate-600">Lịch và thao tác đang dùng dữ liệu mô phỏng.</p>
      )}

      {isStaff && (
        <section
          aria-label="Chọn hội viên"
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
        >
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const value = String(new FormData(event.currentTarget).get('keyword') ?? '').trim();
              if (value === keyword) void members.refetch();
              else setKeyword(value);
            }}
          >
            <label className="min-w-40 flex-1 text-sm font-medium text-slate-900">
              Tên hoặc email hội viên
              <input
                type="search"
                name="keyword"
                maxLength={120}
                className={bookingInput + ' mt-1'}
              />
            </label>
            <button type="submit" disabled={busy} className={bookingButton}>
              Tìm hội viên
            </button>
          </form>
          {keyword !== null && members.isPending && (
            <p role="status" className="text-sm text-slate-600">
              Đang tìm hội viên…
            </p>
          )}
          <ErrorNotice error={members.error} />
          {members.data?.length === 0 && (
            <p className="text-sm text-slate-600">Không tìm thấy hội viên phù hợp.</p>
          )}
          {members.data && members.data.length > 0 && (
            <ul
              aria-label="Kết quả tìm hội viên"
              className="max-h-36 divide-y divide-slate-100 overflow-y-auto"
            >
              {members.data.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => chooseMember(item)}
                    aria-pressed={member?.id === item.id}
                    className={
                      'w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-emerald-50 ' +
                      bookingFocus
                    }
                  >
                    <span className="font-semibold text-slate-900">{item.fullName}</span>{' '}
                    <span className="break-all text-slate-600">{item.email}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p role="status" className="text-sm text-slate-800">
            {member
              ? 'Hội viên đã chọn: ' + member.fullName
              : 'Chọn hội viên để xem gói tập và chỗ đã đặt.'}
          </p>
        </section>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
        <div className="min-w-0 space-y-2">
          <BookingWeek
            week={week}
            day={focusedDay}
            sessions={weekQuery.isSuccess ? weekQuery.data : undefined}
            selected={sessionId}
            busy={busy}
            onWeek={changeWeek}
            onDay={setDay}
            onSession={chooseSession}
          />
          {weekQuery.isPending && (
            <p role="status" className="text-sm text-slate-600">
              Đang tải lịch tuần…
            </p>
          )}
          <ErrorNotice error={weekQuery.error} />
          {weekQuery.error && (
            <button
              type="button"
              className={bookingButton}
              onClick={() => void weekQuery.refetch()}
            >
              Tải lại lịch
            </button>
          )}
        </div>

        <section
          className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
          aria-labelledby="booking-detail-heading"
        >
          <h2
            ref={detailHeading}
            id="booking-detail-heading"
            tabIndex={-1}
            className={'rounded font-semibold text-slate-900 ' + bookingFocus}
          >
            Chi tiết buổi học
          </h2>
          {sessionId === undefined && (
            <p className="text-sm text-slate-600">
              Chọn một buổi trong lịch để xem thông tin và gói đủ điều kiện.
            </p>
          )}
          {sessionId !== undefined && session.isPending && (
            <p role="status" className="text-sm text-slate-600">
              Đang tải chi tiết…
            </p>
          )}
          <ErrorNotice error={session.error} />
          {pickedSession && (
            <>
              <h3 className="text-lg font-semibold text-slate-900">
                {pickedSession.sportClassName}
              </h3>
              <dl className="space-y-1 text-sm text-slate-700">
                <div className="flex flex-wrap justify-between gap-x-3">
                  <dt>Thời gian</dt>
                  <dd className="tabular-nums">
                    {formatLocalDate(pickedSession.sessionDate)} ·{' '}
                    {formatLocalTime(pickedSession.startTime)}–
                    {formatLocalTime(pickedSession.endTime)}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-3">
                  <dt>Phòng</dt>
                  <dd>{pickedSession.roomName}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-3">
                  <dt>Huấn luyện viên</dt>
                  <dd>{pickedSession.substituteCoachName ?? pickedSession.coachName}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-3">
                  <dt>Chỗ trống</dt>
                  <dd className="tabular-nums">
                    {pickedSession.availableSpots}/{pickedSession.capacity}
                  </dd>
                </div>
              </dl>
              {member && (
                <form
                  className="space-y-3 border-t border-slate-100 pt-3"
                  onSubmit={(event) => void reserve(event)}
                >
                  <label className="block text-sm font-medium text-slate-900">
                    Gói tập
                    <select
                      value={selected?.id ?? ''}
                      className={bookingInput + ' mt-1'}
                      disabled={busy || packages.length === 0}
                      onChange={(event) =>
                        setSelectedSubscription(Number(event.target.value) || null)
                      }
                    >
                      <option value="">Chọn gói đủ điều kiện</option>
                      {packages.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.membershipPackageName} ·{' '}
                          {item.remainingSessions === null
                            ? 'Không giới hạn'
                            : 'Còn ' + item.remainingSessions + ' buổi'}
                        </option>
                      ))}
                    </select>
                  </label>
                  {subscriptions.isPending || bookings.isPending ? (
                    <p role="status" className="text-sm text-slate-600">
                      Đang kiểm tra gói tập và chỗ đã đặt…
                    </p>
                  ) : (
                    subscriptions.isSuccess &&
                    packages.length === 0 && (
                      <p className="text-sm text-slate-600">
                        Không có gói còn hiệu lực và còn lượt cho buổi này.
                      </p>
                    )
                  )}
                  {issue && <p className="text-sm text-amber-900">{issue}</p>}
                  <ErrorNotice error={subscriptions.error} />
                  <button
                    type="submit"
                    disabled={
                      !canCreate ||
                      busy ||
                      !selected ||
                      !entries ||
                      !!issue ||
                      session.isFetching ||
                      subscriptions.isFetching ||
                      bookings.isFetching
                    }
                    className={bookingPrimary}
                  >
                    {busy ? 'Đang xác nhận…' : 'Xác nhận đặt chỗ'}
                  </button>
                </form>
              )}
            </>
          )}
        </section>
      </div>
      <p role="status" className="text-sm font-medium text-emerald-800">
        {notice}
      </p>
      <ErrorNotice error={error} />
      <ErrorNotice error={bookings.error} />
      {bookings.error && (
        <button type="button" className={bookingButton} onClick={() => void bookings.refetch()}>
          Tải lại chỗ đã đặt
        </button>
      )}
      {member && bookings.isPending && (
        <p role="status" className="text-sm text-slate-600">
          Đang tải chỗ đã đặt…
        </p>
      )}
      {member && entries && (
        <BookingHistory
          key={member.id}
          records={entries}
          busy={busy}
          onCancel={cancelBooking}
          now={now}
          canWrite={USE_MOCK_API || !isStaff || bookingRealWrites.staffCancel}
        />
      )}
    </div>
  );
}
