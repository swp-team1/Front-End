import { ClassSessionStatus } from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import { toDateKeyVN } from '@/shared/utils/format';
import { isUpcomingSessionVN } from '@/features/classes/constants';
import type {
  Discipline,
  DisciplinePayload,
  FutureClassSessionSummary,
  Room,
  RoomPayload,
  SportClass,
  SportClassListParams,
  SportClassPayload,
} from '@/features/classes/types';

interface DisciplineRecord extends Discipline {
  deletedAt: string | null;
}

interface RoomRecord extends Room {
  deletedAt: string | null;
}

interface SportClassRecord {
  id: number;
  name: string;
  description: string | null;
  disciplineId: number;
  maxCapacity: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

const INITIAL_DISCIPLINES: DisciplineRecord[] = [
  {
    id: 1,
    name: 'Yoga & Pilates',
    description: 'Cân bằng cơ thể, cải thiện sự dẻo dai, kiểm soát hơi thở và sức mạnh vùng lõi.',
    isActive: true,
    createdAt: '2026-01-10T02:00:00Z',
    updatedAt: '2026-03-01T04:30:00Z',
    deletedAt: null,
  },
  {
    id: 2,
    name: 'Gym & Fitness',
    description: 'Tập luyện thể hình, tăng cơ giảm mỡ và nâng cao thể lực tổng quát.',
    isActive: true,
    createdAt: '2026-01-12T03:00:00Z',
    updatedAt: '2026-03-02T06:00:00Z',
    deletedAt: null,
  },
  {
    id: 3,
    name: 'Boxing & Kickboxing',
    description: 'Rèn luyện phản xạ, tốc độ, sức bền tim mạch và kỹ thuật đối kháng an toàn.',
    isActive: true,
    createdAt: '2026-01-15T04:00:00Z',
    updatedAt: '2026-03-04T08:15:00Z',
    deletedAt: null,
  },
  {
    id: 4,
    name: 'Bơi lội',
    description: 'Hướng dẫn kỹ thuật bơi sải, bơi ếch và nâng cao sức bền dưới nước.',
    isActive: true,
    createdAt: '2026-01-18T02:30:00Z',
    updatedAt: '2026-03-05T03:45:00Z',
    deletedAt: null,
  },
  {
    id: 5,
    name: 'Cầu lông',
    description: 'Luyện tập kỹ thuật di chuyển, đập cầu và chiến thuật đánh đơn, đánh đôi.',
    isActive: true,
    createdAt: '2026-01-20T05:00:00Z',
    updatedAt: '2026-03-06T09:00:00Z',
    deletedAt: null,
  },
  {
    id: 6,
    name: 'Zumba Dance',
    description: 'Lớp nhảy năng lượng cao theo điệu nhạc Latin (tạm ngưng theo mùa).',
    isActive: false,
    createdAt: '2026-01-22T07:00:00Z',
    updatedAt: '2026-03-10T10:00:00Z',
    deletedAt: null,
  },
];

const INITIAL_ROOMS: RoomRecord[] = [
  {
    id: 1,
    name: 'Studio A — Tầng 2',
    description: 'Sàn gỗ chống trượt, hệ thống gương toàn tường, thảm tập và âm thanh chuẩn.',
    capacity: 25,
    isActive: true,
    createdAt: '2026-01-10T02:10:00Z',
    updatedAt: '2026-03-01T05:00:00Z',
    deletedAt: null,
  },
  {
    id: 2,
    name: 'Phòng Gym Chính — Tầng 1',
    description: 'Trang bị đầy đủ giàn tạ tự do, máy chạy bộ, xe đạp và khu tập chức năng.',
    capacity: 40,
    isActive: true,
    createdAt: '2026-01-11T03:15:00Z',
    updatedAt: '2026-03-02T07:20:00Z',
    deletedAt: null,
  },
  {
    id: 3,
    name: 'Sàn Boxing Ring — Tầng 2',
    description: 'Sàn đấu tiêu chuẩn kèm 12 bao cát chuyên dụng và khu vực khởi động.',
    capacity: 16,
    isActive: true,
    createdAt: '2026-01-14T04:00:00Z',
    updatedAt: '2026-03-03T08:00:00Z',
    deletedAt: null,
  },
  {
    id: 4,
    name: 'Hồ bơi 4 mùa — Khu B',
    description: 'Hồ bơi trong nhà dài 25m gồm 6 làn bơi với hệ thống lọc và gia nhiệt tự động.',
    capacity: 20,
    isActive: true,
    createdAt: '2026-01-16T02:00:00Z',
    updatedAt: '2026-03-05T09:10:00Z',
    deletedAt: null,
  },
  {
    id: 5,
    name: 'Sân Cầu lông 03 — Khu C',
    description: 'Đang bảo trì mặt thảm PVC và nâng cấp hệ thống đèn chống chói.',
    capacity: 12,
    isActive: false,
    createdAt: '2026-01-19T06:00:00Z',
    updatedAt: '2026-03-12T11:30:00Z',
    deletedAt: null,
  },
];

const INITIAL_SPORT_CLASSES: SportClassRecord[] = [
  {
    id: 1,
    name: 'Hatha Yoga Cơ Bản',
    description: 'Phù hợp cho người mới bắt đầu, tập trung vào tư thế chuẩn và điều hòa nhịp thở.',
    disciplineId: 1,
    maxCapacity: 20,
    isActive: true,
    createdAt: '2026-01-25T02:00:00Z',
    updatedAt: '2026-03-05T03:00:00Z',
    deletedAt: null,
  },
  {
    id: 2,
    name: 'Pilates Core & Sức Bền',
    description: 'Tăng cường nhóm cơ trung tâm, hỗ trợ cột sống và cải thiện vóc dáng.',
    disciplineId: 1,
    maxCapacity: 15,
    isActive: true,
    createdAt: '2026-01-26T02:30:00Z',
    updatedAt: '2026-03-06T04:00:00Z',
    deletedAt: null,
  },
  {
    id: 3,
    name: 'HIIT Đốt Mỡ Toàn Thân',
    description: 'Bài tập cường độ cao ngắt quãng giúp đốt cháy năng lượng nhanh và tăng sức bền.',
    disciplineId: 2,
    maxCapacity: 24,
    isActive: true,
    createdAt: '2026-01-28T03:00:00Z',
    updatedAt: '2026-03-07T05:30:00Z',
    deletedAt: null,
  },
  {
    id: 4,
    name: 'Boxing Kỹ Thuật & Thể Lực',
    description: 'Kết hợp kỹ thuật đấm cơ bản, né đòn và bài tập thể lực chuyên sâu.',
    disciplineId: 3,
    maxCapacity: 14,
    isActive: true,
    createdAt: '2026-02-01T04:00:00Z',
    updatedAt: '2026-03-08T06:00:00Z',
    deletedAt: null,
  },
  {
    id: 5,
    name: 'Bơi Sải Nâng Cao',
    description: 'Hoàn thiện kỹ thuật lướt nước, quay vòng và tăng cự ly bơi liên tục.',
    disciplineId: 4,
    maxCapacity: 12,
    isActive: true,
    createdAt: '2026-02-05T05:00:00Z',
    updatedAt: '2026-03-09T07:00:00Z',
    deletedAt: null,
  },
  {
    id: 6,
    name: 'Cầu Lông Thi Đấu Cuối Tuần',
    description: 'Rèn luyện chiến thuật đôi nam nữ và thi đấu giao hữu nội bộ.',
    disciplineId: 5,
    maxCapacity: 16,
    isActive: false,
    createdAt: '2026-02-10T06:00:00Z',
    updatedAt: '2026-03-11T08:00:00Z',
    deletedAt: null,
  },
];

let disciplinesStore: DisciplineRecord[] = INITIAL_DISCIPLINES.map((item) => ({ ...item }));
let roomsStore: RoomRecord[] = INITIAL_ROOMS.map((item) => ({ ...item }));
let sportClassesStore: SportClassRecord[] = INITIAL_SPORT_CLASSES.map((item) => ({ ...item }));

function addDaysVN(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function createInitialFutureSessions(): FutureClassSessionSummary[] {
  const today = toDateKeyVN();
  return [
    {
      id: 9101,
      sportClassId: 1,
      roomId: 1,
      sessionDate: addDaysVN(today, 1),
      startTime: '07:00:00',
      endTime: '08:00:00',
      capacity: 20,
      currentBookings: 6,
      status: ClassSessionStatus.SCHEDULED,
    },
    {
      id: 9102,
      sportClassId: 1,
      roomId: 1,
      sessionDate: addDaysVN(today, 3),
      startTime: '07:00:00',
      endTime: '08:00:00',
      capacity: 20,
      currentBookings: 3,
      status: ClassSessionStatus.SCHEDULED,
    },
    {
      id: 9103,
      sportClassId: 3,
      roomId: 2,
      sessionDate: addDaysVN(today, 2),
      startTime: '18:00:00',
      endTime: '19:00:00',
      capacity: 24,
      currentBookings: 8,
      status: ClassSessionStatus.SCHEDULED,
    },
    {
      id: 9104,
      sportClassId: 4,
      roomId: 3,
      sessionDate: addDaysVN(today, 2),
      startTime: '19:00:00',
      endTime: '20:00:00',
      capacity: 14,
      currentBookings: 4,
      status: ClassSessionStatus.SCHEDULED,
    },
  ];
}

let futureSessionsStore: FutureClassSessionSummary[] = createInitialFutureSessions();

export type MockClassChangeEvent =
  | { type: 'DISCIPLINE_CHANGED'; disciplineId: number }
  | { type: 'ROOM_CHANGED'; roomId: number }
  | { type: 'SPORT_CLASS_CHANGED'; sportClassId: number; maxCapacity?: number };

type MockClassChangeListener = (event: MockClassChangeEvent) => void;
type ExternalSessionProvider = (sportClassId: number) => FutureClassSessionSummary[];

const changeListeners = new Set<MockClassChangeListener>();
let externalSessionProvider: ExternalSessionProvider | null = null;

function emitChange(event: MockClassChangeEvent): void {
  for (const listener of changeListeners) {
    listener(event);
  }
}

/**
 * Cho phép scheduleMock / bookingMock đăng ký lắng nghe thay đổi từ classesMock
 * (ví dụ đồng bộ tên bộ môn, phòng, tên lớp hoặc sức chứa lớp sang các buổi tương lai).
 */
export function subscribeMockClassChanges(listener: MockClassChangeListener): () => void {
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

/**
 * Cho phép scheduleMock / bookingMock cung cấp danh sách buổi học tương lai thực tế
 * để classesMock kiểm tra ràng buộc giảm maxCapacity theo booking đang hoạt động.
 */
export function registerMockSessionProvider(provider: ExternalSessionProvider | null): void {
  externalSessionProvider = provider;
}

export function getMockDisciplinesSnapshot(activeOnly = false): Discipline[] {
  return disciplinesStore
    .filter((d) => d.deletedAt === null && (!activeOnly || d.isActive))
    .sort(compareByName)
    .map(toDisciplineDto);
}

export function getMockRoomsSnapshot(activeOnly = false): Room[] {
  return roomsStore
    .filter((r) => r.deletedAt === null && (!activeOnly || r.isActive))
    .sort(compareByName)
    .map(toRoomDto);
}

export function getMockSportClassesSnapshot(params?: SportClassListParams): SportClass[] {
  return sportClassesStore
    .filter((c) => {
      if (c.deletedAt !== null) return false;
      if (params?.activeOnly && !c.isActive) return false;
      if (params?.disciplineId !== undefined && c.disciplineId !== params.disciplineId) return false;
      return true;
    })
    .sort(compareByName)
    .map(toSportClassDto);
}

export function getMockFutureSessionsForClass(sportClassId: number): FutureClassSessionSummary[] {
  const rawSessions = externalSessionProvider
    ? externalSessionProvider(sportClassId)
    : futureSessionsStore.filter((session) => session.sportClassId === sportClassId);

  return rawSessions
    .filter(
      (session) =>
        session.sportClassId === sportClassId &&
        session.status === ClassSessionStatus.SCHEDULED &&
        isUpcomingSessionVN(session.sessionDate, session.startTime),
    )
    .map((session) => ({ ...session }));
}

export function getMockFutureSessionsForRoom(roomId: number): FutureClassSessionSummary[] {
  return futureSessionsStore
    .filter(
      (session) =>
        session.roomId === roomId &&
        session.status === ClassSessionStatus.SCHEDULED &&
        isUpcomingSessionVN(session.sessionDate, session.startTime),
    )
    .map((session) => ({ ...session }));
}

let nextDisciplineId = 7;
let nextRoomId = 6;
let nextSportClassId = 7;

const MOCK_DELAY_MS = 120;

function delay(ms = MOCK_DELAY_MS): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function trimToNull(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function compareByName(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' });
}

function toDisciplineDto(record: DisciplineRecord): Discipline {
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    isActive: record.isActive,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function toRoomDto(record: RoomRecord): Room {
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    capacity: record.capacity,
    isActive: record.isActive,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function toSportClassDto(record: SportClassRecord): SportClass {
  const discipline = disciplinesStore.find((d) => d.id === record.disciplineId);
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    disciplineId: record.disciplineId,
    disciplineName: discipline?.name ?? `Bộ môn #${record.disciplineId}`,
    maxCapacity: record.maxCapacity,
    isActive: record.isActive,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function resetClassesMockStore(): void {
  disciplinesStore = INITIAL_DISCIPLINES.map((item) => ({ ...item }));
  roomsStore = INITIAL_ROOMS.map((item) => ({ ...item }));
  sportClassesStore = INITIAL_SPORT_CLASSES.map((item) => ({ ...item }));
  futureSessionsStore = createInitialFutureSessions();
  externalSessionProvider = null;
  nextDisciplineId = 7;
  nextRoomId = 6;
  nextSportClassId = 7;
}

// ============================================================
// Disciplines Mock API
// ============================================================

export async function mockListDisciplines(activeOnly = false): Promise<ApiResponse<Discipline[]>> {
  await delay();
  const items = disciplinesStore
    .filter((d) => d.deletedAt === null && (!activeOnly || d.isActive))
    .sort(compareByName)
    .map(toDisciplineDto);

  return { code: 200, message: 'Success', data: items };
}

export async function mockGetDiscipline(id: number): Promise<ApiResponse<Discipline>> {
  await delay();
  const found = disciplinesStore.find((d) => d.id === id && d.deletedAt === null);
  if (!found) {
    throw new ApiClientError(404, `Không tìm thấy bộ môn #${id}`);
  }
  return { code: 200, message: 'Success', data: toDisciplineDto(found) };
}

export async function mockCreateDiscipline(
  payload: DisciplinePayload,
): Promise<ApiResponse<Discipline>> {
  await delay();
  const name = payload.name.trim();
  const duplicate = disciplinesStore.some((d) => d.name.toLowerCase() === name.toLowerCase());
  if (duplicate) {
    throw new ApiClientError(409, 'Tên bộ môn đã tồn tại trong hệ thống.', [
      { field: 'name', message: 'Tên bộ môn đã tồn tại.' },
    ]);
  }

  const now = new Date().toISOString();
  const created: DisciplineRecord = {
    id: nextDisciplineId++,
    name,
    description: trimToNull(payload.description),
    isActive: payload.isActive ?? true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  disciplinesStore.push(created);
  emitChange({ type: 'DISCIPLINE_CHANGED', disciplineId: created.id });
  return { code: 201, message: 'Discipline created', data: toDisciplineDto(created) };
}

export async function mockUpdateDiscipline(
  id: number,
  payload: DisciplinePayload,
): Promise<ApiResponse<Discipline>> {
  await delay();
  const existing = disciplinesStore.find((d) => d.id === id && d.deletedAt === null);
  if (!existing) {
    throw new ApiClientError(404, `Không tìm thấy bộ môn #${id}`);
  }

  const name = payload.name.trim();
  const duplicate = disciplinesStore.some(
    (d) => d.id !== id && d.name.toLowerCase() === name.toLowerCase(),
  );
  if (duplicate) {
    throw new ApiClientError(409, 'Tên bộ môn đã tồn tại trong hệ thống.', [
      { field: 'name', message: 'Tên bộ môn đã tồn tại.' },
    ]);
  }

  existing.name = name;
  existing.description = trimToNull(payload.description);
  if (payload.isActive !== undefined) {
    existing.isActive = payload.isActive;
  }
  existing.updatedAt = new Date().toISOString();
  emitChange({ type: 'DISCIPLINE_CHANGED', disciplineId: existing.id });

  return { code: 200, message: 'Discipline updated', data: toDisciplineDto(existing) };
}

export async function mockDeleteDiscipline(id: number): Promise<ApiResponse<null>> {
  await delay();
  const existing = disciplinesStore.find((d) => d.id === id && d.deletedAt === null);
  if (!existing) {
    throw new ApiClientError(404, `Không tìm thấy bộ môn #${id}`);
  }
  const now = new Date().toISOString();
  existing.isActive = false;
  existing.deletedAt = now;
  existing.updatedAt = now;
  emitChange({ type: 'DISCIPLINE_CHANGED', disciplineId: existing.id });
  return { code: 200, message: 'Discipline deleted', data: null };
}

// ============================================================
// Rooms Mock API
// ============================================================

export async function mockListRooms(activeOnly = false): Promise<ApiResponse<Room[]>> {
  await delay();
  const items = roomsStore
    .filter((r) => r.deletedAt === null && (!activeOnly || r.isActive))
    .sort(compareByName)
    .map(toRoomDto);

  return { code: 200, message: 'Success', data: items };
}

export async function mockGetRoom(id: number): Promise<ApiResponse<Room>> {
  await delay();
  const found = roomsStore.find((r) => r.id === id && r.deletedAt === null);
  if (!found) {
    throw new ApiClientError(404, `Không tìm thấy phòng tập #${id}`);
  }
  return { code: 200, message: 'Success', data: toRoomDto(found) };
}

export async function mockCreateRoom(payload: RoomPayload): Promise<ApiResponse<Room>> {
  await delay();
  const name = payload.name.trim();
  const duplicate = roomsStore.some((r) => r.name.toLowerCase() === name.toLowerCase());
  if (duplicate) {
    throw new ApiClientError(409, 'Tên phòng tập đã tồn tại trong hệ thống.', [
      { field: 'name', message: 'Tên phòng tập đã tồn tại.' },
    ]);
  }

  const now = new Date().toISOString();
  const created: RoomRecord = {
    id: nextRoomId++,
    name,
    description: trimToNull(payload.description),
    capacity: payload.capacity,
    isActive: payload.isActive ?? true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  roomsStore.push(created);
  emitChange({ type: 'ROOM_CHANGED', roomId: created.id });
  return { code: 201, message: 'Room created', data: toRoomDto(created) };
}

export async function mockUpdateRoom(id: number, payload: RoomPayload): Promise<ApiResponse<Room>> {
  await delay();
  const existing = roomsStore.find((r) => r.id === id && r.deletedAt === null);
  if (!existing) {
    throw new ApiClientError(404, `Không tìm thấy phòng tập #${id}`);
  }

  const name = payload.name.trim();
  const duplicate = roomsStore.some(
    (r) => r.id !== id && r.name.toLowerCase() === name.toLowerCase(),
  );
  if (duplicate) {
    throw new ApiClientError(409, 'Tên phòng tập đã tồn tại trong hệ thống.', [
      { field: 'name', message: 'Tên phòng tập đã tồn tại.' },
    ]);
  }

  const upcomingSessions = getMockFutureSessionsForRoom(id);
  const maxBooked = upcomingSessions.reduce(
    (highest, session) => Math.max(highest, session.currentBookings),
    0,
  );
  if (payload.capacity < maxBooked) {
    throw new ApiClientError(
      409,
      `Không thể giảm sức chứa phòng xuống ${payload.capacity} vì buổi học sắp tới tại phòng này đã có ${maxBooked} học viên đặt chỗ.`,
      [
        {
          field: 'capacity',
          message: `Sức chứa phòng không được thấp hơn ${maxBooked} (số học viên đã đặt ở buổi học sắp tới).`,
        },
      ],
    );
  }

  existing.name = name;
  existing.description = trimToNull(payload.description);
  existing.capacity = payload.capacity;
  if (payload.isActive !== undefined) {
    existing.isActive = payload.isActive;
  }
  existing.updatedAt = new Date().toISOString();

  futureSessionsStore = futureSessionsStore.map((session) =>
    session.roomId === id &&
    session.status === ClassSessionStatus.SCHEDULED &&
    isUpcomingSessionVN(session.sessionDate, session.startTime) &&
    session.capacity > payload.capacity
      ? { ...session, capacity: payload.capacity }
      : session,
  );

  emitChange({ type: 'ROOM_CHANGED', roomId: existing.id });

  return { code: 200, message: 'Room updated', data: toRoomDto(existing) };
}

export async function mockDeleteRoom(id: number): Promise<ApiResponse<null>> {
  await delay();
  const existing = roomsStore.find((r) => r.id === id && r.deletedAt === null);
  if (!existing) {
    throw new ApiClientError(404, `Không tìm thấy phòng tập #${id}`);
  }
  const now = new Date().toISOString();
  existing.isActive = false;
  existing.deletedAt = now;
  existing.updatedAt = now;
  emitChange({ type: 'ROOM_CHANGED', roomId: existing.id });
  return { code: 200, message: 'Room deleted', data: null };
}

// ============================================================
// Sport Classes Mock API
// ============================================================

export async function mockListSportClasses(
  params?: SportClassListParams,
): Promise<ApiResponse<SportClass[]>> {
  await delay();
  const items = sportClassesStore
    .filter((c) => {
      if (c.deletedAt !== null) return false;
      if (params?.activeOnly && !c.isActive) return false;
      if (params?.disciplineId !== undefined && c.disciplineId !== params.disciplineId) return false;
      return true;
    })
    .sort(compareByName)
    .map(toSportClassDto);

  return { code: 200, message: 'Success', data: items };
}

export async function mockGetSportClass(id: number): Promise<ApiResponse<SportClass>> {
  await delay();
  const found = sportClassesStore.find((c) => c.id === id && c.deletedAt === null);
  if (!found) {
    throw new ApiClientError(404, `Không tìm thấy lớp học #${id}`);
  }
  return { code: 200, message: 'Success', data: toSportClassDto(found) };
}

function assertActiveDiscipline(disciplineId: number): void {
  const discipline = disciplinesStore.find(
    (d) => d.id === disciplineId && d.deletedAt === null && d.isActive,
  );
  if (!discipline) {
    throw new ApiClientError(
      400,
      'Bộ môn được chọn không tồn tại hoặc đang tạm ngưng hoạt động.',
      [{ field: 'disciplineId', message: 'Vui lòng chọn một bộ môn đang hoạt động.' }],
    );
  }
}

export async function mockCreateSportClass(
  payload: SportClassPayload,
): Promise<ApiResponse<SportClass>> {
  await delay();
  assertActiveDiscipline(payload.disciplineId);

  const now = new Date().toISOString();
  const created: SportClassRecord = {
    id: nextSportClassId++,
    name: payload.name.trim(),
    description: trimToNull(payload.description),
    disciplineId: payload.disciplineId,
    maxCapacity: payload.maxCapacity,
    isActive: payload.isActive ?? true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  sportClassesStore.push(created);
  emitChange({
    type: 'SPORT_CLASS_CHANGED',
    sportClassId: created.id,
    maxCapacity: created.maxCapacity,
  });
  return { code: 201, message: 'Sport class created', data: toSportClassDto(created) };
}

export async function mockListFutureScheduledSessions(
  sportClassId: number,
): Promise<ApiResponse<FutureClassSessionSummary[]>> {
  await delay(80);
  return {
    code: 200,
    message: 'Success',
    data: getMockFutureSessionsForClass(sportClassId),
  };
}

export async function mockListFutureScheduledSessionsByRoom(
  roomId: number,
): Promise<ApiResponse<FutureClassSessionSummary[]>> {
  await delay(80);
  return {
    code: 200,
    message: 'Success',
    data: getMockFutureSessionsForRoom(roomId),
  };
}

export async function mockUpdateSportClass(
  id: number,
  payload: SportClassPayload,
): Promise<ApiResponse<SportClass>> {
  await delay();
  const existing = sportClassesStore.find((c) => c.id === id && c.deletedAt === null);
  if (!existing) {
    throw new ApiClientError(404, `Không tìm thấy lớp học #${id}`);
  }
  assertActiveDiscipline(payload.disciplineId);

  const upcomingSessions = getMockFutureSessionsForClass(id);
  const maxBooked = upcomingSessions.reduce(
    (highest, session) => Math.max(highest, session.currentBookings),
    0,
  );
  if (payload.maxCapacity < maxBooked) {
    throw new ApiClientError(
      409,
      `Không thể giảm sĩ số tối đa xuống ${payload.maxCapacity} vì buổi học tương lai đã có ${maxBooked} học viên đặt chỗ.`,
      [
        {
          field: 'maxCapacity',
          message: `Sĩ số tối đa không được thấp hơn ${maxBooked} (số học viên đã đặt ở buổi học sắp tới).`,
        },
      ],
    );
  }

  existing.name = payload.name.trim();
  existing.description = trimToNull(payload.description);
  existing.disciplineId = payload.disciplineId;
  existing.maxCapacity = payload.maxCapacity;
  if (payload.isActive !== undefined) {
    existing.isActive = payload.isActive;
  }
  existing.updatedAt = new Date().toISOString();

  // Đồng bộ sức chứa của các buổi học tương lai trong mock store
  futureSessionsStore = futureSessionsStore.map((session) =>
    session.sportClassId === id &&
    session.status === ClassSessionStatus.SCHEDULED &&
    isUpcomingSessionVN(session.sessionDate, session.startTime)
      ? { ...session, capacity: payload.maxCapacity }
      : session,
  );

  emitChange({
    type: 'SPORT_CLASS_CHANGED',
    sportClassId: existing.id,
    maxCapacity: existing.maxCapacity,
  });

  return { code: 200, message: 'Sport class updated', data: toSportClassDto(existing) };
}

export async function mockDeleteSportClass(id: number): Promise<ApiResponse<null>> {
  await delay();
  const existing = sportClassesStore.find((c) => c.id === id && c.deletedAt === null);
  if (!existing) {
    throw new ApiClientError(404, `Không tìm thấy lớp học #${id}`);
  }
  const now = new Date().toISOString();
  existing.isActive = false;
  existing.deletedAt = now;
  existing.updatedAt = now;
  emitChange({ type: 'SPORT_CLASS_CHANGED', sportClassId: existing.id });
  return { code: 200, message: 'Sport class deleted', data: null };
}
