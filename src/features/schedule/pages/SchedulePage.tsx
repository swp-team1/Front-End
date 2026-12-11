import { useState } from 'react';
import { AlertCircle, CalendarDays, CheckCircle2, Repeat } from 'lucide-react';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { ClassSessionStatus, UserRole } from '@/shared/constants/enums';
import { cn } from '@/shared/utils/cn';
import { useAuthStore } from '@/features/auth/store/authStore';
import {
  useDeleteClassSession,
  useUpdateClassSession,
} from '@/features/schedule/hooks/useSchedule';
import { WeeklyScheduleView } from '@/features/schedule/components/WeeklyScheduleView';
import { ClassSessionFormModal } from '@/features/schedule/components/ClassSessionFormModal';
import { ScheduleRulesPanel } from '@/features/schedule/components/ScheduleRulesPanel';
import type { ClassSession } from '@/features/schedule/types';

type ScheduleTab = 'weekly' | 'rules';

export function SchedulePage() {
  const user = useAuthStore((s) => s.user);
  const [activeTab, setActiveTab] = useState<ScheduleTab>('weekly');
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<ClassSession | null>(null);
  const [pageNotice, setPageNotice] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const updateSession = useUpdateClassSession();
  const deleteSession = useDeleteClassSession();

  if (!user) return null;

  const isManager = user.role === UserRole.MANAGER;

  const handleOpenCreateSession = () => {
    setPageNotice(null);
    setPageError(null);
    setEditingSession(null);
    setSessionModalOpen(true);
  };

  const handleOpenEditSession = (session: ClassSession) => {
    setPageNotice(null);
    setPageError(null);
    setEditingSession(session);
    setSessionModalOpen(true);
  };

  const handleCancelSession = async (session: ClassSession) => {
    setPageNotice(null);
    setPageError(null);
    try {
      await updateSession.mutateAsync({
        id: session.id,
        payload: {
          sportClassId: session.sportClassId,
          coachId: session.coachId,
          substituteCoachId: session.substituteCoachId,
          roomId: session.roomId,
          sessionDate: session.sessionDate,
          startTime: session.startTime,
          endTime: session.endTime,
          capacity: session.capacity,
          status: ClassSessionStatus.CANCELLED,
        },
      });
      setPageNotice(`Đã hủy buổi học #${session.id} (${session.sportClassName}).`);
    } catch (err) {
      setPageError(
        err instanceof Error ? err.message : 'Không thể hủy buổi học. Vui lòng thử lại.',
      );
    }
  };

  const handleDeleteSession = async (session: ClassSession) => {
    setPageNotice(null);
    setPageError(null);
    try {
      await deleteSession.mutateAsync(session.id);
      setPageNotice(`Đã xóa buổi học #${session.id} (${session.sportClassName}).`);
    } catch (err) {
      setPageError(
        err instanceof Error ? err.message : 'Không thể xóa buổi học. Vui lòng thử lại.',
      );
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Lịch học &amp; Buổi học
            </h1>
            {USE_MOCK_API && (
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                Mock UI
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {isManager
              ? 'Quản lý lịch tuần, tạo/sửa buổi học, phân công HLV dạy thay và sinh lịch tự động.'
              : 'Theo dõi lịch lớp theo tuần, phòng tập, huấn luyện viên và số chỗ còn trống.'}
          </p>
        </div>

        {isManager && (
          <div
            className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1"
            role="tablist"
            aria-label="Chế độ quản lý lịch học"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'weekly'}
              onClick={() => {
                setActiveTab('weekly');
                setPageNotice(null);
                setPageError(null);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition',
                activeTab === 'weekly'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900',
              )}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Lịch học theo tuần
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'rules'}
              onClick={() => {
                setActiveTab('rules');
                setPageNotice(null);
                setPageError(null);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition',
                activeTab === 'rules'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900',
              )}
            >
              <Repeat className="h-3.5 w-3.5" />
              Quy tắc lặp lịch học
            </button>
          </div>
        )}
      </div>

      {pageNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800"
        >
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            {pageNotice}
          </span>
          <button
            type="button"
            onClick={() => setPageNotice(null)}
            className="font-semibold text-emerald-700 underline hover:text-emerald-900"
          >
            Đóng
          </button>
        </div>
      )}

      {pageError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700"
        >
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            {pageError}
          </span>
          <button
            type="button"
            onClick={() => setPageError(null)}
            className="font-semibold text-rose-700 underline hover:text-rose-900"
          >
            Đóng
          </button>
        </div>
      )}

      {activeTab === 'rules' && isManager ? (
        <ScheduleRulesPanel />
      ) : (
        <WeeklyScheduleView
          viewerRole={user.role}
          isCancellingSession={updateSession.isPending}
          isDeletingSession={deleteSession.isPending}
          onCreateSession={isManager ? handleOpenCreateSession : undefined}
          onEditSession={isManager ? handleOpenEditSession : undefined}
          onCancelSession={isManager ? (s) => void handleCancelSession(s) : undefined}
          onDeleteSession={isManager ? (s) => void handleDeleteSession(s) : undefined}
        />
      )}

      {isManager && (
        <ClassSessionFormModal
          open={sessionModalOpen}
          editingSession={editingSession}
          onClose={() => setSessionModalOpen(false)}
          onSaved={(saved, mode) =>
            setPageNotice(
              mode === 'create'
                ? `Đã tạo buổi học #${saved.id} (${saved.sportClassName}) thành công.`
                : `Đã cập nhật buổi học #${saved.id} (${saved.sportClassName}).`,
            )
          }
        />
      )}
    </div>
  );
}
