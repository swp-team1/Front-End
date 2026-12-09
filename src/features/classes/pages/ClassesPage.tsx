import { useMemo, useState } from 'react';
import { Building2, Dumbbell, Layers, ShieldCheck, Users } from 'lucide-react';
import { UserRole } from '@/shared/constants/enums';
import { cn } from '@/shared/utils/cn';
import { CLASSES_TABS } from '@/features/classes/constants';
import { useDisciplines, useRooms, useSportClasses } from '@/features/classes/hooks/useClasses';
import type { ClassesTab, ClassesViewer } from '@/features/classes/types';
import { DisciplinesPanel } from '@/features/classes/components/DisciplinesPanel';
import { RoomsPanel } from '@/features/classes/components/RoomsPanel';
import { SportClassesPanel } from '@/features/classes/components/SportClassesPanel';

interface ClassesPageProps {
  viewer: ClassesViewer;
}

const TAB_ICONS: Record<ClassesTab, typeof Dumbbell> = {
  classes: Dumbbell,
  disciplines: Layers,
  rooms: Building2,
};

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

  const metrics = useMemo(() => {
    const activeClassCount = sportClasses.filter((c) => c.isActive).length;
    const activeDisciplineCount = disciplines.filter((d) => d.isActive).length;
    const activeRoomList = rooms.filter((r) => r.isActive);
    const activeCapacity = activeRoomList.reduce((sum, r) => sum + r.capacity, 0);

    return {
      totalClasses: sportClasses.length,
      activeClasses: activeClassCount,
      totalDisciplines: disciplines.length,
      activeDisciplines: activeDisciplineCount,
      totalRooms: rooms.length,
      activeRooms: activeRoomList.length,
      activeCapacity,
    };
  }, [sportClasses, disciplines, rooms]);

  const tabCounts: Record<ClassesTab, number> = {
    classes: metrics.totalClasses,
    disciplines: metrics.totalDisciplines,
    rooms: metrics.totalRooms,
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {canManage
              ? 'Quản lý Lớp học, Bộ môn & Phòng tập'
              : 'Danh mục Lớp học, Bộ môn & Phòng tập'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{ROLE_SUBTITLES[viewer.role]}</p>
        </div>

        <div className="inline-flex items-center gap-2 self-start rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
          <ShieldCheck className="h-4 w-4" />
          {canManage ? 'Quyền Quản trị (CRUD)' : 'Chế độ xem danh mục'}
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Lớp học đang mở
            </p>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Dumbbell className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {metrics.activeClasses}
            {!fetchActiveOnly && (
              <span className="ml-1.5 text-sm font-medium text-slate-400">
                / {metrics.totalClasses} lớp
              </span>
            )}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {fetchActiveOnly
              ? 'Các lớp sẵn sàng để đăng ký theo lịch học'
              : 'Tổng số mẫu lớp học đang hoạt động'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Bộ môn thể thao
            </p>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {metrics.activeDisciplines}
            {!fetchActiveOnly && (
              <span className="ml-1.5 text-sm font-medium text-slate-400">
                / {metrics.totalDisciplines} bộ môn
              </span>
            )}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {fetchActiveOnly
              ? 'Bộ môn đang giảng dạy tại trung tâm'
              : 'Bộ môn đang hoạt động & sẵn sàng gán lớp'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Phòng tập & Sức chứa
            </p>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Building2 className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {metrics.activeRooms}
            <span className="ml-1.5 text-sm font-medium text-slate-400">
              {fetchActiveOnly ? 'phòng' : `/ ${metrics.totalRooms} phòng`}
            </span>
          </p>
          <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
            <Users className="h-3.5 w-3.5 text-emerald-600" />
            Tổng sức chứa đang mở: <strong className="text-slate-700">{metrics.activeCapacity}</strong>{' '}
            người
          </p>
        </div>
      </div>

      {/* Tabs navigation */}
      <div className="border-b border-slate-200">
        <nav
          className="-mb-px flex flex-wrap gap-2"
          role="tablist"
          aria-label="Danh mục lớp học, bộ môn và phòng tập"
        >
          {CLASSES_TABS.map((tab) => {
            const Icon = TAB_ICONS[tab.id];
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`classes-tab-${tab.id}`}
                aria-selected={isSelected}
                aria-controls={`classes-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition',
                  isSelected
                    ? 'border-emerald-600 text-emerald-700'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700',
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-xs font-semibold',
                    isSelected
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-100 text-slate-600',
                  )}
                >
                  {tabCounts[tab.id]}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Active tab panel */}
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
