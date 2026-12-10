import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ClassSessionStatus } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import { classesApi } from '@/features/classes/api/classesApi';
import {
  getMockFutureSessionsForClass,
  registerMockSessionProvider,
  resetClassesMockStore,
  subscribeMockClassChanges,
  type MockClassChangeEvent,
} from '@/mocks/classesMock';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

describe('classesApi (mock mode)', () => {
  beforeEach(() => {
    resetClassesMockStore();
  });

  it('lists disciplines and supports activeOnly filtering', async () => {
    const all = await classesApi.listDisciplines(false);
    const activeOnly = await classesApi.listDisciplines(true);

    expect(all.length).toBeGreaterThan(activeOnly.length);
    expect(activeOnly.every((d) => d.isActive)).toBe(true);
  });

  it('creates, updates, enforces duplicate 409, and soft-deletes a discipline', async () => {
    const created = await classesApi.createDiscipline({
      name: 'Pickleball',
      description: 'Bộ môn đối kháng tốc độ cao',
      isActive: true,
    });
    expect(created.name).toBe('Pickleball');
    expect(created.isActive).toBe(true);

    await expect(
      classesApi.createDiscipline({ name: 'pickleball', isActive: true }),
    ).rejects.toMatchObject({
      code: 409,
    });

    const updated = await classesApi.updateDiscipline(created.id, {
      name: 'Pickleball Pro',
      description: 'Cập nhật mô tả',
      isActive: true,
    });
    expect(updated.name).toBe('Pickleball Pro');

    await classesApi.deleteDiscipline(created.id);
    const remaining = await classesApi.listDisciplines(false);
    expect(remaining.some((d) => d.id === created.id)).toBe(false);
  });

  it('creates, validates duplicate name 409, and soft-deletes a room', async () => {
    const created = await classesApi.createRoom({
      name: 'Studio B — Tầng 3',
      description: 'Phòng tập nhóm',
      capacity: 30,
      isActive: true,
    });
    expect(created.capacity).toBe(30);

    await expect(
      classesApi.createRoom({
        name: 'studio b — tầng 3',
        capacity: 15,
        isActive: true,
      }),
    ).rejects.toBeInstanceOf(ApiClientError);

    await classesApi.deleteRoom(created.id);
    const rooms = await classesApi.listRooms(false);
    expect(rooms.some((r) => r.id === created.id)).toBe(false);
  });

  it('creates a sport class for an active discipline and rejects inactive disciplines with 400', async () => {
    const created = await classesApi.createSportClass({
      name: 'Yoga Buổi Sáng',
      description: 'Khởi động nhẹ nhàng đầu ngày',
      disciplineId: 1,
      maxCapacity: 18,
      isActive: true,
    });
    expect(created.disciplineId).toBe(1);
    expect(created.disciplineName).toBe('Yoga & Pilates');

    // Discipline #6 (Zumba Dance) is inactive in seed data
    await expect(
      classesApi.createSportClass({
        name: 'Zumba Tối',
        disciplineId: 6,
        maxCapacity: 20,
        isActive: true,
      }),
    ).rejects.toMatchObject({
      code: 400,
    });

    const yogaClasses = await classesApi.listSportClasses({ disciplineId: 1, activeOnly: true });
    expect(yogaClasses.every((c) => c.disciplineId === 1 && c.isActive)).toBe(true);
    expect(yogaClasses.some((c) => c.id === created.id)).toBe(true);
  });

  it('propagates updated discipline name to existing sport classes', async () => {
    await classesApi.updateDiscipline(1, {
      name: 'Yoga & Pilates Nâng Cao',
      description: 'Cập nhật tên bộ môn',
      isActive: true,
    });

    const yogaClasses = await classesApi.listSportClasses({ disciplineId: 1 });
    expect(yogaClasses.length).toBeGreaterThan(0);
    expect(yogaClasses.every((c) => c.disciplineName === 'Yoga & Pilates Nâng Cao')).toBe(true);
  });

  it('rejects lowering maxCapacity below existing future session bookings and syncs future capacity', async () => {
    // Seed class #1 (Hatha Yoga Cơ Bản) has an upcoming session with 6 bookings
    await expect(
      classesApi.updateSportClass(1, {
        name: 'Hatha Yoga Cơ Bản',
        disciplineId: 1,
        maxCapacity: 4,
        isActive: true,
      }),
    ).rejects.toMatchObject({ code: 409 });

    const events: MockClassChangeEvent[] = [];
    const unsubscribe = subscribeMockClassChanges((event) => events.push(event));

    const updated = await classesApi.updateSportClass(1, {
      name: 'Hatha Yoga Cơ Bản',
      disciplineId: 1,
      maxCapacity: 15,
      isActive: true,
    });
    unsubscribe();

    expect(updated.maxCapacity).toBe(15);
    const futureSessions = getMockFutureSessionsForClass(1);
    expect(futureSessions.length).toBeGreaterThan(0);
    expect(futureSessions.every((session) => session.capacity === 15)).toBe(true);
    expect(events).toContainEqual({
      type: 'SPORT_CLASS_CHANGED',
      sportClassId: 1,
      maxCapacity: 15,
    });
  });

  it('uses an external session provider from Schedule/Booking mock when registered', async () => {
    registerMockSessionProvider((sportClassId) =>
      sportClassId === 2
        ? [
            {
              id: 7777,
              sportClassId: 2,
              sessionDate: '2099-01-15',
              startTime: '09:00:00',
              endTime: '10:00:00',
              capacity: 15,
              currentBookings: 9,
              status: ClassSessionStatus.SCHEDULED,
            },
          ]
        : [],
    );

    await expect(
      classesApi.updateSportClass(2, {
        name: 'Pilates Core & Sức Bền',
        disciplineId: 1,
        maxCapacity: 5,
        isActive: true,
      }),
    ).rejects.toMatchObject({ code: 409 });
  });
});
