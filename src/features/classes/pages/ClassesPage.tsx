import { useState } from 'react';
import { UserRole } from '@/shared/constants/enums';
import { PageHeader } from '@/shared/components/PageHeader';
import { Tabs } from '@/shared/components/Tabs';
import { CLASSES_TABS } from '@/features/classes/constants';
import { useDisciplines, useRooms, useSportClasses } from '@/features/classes/hooks/useClasses';
import type { ClassesTab, ClassesViewer } from '@/features/classes/types';
import { DisciplinesPanel } from '@/features/classes/components/DisciplinesPanel';
import { RoomsPanel } from '@/features/classes/components/RoomsPanel';
import { SportClassesPanel } from '@/features/classes/components/SportClassesPanel';

interface ClassesPageProps {
  viewer: ClassesViewer;
}

const ROLE_SUBTITLES: Record<UserRole, string> = {
  [UserRole.MANAGER]:
    'Quản lý tập trung danh mục lớp học, bộ môn thể thao và phòng tập/sân tại trung tâm.',
  [UserRole.COACH]:
    'Tra cứu danh mục lớp học, bộ môn và thông tin sức chứa phòng tập phục vụ công tác giảng dạy.',
  [UserRole.RECEPTIONIST]:
    'Tra cứu nhanh danh mục lớp học, bộ môn và phòng tập để tư vấn cho học viên tại quầy.',
  [UserRole.MEMBER]:
    'Khám phá các lớp học, bộ môn thể thao và không gian phòng tập đang mở tại SportCore.',
};

export function ClassesPage({ viewer }: ClassesPageProps) {
  const [activeTab, setActiveTab] = useState<ClassesTab>('classes');

  const canManage = viewer.role === UserRole.MANAGER;
  const activeOnlyCatalog = viewer.role === UserRole.MEMBER;
  const fetchActiveOnly = !canManage && activeOnlyCatalog;

  const { data: sportClasses = [] } = useSportClasses({ activeOnly: fetchActiveOnly });
  const { data: disciplines = [] } = useDisciplines(fetchActiveOnly);
  const { data: rooms = [] } = useRooms(fetchActiveOnly);

  const activeRooms = rooms.filter((room) => room.isActive);
  const activeRoomCount = activeRooms.length;
  const activeCapacity = activeRooms.reduce((sum, room) => sum + room.capacity, 0);

  const tabCounts: Record<ClassesTab, number> = {
    classes: sportClasses.length,
    disciplines: disciplines.length,
    rooms: rooms.length,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={canManage ? 'Quản lý Lớp học, Bộ môn & Phòng tập' : 'Lớp học, Bộ môn & Phòng tập'}
        description={ROLE_SUBTITLES[viewer.role]}
        actions={
          <p className="text-sm text-muted">
            <strong className="text-content">{activeRoomCount}</strong> phòng đang mở, sức chứa{' '}
            <strong className="text-content">{activeCapacity}</strong> người
          </p>
        }
      />

      <Tabs
        ariaLabel="Danh mục lớp học, bộ môn và phòng tập"
        idPrefix="classes"
        items={CLASSES_TABS.map((tab) => ({ ...tab, count: tabCounts[tab.id] }))}
        value={activeTab}
        onChange={setActiveTab}
      />

      <div
        role="tabpanel"
        id={`classes-panel-${activeTab}`}
        aria-labelledby={`classes-tab-${activeTab}`}
      >
        {activeTab === 'classes' && (
          <SportClassesPanel canManage={canManage} activeOnlyCatalog={activeOnlyCatalog} />
        )}
        {activeTab === 'disciplines' && (
          <DisciplinesPanel canManage={canManage} activeOnlyCatalog={activeOnlyCatalog} />
        )}
        {activeTab === 'rooms' && (
          <RoomsPanel canManage={canManage} activeOnlyCatalog={activeOnlyCatalog} />
        )}
      </div>
    </div>
  );
}
