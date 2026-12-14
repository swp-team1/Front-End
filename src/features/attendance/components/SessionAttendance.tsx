import { useRef, useState } from 'react';
import { Check, UserCheck, X } from 'lucide-react';
import { AttendanceStatus } from '@/shared/constants/enums';
import { formatDateTimeVN, formatLocalDate, formatLocalTime } from '@/shared/utils/format';
import { serverMessage } from '@/shared/utils/serverMessage';
import { Button } from '@/shared/components/Button';
import { Notice } from '@/shared/components/Notice';
import { Panel } from '@/shared/components/Panel';
import { EmptyState, ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import { StatusBadge } from '@/shared/components/StatusBadge';
import {
  ATTENDANCE_ERRORS,
  canCheckIn,
  checkInClosedReason,
} from '@/features/attendance/attendanceRules';
import { useMarkAttendance, useSessionStudents } from '@/features/attendance/hooks/useAttendance';
import type { AttendanceSession, SessionStudent } from '@/features/attendance/types';

function ResultBadge({ student }: { student: SessionStudent }) {
  const present = student.attendanceStatus === AttendanceStatus.PRESENT;
  return (
    <div className="text-right">
      <StatusBadge label={present ? 'Có mặt' : 'Vắng'} tone={present ? 'success' : 'danger'} />
      {student.checkedAt && (
        <p className="mt-0.5 text-sm text-muted tabular-nums">
          {formatDateTimeVN(student.checkedAt)}
        </p>
      )}
    </div>
  );
}

interface SessionAttendanceProps {
  session: AttendanceSession;
  todayKey: string;
}

/**
 * FR-13, FR-26, FR-37: danh sách học viên đã đặt buổi, ghi có mặt hoặc vắng.
 * BR10 do BE kiểm tra lại; FE chỉ mở nút trong ngày diễn ra buổi chưa bị hủy.
 */
export function SessionAttendance({ session, todayKey }: SessionAttendanceProps) {
  const students = useSessionStudents(session.id);
  const mark = useMarkAttendance();
  const recording = useRef(false);
  const [notice, setNotice] = useState<string | null>(null);
  // Vắng thì hỏi lại một lần, vì BE không cho sửa sau khi đã ghi.
  const [confirmAbsentId, setConfirmAbsentId] = useState<number | null>(null);
  const open = canCheckIn(session, todayKey);

  const record = async (student: SessionStudent, status: AttendanceStatus) => {
    if (!open || recording.current) return;
    recording.current = true;
    setNotice(null);
    try {
      const saved = await mark.mutateAsync({
        classSessionId: session.id,
        memberId: student.memberId,
        status,
      });
      setNotice(
        `Đã ghi ${saved.memberName} ${saved.status === AttendanceStatus.PRESENT ? 'có mặt' : 'vắng'}.`,
      );
      setConfirmAbsentId(null);
    } catch {
      // Lỗi hiện từ mark.error bên dưới.
    } finally {
      recording.current = false;
    }
  };

  const rows = students.data ?? [];
  const presentCount = rows.filter((r) => r.attendanceStatus === AttendanceStatus.PRESENT).length;
  const absentCount = rows.filter((r) => r.attendanceStatus === AttendanceStatus.ABSENT).length;

  return (
    <Panel
      title={session.sportClassName}
      action={
        <span className="shrink-0 font-semibold tabular-nums">
          {students.data ? `${presentCount}/${rows.length} có mặt` : '–'}
          {absentCount > 0 && <span className="text-muted">, {absentCount} vắng</span>}
        </span>
      }
    >
      <p className="mb-4 text-muted tabular-nums">
        {formatLocalDate(session.sessionDate)}, {formatLocalTime(session.startTime)}–
        {formatLocalTime(session.endTime)} · {session.roomName} ·{' '}
        {session.substituteCoachName ?? session.coachName}
      </p>

      <div className="space-y-4">
        {open ? (
          <p className="text-sm text-muted">
            Mỗi học viên chỉ ghi được một lần. Ghi nhầm thì báo quản lý, hệ thống chưa có chức năng
            sửa.
          </p>
        ) : (
          <Notice tone="info">{checkInClosedReason(session, todayKey)}</Notice>
        )}
        {notice && (
          <Notice tone="success" onClose={() => setNotice(null)}>
            {notice}
          </Notice>
        )}
        {mark.isError && (
          <Notice tone="danger">{serverMessage(mark.error, ATTENDANCE_ERRORS)}</Notice>
        )}

        {students.isPending ? (
          <LoadingRows rows={4} label="Đang tải danh sách học viên…" />
        ) : students.isError ? (
          <ErrorState
            message={serverMessage(
              students.error,
              ATTENDANCE_ERRORS,
              'Không tải được danh sách học viên.',
            )}
            onRetry={() => void students.refetch()}
          />
        ) : rows.length === 0 ? (
          <EmptyState icon={UserCheck} title="Chưa có ai đặt buổi này" />
        ) : (
          <ul aria-label="Học viên của buổi">
            {rows.map((student) => (
              <li
                key={student.memberId}
                className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line py-2.5 first:border-0"
              >
                {/* FR-27: thông tin liên hệ và mục tiêu tập luyện học viên từ SessionStudentResponse. */}
                <div className="min-w-0">
                  <p className="font-semibold break-words">{student.memberName}</p>
                  <p className="text-sm break-words text-muted tabular-nums">
                    Mã {student.memberId}
                    {student.memberPhone && ` · ${student.memberPhone}`}
                    {student.memberEmail && ` · ${student.memberEmail}`}
                  </p>
                  {student.fitnessGoal && (
                    <p className="mt-0.5 text-sm break-words text-content/85">
                      Mục tiêu: {student.fitnessGoal}
                    </p>
                  )}
                </div>
                {student.attendanceStatus ? (
                  <ResultBadge student={student} />
                ) : !open ? (
                  <span className="text-sm text-muted">Chưa ghi nhận</span>
                ) : confirmAbsentId === student.memberId ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm">Ghi vắng?</span>
                    <Button
                      variant="danger"
                      disabled={mark.isPending}
                      onClick={() => void record(student, AttendanceStatus.ABSENT)}
                    >
                      Xác nhận vắng
                    </Button>
                    <Button variant="secondary" onClick={() => setConfirmAbsentId(null)}>
                      Thôi
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      disabled={mark.isPending}
                      aria-label={`Ghi ${student.memberName} có mặt`}
                      onClick={() => void record(student, AttendanceStatus.PRESENT)}
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Có mặt
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={mark.isPending}
                      aria-label={`Ghi ${student.memberName} vắng`}
                      onClick={() => setConfirmAbsentId(student.memberId)}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      Vắng
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}
