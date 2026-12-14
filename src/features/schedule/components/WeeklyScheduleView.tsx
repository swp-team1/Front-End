import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Button } from '@/shared/components/Button';
import { EmptyState, ErrorState, LoadingRows } from '@/shared/components/StateBlock';
import { ClassSessionStatus, UserRole } from '@/shared/constants/enums';
import { bookingSessionPath, ROUTES } from '@/shared/constants/routes';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { cn } from '@/shared/utils/cn';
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
  useMyBookedSessionIds,
  useScheduleCoaches,
  useScheduleDisciplines,
  useScheduleRooms,
  useScheduleSportClasses,
  useWeeklyClassSessions,
} from '@/features/schedule/hooks/useSchedule';
import { DayAgenda } from '@/features/schedule/components/DayAgenda';
import { WeeklyScheduleGrid } from '@/features/schedule/components/WeeklyScheduleGrid';
import { SessionDetailPanel } from '@/features/schedule/components/SessionDetailPanel';
import type { ClassSession } from '@/features/schedule/types';

interface WeeklyScheduleViewProps {
  viewerId: number;
  viewerRole: UserRole;
  isCancellingSession?: boolean;
  isDeletingSession?: boolean;
  onCreateSession?: () => void;
  onEditSession?: (session: ClassSession) => void;
  onCancelSession?: (session: ClassSession) => void;
  onDeleteSession?: (session: ClassSession) => void;
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const selectBaseClass = 'field field-sm w-full sm:w-auto';

const LEGEND = [
  { label: 'Còn chỗ', className: 'border-ok bg-ok-soft' },
  { label: 'Bạn đã đặt', className: 'border-brand bg-brand', memberOnly: true },
  { label: 'Buổi tôi dạy', className: 'border-brand bg-brand', coachOnly: true },
  { label: 'Hết chỗ', className: 'border-muted bg-raised' },
  { label: 'Đã hủy', className: 'border-dashed border-danger bg-surface' },
];

export function WeeklyScheduleView({
  viewerId,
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
  const isTabletUp = useMediaQuery('(min-width: 768px)');

  const canQueryUsers = viewerRole === UserRole.MANAGER || viewerRole === UserRole.RECEPTIONIST;
  const canManage = viewerRole === UserRole.MANAGER;
  const isMemberView = viewerRole === UserRole.MEMBER;
  const isCoachView = viewerRole === UserRole.COACH;
  const canBook = isMemberView || viewerRole === UserRole.RECEPTIONIST;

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

  // Bấm vào một buổi chỉ chọn và mở chi tiết. Muốn đặt phải bấm nút trong bảng chi tiết.
  const handleSelectSession = (session: ClassSession) => setSelectedSessionId(session.id);

  const { data: disciplines = [] } = useScheduleDisciplines();
  const { data: rooms = [] } = useScheduleRooms();
  const { data: sportClasses = [] } = useScheduleSportClasses();
  const { data: coaches = [] } = useScheduleCoaches(canQueryUsers);

  const bookedQuery = useMyBookedSessionIds(viewerId, isMemberView);
  const bookedSessionIds = useMemo(() => new Set(bookedQuery.data ?? []), [bookedQuery.data]);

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

  const teachingSessionIds = useMemo(() => {
    if (!isCoachView) return new Set<number>();
    return new Set(
      filteredSessions
        .filter((item) => item.coachId === viewerId || item.substituteCoachId === viewerId)
        .map((item) => item.id),
    );
  }, [filteredSessions, isCoachView, viewerId]);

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

  const resetButton = hasActiveFilters && (
    <Button variant="secondary" size="sm" onClick={handleResetFilters}>
      Xóa bộ lọc
    </Button>
  );

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex items-center gap-1 max-sm:w-full">
            <button
              type="button"
              aria-label="Tuần trước"
              onClick={() => updateWeekStart(addDaysToDateKey(weekStart, -7))}
              className="icon-btn"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <b className="text-center tabular-nums max-sm:flex-1">
              {formatWeekRangeLabel(weekStart)}
            </b>
            <button
              type="button"
              aria-label="Tuần sau"
              onClick={() => updateWeekStart(addDaysToDateKey(weekStart, 7))}
              className="icon-btn"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
            <Button
              variant="secondary"
              size="sm"
              disabled={weekStart === todayMonday}
              onClick={() => updateWeekStart(todayMonday)}
            >
              Tuần này
            </Button>
          </div>

          {weeklyQuery.isSuccess && (
            <span className="text-sm text-muted">{filteredSessions.length} buổi học</span>
          )}

          <ul className="ml-auto flex flex-wrap gap-x-4 gap-y-1 text-xs max-md:hidden">
            {LEGEND.filter(
              (item) => (!item.memberOnly || isMemberView) && (!item.coachOnly || isCoachView),
            ).map((item) => (
              <li key={item.label} className="flex items-center gap-1.5">
                <i
                  className={cn('h-3.5 w-3.5 rounded-[3px] border-[1.5px]', item.className)}
                  aria-hidden="true"
                />
                {item.label}
              </li>
            ))}
          </ul>

          {canManage && onCreateSession && (
            <Button size="sm" onClick={onCreateSession}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tạo buổi học
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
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

          {isCoachView && (
            <label className="flex min-h-9 items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand"
                checked={coachId === String(viewerId)}
                onChange={(e) => {
                  setCoachId(e.target.checked ? String(viewerId) : '');
                  setSelectedSessionId(null);
                }}
              />
              Chỉ buổi tôi dạy
            </label>
          )}

          {resetButton}
        </div>
      </div>

      {weeklyQuery.isError ? (
        <ErrorState
          message={
            weeklyQuery.error instanceof Error
              ? `Không thể tải lịch học theo tuần. ${weeklyQuery.error.message}`
              : 'Không thể tải lịch học theo tuần.'
          }
          onRetry={() => void weeklyQuery.refetch()}
        />
      ) : weeklyQuery.isLoading ? (
        <LoadingRows rows={6} label="Đang tải lịch tuần" />
      ) : filteredSessions.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={
            hasActiveFilters ? 'Không có buổi nào khớp bộ lọc' : 'Tuần này chưa có buổi học nào'
          }
          className="rounded-lg border border-line bg-surface py-16"
        >
          {hasActiveFilters ? (
            <div className="mt-2">{resetButton}</div>
          ) : (
            'Thử xem tuần trước hoặc tuần sau.'
          )}
        </EmptyState>
      ) : (
        <div className="grid items-start gap-5 min-[1240px]:grid-cols-[minmax(0,1fr)_340px]">
          {isTabletUp ? (
            <WeeklyScheduleGrid
              weekStart={weekStart}
              sessions={filteredSessions}
              selectedSessionId={selectedSession?.id ?? null}
              bookedSessionIds={bookedSessionIds}
              teachingSessionIds={teachingSessionIds}
              onSelectSession={handleSelectSession}
            />
          ) : (
            <DayAgenda
              weekStart={weekStart}
              sessions={filteredSessions}
              selectedSessionId={selectedSessionId}
              bookedSessionIds={bookedSessionIds}
              teachingSessionIds={teachingSessionIds}
              onSelectSession={handleSelectSession}
            />
          )}

          <SessionDetailPanel
            session={selectedSession}
            viewerId={viewerId}
            viewerRole={viewerRole}
            isRefreshing={detailQuery.isFetching}
            canManage={canManage}
            isMemberView={isMemberView}
            isBooked={selectedSession !== null && bookedSessionIds.has(selectedSession.id)}
            isSheetOpen={selectedSessionId !== null}
            onCloseSheet={() => setSelectedSessionId(null)}
            onViewBookings={() => navigate(ROUTES.BOOKINGS)}
            isCancelling={isCancellingSession}
            isDeleting={isDeletingSession}
            onBook={canBook ? handleBookSession : undefined}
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
      )}
    </div>
  );
}
