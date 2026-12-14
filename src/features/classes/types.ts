import type { ClassSessionStatus, UserRole } from '@/shared/constants/enums';

export interface Discipline {
  id: number;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DisciplinePayload {
  name: string;
  description?: string | null;
  isActive?: boolean;
}

export interface Room {
  id: number;
  name: string;
  description: string | null;
  capacity: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RoomPayload {
  name: string;
  description?: string | null;
  capacity: number;
  isActive?: boolean;
}

export interface SportClass {
  id: number;
  name: string;
  description: string | null;
  disciplineId: number;
  disciplineName: string;
  maxCapacity: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SportClassPayload {
  name: string;
  description?: string | null;
  disciplineId: number;
  maxCapacity: number;
  isActive?: boolean;
}

export interface SportClassListParams {
  disciplineId?: number;
  activeOnly?: boolean;
}

export interface FutureClassSessionSummary {
  id: number;
  sportClassId: number;
  roomId?: number;
  sessionDate: string;
  startTime: string;
  endTime: string;
  capacity: number;
  currentBookings: number;
  status: ClassSessionStatus;
}

export type ActiveFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

export type ClassesTab = 'classes' | 'disciplines' | 'rooms';

export interface ClassesViewer {
  id: number;
  fullName: string;
  role: UserRole;
}
