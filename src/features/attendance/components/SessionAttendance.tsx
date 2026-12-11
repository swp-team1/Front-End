import { useRef, useState, type FormEvent } from 'react';
import { Check, UserCheck } from 'lucide-react';
import { AttendanceStatus } from '@/shared/constants/enums';
import { formatDateTimeVN, formatLocalDate, formatLocalTime } from '@/shared/utils/format';
import { serverMessage } from '@/shared/utils/serverMessage';
import { Button } from '@/shared/components/Button';
import { Notice } from '@/shared/components/Notice';
import { Panel } from '@/shared/components/Panel';
import { EmptyState, ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TextField } from '@/shared/components/TextField';
import {
  ATTENDANCE_ERRORS,
  canCheckIn,
  checkInClosedReason,
} from '@/features/attendance/attendanceRules';
import {
  useCheckIn,
  useRoster,
  useSessionAttendance,
} from '@/features/attendance/hooks/useAttendance';
import type { AttendanceSession } from '@/features/attendance/types';

/** Coach nhập mã hội viên. BE tự kiểm tra người đó đã đặt buổi này chưa (BR10). */
function CheckInByCode({
  busy,
  onCheckIn,
}: {
  busy: boolean;
  onCheckIn: (memberId: number) => Promise<boolean>;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!/^[1-9]\d{0,14}$/.test(code.trim())) {
      setError('Mã hội viên chỉ gồm chữ số.');
      return;
    }
    setError(undefined);
    if (await onCheckIn(Number(code.trim()))) setCode('');
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-wrap items-end gap-3">
      <div className="min-w-0 flex-1 basis-52">
        <TextField
          id="attendance-code"
          label="Mã hội viên"
          inputMode="numeric"
          autoComplete="off"
          value={code}
          error={error}
          onChange={(event) => setCode(event.target.value)}
        />
      </div>
      <Button type="submit" disabled={busy}>
        {busy ? 'Đang ghi…' : 'Điểm danh'}
      </Button>
      <p className="basis-full text-sm text-muted">
        Học viên xem mã ở trang Hồ sơ cá nhân. Danh sách đặt chỗ hiện chỉ mở cho lễ tân.
      </p>
    </form>
  );
}

interface SessionAttendanceProps {
  session: AttendanceSession;
  todayKey: string;
  /** Lễ tân xem được ai đã đặt chỗ. Coach thì BE chưa mở quyền nên điểm danh theo mã hội viên. */
  canSeeRoster: boolean;
}

export function SessionAttendance({ session, todayKey, canSeeRoster }: SessionAttendanceProps) {
  const roster = useRoster(session.id, canSeeRoster);
  const attendance = useSessionAttendance(session.id);
  const checkIn = useCheckIn();
  const recording = useRef(false);
  const [notice, setNotice] = useState<string | null>(null);
  const open = canCheckIn(session, todayKey);

  const record = async (memberId: number) => {
    if (!open || recording.current) return false;
    recording.current = true;
    setNotice(null);
    try {
      const saved = await checkIn.mutateAsync({ classSessionId: session.id, memberId });
      setNotice(`Đã ghi ${saved.memberName} có mặt.`);
      return true;
    } catch {
      return false; // Lỗi hiện từ checkIn.error bên dưới.
    } finally {
      recording.current = false;
    }
  };

  const recorded = attendance.data ?? [];
  const presentCount = recorded.filter((item) => item.status === AttendanceStatus.PRESENT).length;
  // Lễ tân thấy cả người chưa đến; Coach chỉ thấy người đã điểm danh.
  const rows = canSeeRoster
    ? (roster.data ?? []).map((booking) => ({
        memberId: booking.memberId,
        memberName: booking.memberName,
        record: recorded.find((item) => item.memberId === booking.memberId),
      }))
    : recorded.map((item) => ({
        memberId: item.memberId,
        memberName: item.memberName,
        record: item,
      }));
  const total = canSeeRoster ? roster.data?.length : session.currentBookings;
  const loading = attendance.isPending || (canSeeRoster && roster.isPending);
  const failed = attendance.error ?? roster.error;

  return (
    <Panel
      title={session.sportClassName}
      action={
        <span className="shrink-0 font-semibold tabular-nums">
          {presentCount}/{total ?? '–'} có mặt
        </span>
      }
    >
      <p className="mb-4 text-muted tabular-nums">
        {formatLocalDate(session.sessionDate)}, {formatLocalTime(session.startTime)}–
        {formatLocalTime(session.endTime)} · {session.roomName} ·{' '}
        {session.substituteCoachName ?? session.coachName}
      </p>

      <div className="space-y-4">
        {!open && <Notice tone="info">{checkInClosedReason(session, todayKey)}</Notice>}
        {open && !canSeeRoster && <CheckInByCode busy={checkIn.isPending} onCheckIn={record} />}
        {notice && (
          <Notice tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Notice>
        )}
        {checkIn.isError && (
          <Notice tone="danger">{serverMessage(checkIn.error, ATTENDANCE_ERRORS)}</Notice>
        )}

        {loading ? (
          <LoadingRows rows={4} label="Đang tải danh sách điểm danh…" />
        ) : failed ? (
          <ErrorState
            message={serverMessage(
              failed,
              ATTENDANCE_ERRORS,
              'Không tải được danh sách điểm danh.',
            )}
            onRetry={() => {
              void attendance.refetch();
              if (canSeeRoster) void roster.refetch();
            }}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={UserCheck}
            title={canSeeRoster ? 'Chưa có ai đặt buổi này' : 'Chưa điểm danh học viên nào'}
          />
        ) : (
          <ul>
            {rows.map((row) => (
              <li
                key={row.memberId}
                className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line py-2.5 first:border-0"
              >
                <div className="min-w-0">
                  <p className="font-semibold break-words">{row.memberName}</p>
                  <p className="text-sm text-muted tabular-nums">Mã {row.memberId}</p>
                </div>
                {row.record ? (
                  <div className="text-right">
                    <StatusBadge
                      label={row.record.status === AttendanceStatus.PRESENT ? 'Có mặt' : 'Vắng'}
                      tone={row.record.status === AttendanceStatus.PRESENT ? 'success' : 'danger'}
                    />
                    {row.record.checkedAt && (
                      <p className="mt-0.5 text-sm text-muted tabular-nums">
                        {formatDateTimeVN(row.record.checkedAt)}
                      </p>
                    )}
                  </div>
                ) : open ? (
                  <Button
                    variant="secondary"
                    disabled={checkIn.isPending}
                    aria-label={`Ghi ${row.memberName} có mặt`}
                    onClick={() => void record(row.memberId)}
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Có mặt
                  </Button>
                ) : (
                  <span className="text-sm text-muted">Chưa ghi nhận</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}
