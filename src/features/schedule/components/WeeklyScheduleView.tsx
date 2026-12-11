import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { ClassSessionStatus, UserRole } from '@/shared/constants/enums';
import { bookingSessionPath } from '@/shared/constants/routes';
import { toDateKeyVN } from '@/shared/utils/format';
import {
  addDaysToDateKey,
  formatWeekRangeLabel,
  getMondayOfDateKey,
  getSessionEditability,
  SESSION_STATUS_OPTIONS,
} from '@/features/schedule/constants';
import {
  useClassSessionDetail,
  useScheduleCoaches,
  useScheduleDisciplines,
  useScheduleRooms,
  useScheduleSportClasses,
  useWeeklyClassSessions,
} from '@/features/schedule/hooks/useSchedule';
import { WeeklyScheduleGrid } from '@/features/schedule/components/WeeklyScheduleGrid';
import { SessionDetailPanel } from '@/features/schedule/components/SessionDetailPanel';
import type { ClassSession } from '@/features/schedule/types';

interface WeeklyScheduleViewProps {
  viewerRole: UserRole;
  isCancellingSession?: boolean;
  isDeletingSession?: boolean;
  onCreateSession?: () => void;
  onEditSession?: (session: ClassSession) => void;
  onCancelSession?: (session: ClassSession) => void;
  onDeleteSession?: (session: ClassSession) => void;
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const selectBaseClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/15 sm:w-auto';

export function WeeklyScheduleView({
  viewerRole,
  isCancellingSession = false,
  isDeletingSession = false,
  onCreateSession,
  onEditSession,
  onCancelSession,
  onDeleteSession,
}: WeeklyScheduleViewProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const todayMonday = useMemo(() => getMondayOfDateKey(toDateKeyVN()), []);
  const initialWeekParam = searchParams.get('week');
  const [weekStart, setWeekStart] = useState<string>(() =>
    initialWeekParam && ISO_DATE_PATTERN.test(initialWeekParam)
      ? getMondayOfDateKey(initialWeekParam)
      : todayMonday,
  );
  const [disciplineId, setDisciplineId] = useState<string>('');
  const [sportClassId, setSportClassId] = useState<string>('');
  const [roomId, setRoomId] = useState<string>('');
  const [coachId, setCoachId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<ClassSessionStatus | 'ALL'>('ALL');
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(null);

  const canQueryUsers = viewerRole === UserRole.MANAGER || viewerRole === UserRole.RECEPTIONIST;
  const canManage = viewerRole === UserRole.MANAGER;
  const isMemberView = viewerRole === UserRole.MEMBER;

  const updateWeekStart = (nextWeekStart: string) => {
    setWeekStart(nextWeekStart);
    setSelectedSessionId(null);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('week', nextWeekStart);
    setSearchParams(nextParams, { replace: true });
  };

  const handleBookSession = (session: ClassSession) => {
    const sessionWeekStart = getMondayOfDateKey(session.sessionDate);
    navigate(bookingSessionPath(sessionWeekStart, session.id));
  };

  const handleSelectSession = (session: ClassSession) => {
    if (isMemberView && getSessionEditability(session).canBook) {
      handleBookSession(session);
      return;
    }
    setSelectedSessionId(session.id);
  };

  const { data: disciplines = [] } = useScheduleDisciplines();
  const { data: rooms = [] } = useScheduleRooms();
  const { data: sportClasses = [] } = useScheduleSportClasses();
  const { data: coaches = [] } = useScheduleCoaches(canQueryUsers);

  const weeklyQuery = useWeeklyClassSessions({
    weekStart,
    disciplineId: disciplineId ? Number(disciplineId) : undefined,
    sportClassId: sportClassId ? Number(sportClassId) : undefined,
    roomId: roomId ? Number(roomId) : undefined,
    coachId: coachId ? Number(coachId) : undefined,
  });

  const filteredSessions = useMemo(() => {
    const items = weeklyQuery.data ?? [];
    if (statusFilter === 'ALL') return items;
    return items.filter((item) => item.status === statusFilter);
  }, [weeklyQuery.data, statusFilter]);

  const activeFromList =
    (selectedSessionId !== null
      ? filteredSessions.find((item) => item.id === selectedSessionId)
      : undefined) ??
    filteredSessions.find((item) => getSessionEditability(item).canBook) ??
    filteredSessions[0] ??
    null;

  const detailQuery = useClassSessionDetail(activeFromList?.id ?? null);
  const selectedSession =
    detailQuery.data && activeFromList && detailQuery.data.id === activeFromList.id
      ? detailQuery.data
      : activeFromList;

  const handleResetFilters = () => {
    setDisciplineId('');
    setSportClassId('');
    setRoomId('');
    setCoachId('');
    setStatusFilter('ALL');
    setSelectedSessionId(null);
  };

  const hasActiveFilters = Boolean(
    disciplineId || sportClassId || roomId || coachId || statusFilter !== 'ALL',
  );

  return (
    <div className="space-y-5">
      {/* Week navigator + Filters */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                aria-label="Tuần trước"
                onClick={() => updateWeekStart(addDaysToDateKey(weekStart, -7))}
                className="rounded-lg p-1.5 text-slate-600 transition hover:bg-white hover:text-slate-900"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => updateWeekStart(todayMonday)}
                className="rounded-lg px-3 py-1 text-xs font-semibold text-slate-700 transition hover:bg-white hover:text-emerald-700"
              >
                Tuần này
              </button>
              <button
                type="button"
                aria-label="Tuần sau"
                onClick={() => updateWeekStart(addDaysToDateKey(weekStart, 7))}
                className="rounded-lg p-1.5 text-slate-600 transition hover:bg-white hover:text-slate-900"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
              <CalendarDays className="h-3.5 w-3.5" />
              <span>{formatWeekRangeLabel(weekStart)}</span>
            </div>

            <span className="text-xs font-medium text-slate-500">
              {filteredSessions.length} buổi học
            </span>
          </div>

          {canManage && onCreateSession && (
            <button
              type="button"
              onClick={onCreateSession}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              Tạo buổi học
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-3">
          <select
            aria-label="Lọc theo bộ môn"
            value={disciplineId}
            onChange={(e) => {
              setDisciplineId(e.target.value);
              setSelectedSessionId(null);
            }}
            className={selectBaseClass}
          >
            <option value="">Tất cả bộ môn</option>
            {disciplines.map((d) => (
              <option key={d.id} value={String(d.id)}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo lớp học"
            value={sportClassId}
            onChange={(e) => {
              setSportClassId(e.target.value);
              setSelectedSessionId(null);
            }}
            className={selectBaseClass}
          >
            <option value="">Tất cả lớp học</option>
            {sportClasses.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo phòng tập"
            value={roomId}
            onChange={(e) => {
              setRoomId(e.target.value);
              setSelectedSessionId(null);
            }}
            className={selectBaseClass}
          >
            <option value="">Tất cả phòng tập</option>
            {rooms.map((r) => (
              <option key={r.id} value={String(r.id)}>
                {r.name}
              </option>
            ))}
          </select>

          {canQueryUsers && (
            <select
              aria-label="Lọc theo huấn luyện viên"
              value={coachId}
              onChange={(e) => {
                setCoachId(e.target.value);
                setSelectedSessionId(null);
              }}
              className={selectBaseClass}
            >
              <option value="">Tất cả HLV</option>
              {coaches.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.fullName}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Lọc theo trạng thái buổi học"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as ClassSessionStatus | 'ALL');
              setSelectedSessionId(null);
            }}
            className={selectBaseClass}
          >
            <option value="ALL">Tất cả trạng thái</option>
            {SESSION_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-semibold text-emerald-600 underline hover:text-emerald-700"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      </div>

      {weeklyQuery.isError && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <p className="text-xs font-semibold text-rose-900">
                Không thể tải lịch học theo tuần
              </p>
              <p className="mt-0.5 text-xs text-rose-700">
                {weeklyQuery.error instanceof Error
                  ? weeklyQuery.error.message
                  : 'Đã xảy ra lỗi khi kết nối máy chủ.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void weeklyQuery.refetch()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Thử lại
          </button>
        </div>
      )}

      {/* Calendar + Detail Panel */}
      <div className="grid grid-cols-1 gap-5 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <WeeklyScheduleGrid
          weekStart={weekStart}
          sessions={filteredSessions}
          selectedSessionId={selectedSession?.id ?? null}
          isLoading={weeklyQuery.isLoading}
          isMemberView={isMemberView}
          onSelectSession={handleSelectSession}
        />

        <SessionDetailPanel
          session={selectedSession}
          isRefreshing={detailQuery.isFetching}
          canManage={canManage}
          isMemberView={isMemberView}
          isCancelling={isCancellingSession}
          isDeleting={isDeletingSession}
          onBook={isMemberView ? handleBookSession : undefined}
          onEdit={
            onEditSession
              ? (session) => {
                  setSelectedSessionId(session.id);
                  onEditSession(session);
                }
              : undefined
          }
          onCancel={
            onCancelSession
              ? (session) => {
                  setSelectedSessionId(session.id);
                  onCancelSession(session);
                }
              : undefined
          }
          onDelete={onDeleteSession}
        />
      </div>
    </div>
  );
}
