import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, Users } from 'lucide-react';
import { StatusBadge, type StatusTone } from '@/shared/components/StatusBadge';
import { AttendanceStatus, UserRole } from '@/shared/constants/enums';
import { formatDateTimeVN } from '@/shared/utils/format';
import { useSessionStudents } from '@/features/schedule/hooks/useSchedule';
import type { ClassSession, SessionStudent } from '@/features/schedule/types';

interface SessionRosterSectionProps {
  session: ClassSession;
  viewerId: number;
  viewerRole: UserRole;
}

function getAttendanceBadge(status: AttendanceStatus | null): { label: string; tone: StatusTone } {
  if (status === AttendanceStatus.PRESENT) {
    return { label: 'Có mặt', tone: 'success' };
  }
  if (status === AttendanceStatus.ABSENT) {
    return { label: 'Vắng mặt', tone: 'danger' };
  }
  return { label: 'Chưa điểm danh', tone: 'neutral' };
}

function matchesStudent(student: SessionStudent, keyword: string): boolean {
  if (!keyword) return true;
  const q = keyword.toLowerCase();
  return (
    student.memberName.toLowerCase().includes(q) ||
    student.memberEmail.toLowerCase().includes(q) ||
    (student.memberPhone?.toLowerCase().includes(q) ?? false)
  );
}

/**
 * FR-26: Danh sách học viên đã xác nhận của buổi học (GET /api/v1/class-sessions/{id}/students).
 * Hiển thị cho MANAGER, RECEPTIONIST và COACH phụ trách buổi đó (chính hoặc dạy thay).
 */
export function SessionRosterSection({
  session,
  viewerId,
  viewerRole,
}: SessionRosterSectionProps) {
  const [searchKeyword, setSearchKeyword] = useState('');

  useEffect(() => {
    setSearchKeyword('');
  }, [session.id]);

  const isStaff = viewerRole === UserRole.MANAGER || viewerRole === UserRole.RECEPTIONIST;
  const isTeachingCoach =
    viewerRole === UserRole.COACH &&
    (session.coachId === viewerId || session.substituteCoachId === viewerId);
  const canViewRoster = isStaff || isTeachingCoach;

  const rosterQuery = useSessionStudents(session.id, canViewRoster);
  const students = useMemo(() => rosterQuery.data ?? [], [rosterQuery.data]);
  const filteredStudents = useMemo(
    () => students.filter((student) => matchesStudent(student, searchKeyword.trim())),
    [students, searchKeyword],
  );

  if (viewerRole === UserRole.MEMBER) {
    return null;
  }

  if (!canViewRoster) {
    return (
      <section
        aria-label="Danh sách học viên"
        className="mt-4 border-t border-line pt-4 text-xs text-muted"
      >
        <p className="flex items-center gap-1.5 font-semibold text-content">
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          Danh sách học viên
        </p>
        <p className="mt-1.5">
          Chỉ huấn luyện viên phụ trách buổi học này hoặc nhân viên mới xem được danh sách học viên.
        </p>
      </section>
    );
  }

  return (
    <section aria-label="Danh sách học viên" className="mt-4 border-t border-line pt-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-muted" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-content">Danh sách học viên</h3>
          <span className="rounded-md bg-raised px-2 py-0.5 text-xs font-medium text-muted tabular-nums">
            {students.length}/{session.capacity}
          </span>
        </div>
        <button
          type="button"
          aria-label="Làm mới danh sách học viên"
          disabled={rosterQuery.isFetching}
          onClick={() => void rosterQuery.refetch()}
          className="icon-btn h-7 w-7"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${rosterQuery.isFetching ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {students.length > 3 && (
        <div className="relative mt-2.5">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            placeholder="Tìm học viên theo tên, email, SĐT"
            aria-label="Tìm học viên trong buổi học"
            className="field field-sm w-full pl-8 text-xs"
          />
        </div>
      )}

      <div className="mt-3">
        {rosterQuery.isLoading ? (
          <p className="py-3 text-center text-xs text-muted">Đang tải danh sách học viên...</p>
        ) : rosterQuery.isError ? (
          <div className="rounded-md border border-danger/30 bg-danger-soft p-3 text-center">
            <p className="text-xs text-danger">
              {rosterQuery.error instanceof Error
                ? rosterQuery.error.message
                : 'Không thể tải danh sách học viên.'}
            </p>
            <button
              type="button"
              onClick={() => void rosterQuery.refetch()}
              className="btn btn-secondary btn-sm mt-2"
            >
              Thử lại
            </button>
          </div>
        ) : students.length === 0 ? (
          <p className="py-3 text-center text-xs text-muted">
            Chưa có học viên nào đặt buổi học này.
          </p>
        ) : filteredStudents.length === 0 ? (
          <p className="py-3 text-center text-xs text-muted">
            Không tìm thấy học viên khớp từ khóa.
          </p>
        ) : (
          <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-md border border-line bg-canvas/40">
            {filteredStudents.map((student) => {
              const badge = getAttendanceBadge(student.attendanceStatus);
              return (
                <li key={student.bookingId} className="space-y-1 px-3 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 truncate text-sm font-semibold text-content">
                      {student.memberName}
                    </p>
                    <StatusBadge label={badge.label} tone={badge.tone} />
                  </div>
                  <p className="truncate text-xs text-muted">
                    {student.memberPhone ? `${student.memberPhone} · ` : ''}
                    {student.memberEmail}
                  </p>
                  <p className="text-[11px] text-muted tabular-nums">
                    {student.checkedAt
                      ? `Điểm danh: ${formatDateTimeVN(student.checkedAt)}`
                      : `Đặt chỗ: ${formatDateTimeVN(student.bookedAt)}`}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
