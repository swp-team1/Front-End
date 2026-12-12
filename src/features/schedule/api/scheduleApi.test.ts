import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AxiosResponse } from 'axios';
import { AttendanceStatus, BookingStatus, ClassSessionStatus } from '@/shared/constants/enums';
import { httpClient } from '@/shared/api/httpClient';
import {
  addDaysToDateKey,
  ensureTimeWithSeconds,
  formatWeekRangeLabel,
  getMondayOfDateKey,
  getWeekDateKeys,
} from '@/features/schedule/constants';
import { scheduleApi } from '@/features/schedule/api/scheduleApi';
import type { ClassScheduleRule, ClassSession } from '@/features/schedule/types';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

function okResponse<T>(
  data: T,
  code = 200,
): AxiosResponse<{ code: number; message: string; data: T }> {
  return {
    data: { code, message: 'Success', data },
    status: code,
    statusText: 'OK',
    headers: {},
    config: {} as AxiosResponse['config'],
  };
}

const SAMPLE_RULE: ClassScheduleRule = {
  id: 5,
  sportClassId: 10,
  sportClassName: 'Morning Vinyasa Yoga',
  dayOfWeek: 'MONDAY',
  startTime: '07:00:00',
  endTime: '08:00:00',
  effectiveFrom: '2026-02-01',
  effectiveUntil: '2026-06-30',
  coachId: 3,
  coachName: 'Nguyen Van Coach',
  roomId: 1,
  roomName: 'Studio A',
  isActive: true,
  createdAt: '2026-01-20T08:00:00Z',
  updatedAt: '2026-01-20T08:00:00Z',
};

const SAMPLE_SESSION: ClassSession = {
  id: 101,
  sportClassId: 10,
  sportClassName: 'Morning Vinyasa Yoga',
  disciplineId: 1,
  disciplineName: 'Yoga',
  scheduleRuleId: 5,
  coachId: 3,
  coachName: 'Nguyen Van Coach',
  substituteCoachId: null,
  substituteCoachName: null,
  roomId: 1,
  roomName: 'Studio A',
  sessionDate: '2026-02-02',
  startTime: '07:00:00',
  endTime: '08:00:00',
  capacity: 20,
  currentBookings: 5,
  availableSpots: 15,
  status: ClassSessionStatus.SCHEDULED,
  createdAt: '2026-01-20T08:05:00Z',
  updatedAt: '2026-01-20T08:05:00Z',
};

describe('schedule date/time helpers (timezone-safe)', () => {
  it('tính đúng Thứ 2 đầu tuần, 7 ngày trong tuần và nhãn khoảng tuần', () => {
    // 2026-02-04 là Thứ 4 → Thứ 2 là 2026-02-02
    expect(getMondayOfDateKey('2026-02-04')).toBe('2026-02-02');
    // 2026-02-08 là Chủ nhật → Thứ 2 là 2026-02-02
    expect(getMondayOfDateKey('2026-02-08')).toBe('2026-02-02');
    expect(addDaysToDateKey('2026-02-02', 6)).toBe('2026-02-08');
    expect(getWeekDateKeys('2026-02-02')).toEqual([
      '2026-02-02',
      '2026-02-03',
      '2026-02-04',
      '2026-02-05',
      '2026-02-06',
      '2026-02-07',
      '2026-02-08',
    ]);
    expect(formatWeekRangeLabel('2026-02-02')).toBe('02/02 – 08/02/2026');
    expect(ensureTimeWithSeconds('07:00')).toBe('07:00:00');
    expect(ensureTimeWithSeconds('07:00:00')).toBe('07:00:00');
  });
});

describe('scheduleApi real endpoints (VITE_USE_MOCK=false)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('gọi đúng 4 endpoint của ClassScheduleRuleController (§8)', async () => {
    const getSpy = vi.spyOn(httpClient, 'get').mockResolvedValue(okResponse([SAMPLE_RULE]));
    const postSpy = vi
      .spyOn(httpClient, 'post')
      .mockResolvedValueOnce(okResponse(SAMPLE_RULE, 201))
      .mockResolvedValueOnce(okResponse([SAMPLE_SESSION], 201));
    const deleteSpy = vi.spyOn(httpClient, 'delete').mockResolvedValue(okResponse(null));

    const rules = await scheduleApi.listScheduleRules(10);
    expect(rules).toHaveLength(1);
    expect(getSpy).toHaveBeenCalledWith('/api/v1/class-schedule-rules', {
      params: { sportClassId: 10 },
      signal: undefined,
    });

    await scheduleApi.createScheduleRule({
      sportClassId: 10,
      dayOfWeek: 'MONDAY',
      startTime: '07:00',
      endTime: '08:00',
      effectiveFrom: '2026-02-01',
      effectiveUntil: '2026-06-30',
      coachId: 3,
      roomId: 1,
      isActive: true,
    });
    expect(postSpy).toHaveBeenNthCalledWith(1, '/api/v1/class-schedule-rules', {
      sportClassId: 10,
      dayOfWeek: 'MONDAY',
      startTime: '07:00:00',
      endTime: '08:00:00',
      effectiveFrom: '2026-02-01',
      effectiveUntil: '2026-06-30',
      coachId: 3,
      roomId: 1,
      isActive: true,
    });

    const generated = await scheduleApi.generateSessionsFromRule({
      ruleId: 5,
      fromDate: '2026-02-01',
      toDate: '2026-02-28',
    });
    expect(generated).toHaveLength(1);
    expect(postSpy).toHaveBeenNthCalledWith(2, '/api/v1/class-schedule-rules/5/generate', undefined, {
      params: { fromDate: '2026-02-01', toDate: '2026-02-28' },
    });

    await scheduleApi.deleteScheduleRule(5);
    expect(deleteSpy).toHaveBeenCalledWith('/api/v1/class-schedule-rules/5');
  });

  it('gọi đúng 6 endpoint của ClassSessionController (§9)', async () => {
    const getSpy = vi
      .spyOn(httpClient, 'get')
      .mockResolvedValueOnce(okResponse([SAMPLE_SESSION]))
      .mockResolvedValueOnce(okResponse([SAMPLE_SESSION]))
      .mockResolvedValueOnce(okResponse(SAMPLE_SESSION));
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValue(okResponse(SAMPLE_SESSION, 201));
    const putSpy = vi.spyOn(httpClient, 'put').mockResolvedValue(okResponse(SAMPLE_SESSION));
    const deleteSpy = vi.spyOn(httpClient, 'delete').mockResolvedValue(okResponse(null));

    await scheduleApi.listClassSessions({
      startDate: '2026-02-01',
      endDate: '2026-02-28',
      disciplineId: 1,
      status: ClassSessionStatus.SCHEDULED,
    });
    expect(getSpy).toHaveBeenNthCalledWith(1, '/api/v1/class-sessions', {
      params: {
        startDate: '2026-02-01',
        endDate: '2026-02-28',
        disciplineId: 1,
        status: 'SCHEDULED',
      },
      signal: undefined,
    });

    await scheduleApi.listWeeklyClassSessions({ weekStart: '2026-02-02', roomId: 1 });
    expect(getSpy).toHaveBeenNthCalledWith(2, '/api/v1/class-sessions/weekly', {
      params: { weekStart: '2026-02-02', roomId: 1 },
      signal: undefined,
    });

    const detail = await scheduleApi.getClassSessionById(101);
    expect(detail.id).toBe(101);
    expect(getSpy).toHaveBeenNthCalledWith(3, '/api/v1/class-sessions/101', { signal: undefined });

    const payload = {
      sportClassId: 10,
      coachId: 3,
      substituteCoachId: 4,
      roomId: 2,
      sessionDate: '2026-02-04',
      startTime: '09:30',
      endTime: '10:30',
      capacity: 22,
      status: ClassSessionStatus.SCHEDULED,
    };

    await scheduleApi.createClassSession(payload);
    expect(postSpy).toHaveBeenCalledWith('/api/v1/class-sessions', {
      ...payload,
      startTime: '09:30:00',
      endTime: '10:30:00',
    });

    await scheduleApi.updateClassSession(101, payload);
    expect(putSpy).toHaveBeenCalledWith('/api/v1/class-sessions/101', {
      ...payload,
      startTime: '09:30:00',
      endTime: '10:30:00',
    });

    await scheduleApi.deleteClassSession(101);
    expect(deleteSpy).toHaveBeenCalledWith('/api/v1/class-sessions/101');
  });

  it('gọi đúng endpoint GET /api/v1/class-sessions/{id}/students (FR-26)', async () => {
    const sampleStudents = [
      {
        bookingId: 9011,
        memberId: 103,
        memberName: 'Lê Ngọc Anh',
        memberEmail: 'ngoc.anh@sportcore.vn',
        memberPhone: '0912555129',
        bookingStatus: BookingStatus.CONFIRMED,
        bookedAt: '2026-12-01T04:00:00Z',
        attendanceStatus: AttendanceStatus.PRESENT,
        checkedAt: '2026-12-01T10:55:00Z',
      },
    ];
    const getSpy = vi.spyOn(httpClient, 'get').mockResolvedValueOnce(okResponse(sampleStudents));

    const students = await scheduleApi.listSessionStudents(101);
    expect(students).toEqual(sampleStudents);
    expect(getSpy).toHaveBeenCalledWith('/api/v1/class-sessions/101/students', {
      signal: undefined,
    });
  });
});
