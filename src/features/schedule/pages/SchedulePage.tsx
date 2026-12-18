import { useState } from 'react';
import { Notice } from '@/shared/components/Notice';
import { PageHeader } from '@/shared/components/PageHeader';
import { Tabs, type TabItem } from '@/shared/components/Tabs';
import { ClassSessionStatus, UserRole } from '@/shared/constants/enums';
import { serverMessage } from '@/shared/utils/serverMessage';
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

const SCHEDULE_ACTION_ERRORS: Record<string, string> = {
  'Past or started class sessions cannot be updated':
    'Buổi học đã bắt đầu hoặc đã qua, không thể hủy hoặc chỉnh sửa.',
  'Cancelled class sessions cannot be reopened': 'Buổi học đã hủy không thể mở lại.',
  'Past, started, or completed class sessions cannot be deleted':
    'Không thể xóa buổi học đã diễn ra, đã bắt đầu hoặc đã hoàn thành.',
};

const TABS: TabItem<ScheduleTab>[] = [
  { id: 'weekly', label: 'Lịch học theo tuần' },
  { id: 'rules', label: 'Quy tắc lặp lịch học' },
];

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
        serverMessage(err, SCHEDULE_ACTION_ERRORS, 'Không thể hủy buổi học. Vui lòng thử lại.'),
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
        serverMessage(err, SCHEDULE_ACTION_ERRORS, 'Không thể xóa buổi học. Vui lòng thử lại.'),
      );
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Lịch học & Buổi học" />

      {isManager && (
        <Tabs
          ariaLabel="Chế độ quản lý lịch học"
          items={TABS}
          value={activeTab}
          onChange={(tab) => {
            setActiveTab(tab);
            setPageNotice(null);
            setPageError(null);
          }}
        />
      )}

      {pageNotice && (
        <Notice tone="success" onClose={() => setPageNotice(null)}>
          {pageNotice}
        </Notice>
      )}
      {pageError && (
        <Notice tone="danger" onClose={() => setPageError(null)}>
          {pageError}
        </Notice>
      )}

      {activeTab === 'rules' && isManager ? (
        <ScheduleRulesPanel />
      ) : (
        <WeeklyScheduleView
          viewerId={user.id}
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
