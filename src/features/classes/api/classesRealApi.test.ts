import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ClassSessionStatus } from '@/shared/constants/enums';
import { httpClient } from '@/shared/api/httpClient';
import { toDateKeyVN } from '@/shared/utils/format';
import { classesApi } from '@/features/classes/api/classesApi';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

describe('classesApi (Real API mode)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('gọi đúng endpoint BE cho CRUD Bộ môn (/api/v1/disciplines)', async () => {
    const sampleDiscipline = {
      id: 10,
      name: 'Pickleball',
      description: 'Môn thể thao đối kháng',
      isActive: true,
      createdAt: '2026-03-01T00:00:00Z',
      updatedAt: '2026-03-01T00:00:00Z',
    };

    const getSpy = vi.spyOn(httpClient, 'get').mockImplementation(async (url) => {
      if (url === '/api/v1/disciplines/10') {
        return { data: { code: 200, message: 'OK', data: sampleDiscipline } };
      }
      return { data: { code: 200, message: 'OK', data: [sampleDiscipline] } };
    });
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValue({
      data: { code: 201, message: 'Created', data: sampleDiscipline },
    });
    const putSpy = vi.spyOn(httpClient, 'put').mockResolvedValue({
      data: { code: 200, message: 'Updated', data: sampleDiscipline },
    });
    const deleteSpy = vi.spyOn(httpClient, 'delete').mockResolvedValue({
      data: { code: 200, message: 'Deleted', data: null },
    });

    await classesApi.listDisciplines(true);
    expect(getSpy).toHaveBeenCalledWith('/api/v1/disciplines', { params: { activeOnly: true } });

    await classesApi.getDiscipline(10);
    expect(getSpy).toHaveBeenCalledWith('/api/v1/disciplines/10');

    await classesApi.createDiscipline({ name: '  Pickleball  ', description: '   ' });
    expect(postSpy).toHaveBeenCalledWith('/api/v1/disciplines', {
      name: 'Pickleball',
      description: null,
      isActive: true,
    });

    await classesApi.updateDiscipline(10, {
      name: 'Pickleball Pro',
      description: '  Nâng cao  ',
      isActive: false,
    });
    expect(putSpy).toHaveBeenCalledWith('/api/v1/disciplines/10', {
      name: 'Pickleball Pro',
      description: 'Nâng cao',
      isActive: false,
    });

    await classesApi.deleteDiscipline(10);
    expect(deleteSpy).toHaveBeenCalledWith('/api/v1/disciplines/10');
  });

  it('gọi đúng endpoint BE cho CRUD Phòng tập (/api/v1/rooms)', async () => {
    const sampleRoom = {
      id: 20,
      name: 'Studio B',
      description: 'Tầng 3',
      capacity: 25,
      isActive: true,
      createdAt: '2026-03-01T00:00:00Z',
      updatedAt: '2026-03-01T00:00:00Z',
    };

    const getSpy = vi.spyOn(httpClient, 'get').mockImplementation(async (url) => {
      if (url === '/api/v1/rooms/20') {
        return { data: { code: 200, message: 'OK', data: sampleRoom } };
      }
      return { data: { code: 200, message: 'OK', data: [sampleRoom] } };
    });
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValue({
      data: { code: 201, message: 'Created', data: sampleRoom },
    });
    const putSpy = vi.spyOn(httpClient, 'put').mockResolvedValue({
      data: { code: 200, message: 'Updated', data: sampleRoom },
    });
    const deleteSpy = vi.spyOn(httpClient, 'delete').mockResolvedValue({
      data: { code: 200, message: 'Deleted', data: null },
    });

    await classesApi.listRooms(false);
    expect(getSpy).toHaveBeenCalledWith('/api/v1/rooms', { params: { activeOnly: false } });

    await classesApi.getRoom(20);
    expect(getSpy).toHaveBeenCalledWith('/api/v1/rooms/20');

    await classesApi.createRoom({ name: ' Studio B ', description: '', capacity: 25 });
    expect(postSpy).toHaveBeenCalledWith('/api/v1/rooms', {
      name: 'Studio B',
      description: null,
      capacity: 25,
      isActive: true,
    });

    await classesApi.updateRoom(20, {
      name: 'Studio B2',
      description: 'Tầng 3',
      capacity: 30,
      isActive: true,
    });
    expect(putSpy).toHaveBeenCalledWith('/api/v1/rooms/20', {
      name: 'Studio B2',
      description: 'Tầng 3',
      capacity: 30,
      isActive: true,
    });

    await classesApi.deleteRoom(20);
    expect(deleteSpy).toHaveBeenCalledWith('/api/v1/rooms/20');
  });

  it('gọi đúng endpoint BE cho CRUD Lớp học (/api/v1/sport-classes)', async () => {
    const sampleClass = {
      id: 30,
      name: 'Yoga Sáng',
      description: 'Dành cho người mới',
      disciplineId: 10,
      disciplineName: 'Yoga',
      maxCapacity: 20,
      isActive: true,
      createdAt: '2026-03-01T00:00:00Z',
      updatedAt: '2026-03-01T00:00:00Z',
    };

    const getSpy = vi.spyOn(httpClient, 'get').mockImplementation(async (url) => {
      if (url === '/api/v1/sport-classes/30') {
        return { data: { code: 200, message: 'OK', data: sampleClass } };
      }
      return { data: { code: 200, message: 'OK', data: [sampleClass] } };
    });
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValue({
      data: { code: 201, message: 'Created', data: sampleClass },
    });
    const putSpy = vi.spyOn(httpClient, 'put').mockResolvedValue({
      data: { code: 200, message: 'Updated', data: sampleClass },
    });
    const deleteSpy = vi.spyOn(httpClient, 'delete').mockResolvedValue({
      data: { code: 200, message: 'Deleted', data: null },
    });

    await classesApi.listSportClasses();
    expect(getSpy).toHaveBeenCalledWith('/api/v1/sport-classes', {
      params: { activeOnly: false },
    });

    await classesApi.listSportClasses({ disciplineId: 10, activeOnly: true });
    expect(getSpy).toHaveBeenCalledWith('/api/v1/sport-classes', {
      params: { activeOnly: true, disciplineId: 10 },
    });

    await classesApi.getSportClass(30);
    expect(getSpy).toHaveBeenCalledWith('/api/v1/sport-classes/30');

    await classesApi.createSportClass({
      name: ' Yoga Sáng ',
      description: '   ',
      disciplineId: 10,
      maxCapacity: 20,
    });
    expect(postSpy).toHaveBeenCalledWith('/api/v1/sport-classes', {
      name: 'Yoga Sáng',
      description: null,
      disciplineId: 10,
      maxCapacity: 20,
      isActive: true,
    });

    await classesApi.updateSportClass(30, {
      name: 'Yoga Sáng Nâng Cao',
      description: 'Cập nhật',
      disciplineId: 10,
      maxCapacity: 24,
      isActive: false,
    });
    expect(putSpy).toHaveBeenCalledWith('/api/v1/sport-classes/30', {
      name: 'Yoga Sáng Nâng Cao',
      description: 'Cập nhật',
      disciplineId: 10,
      maxCapacity: 24,
      isActive: false,
    });

    await classesApi.deleteSportClass(30);
    expect(deleteSpy).toHaveBeenCalledWith('/api/v1/sport-classes/30');
  });

  it('gọi GET /api/v1/class-sessions để kiểm tra buổi học tương lai và lọc bỏ buổi đã qua', async () => {
    const getSpy = vi.spyOn(httpClient, 'get').mockResolvedValue({
      data: {
        code: 200,
        message: 'OK',
        data: [
          {
            id: 1001,
            sportClassId: 30,
            sessionDate: '2099-05-01',
            startTime: '08:00:00',
            endTime: '09:00:00',
            capacity: 20,
            currentBookings: 5,
            status: ClassSessionStatus.SCHEDULED,
          },
          {
            id: 1002,
            sportClassId: 30,
            sessionDate: '2020-01-01',
            startTime: '08:00:00',
            endTime: '09:00:00',
            capacity: 20,
            currentBookings: 12,
            status: ClassSessionStatus.SCHEDULED,
          },
        ],
      },
    });

    const upcoming = await classesApi.listFutureScheduledSessions(30);

    expect(getSpy).toHaveBeenCalledWith('/api/v1/class-sessions', {
      params: {
        sportClassId: 30,
        startDate: toDateKeyVN(),
        status: ClassSessionStatus.SCHEDULED,
      },
    });
    expect(upcoming).toHaveLength(1);
    expect(upcoming[0].id).toBe(1001);
    expect(upcoming[0].currentBookings).toBe(5);
  });
});
