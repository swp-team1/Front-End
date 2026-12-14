import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { attendanceApi } from '@/features/attendance/api/attendanceApi';
import { useMarkAttendance } from '@/features/attendance/hooks/useAttendance';
import { SCHEDULE_QUERY_KEYS } from '@/features/schedule/hooks/useSchedule';
import { AttendanceStatus } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';

afterEach(() => vi.restoreAllMocks());

it.each([200, 409])('làm mới đúng roster sau khi ghi điểm danh trả %i', async (code) => {
  const client = new QueryClient();
  const roster = SCHEDULE_QUERY_KEYS.sessionStudents(12);
  const other = SCHEDULE_QUERY_KEYS.sessionStudents(13);
  const attendance = ['attendance', 'students', 12];
  for (const key of [roster, other, attendance]) client.setQueryData(key, []);
  const input = { classSessionId: 12, memberId: 9, status: AttendanceStatus.PRESENT };
  const mark = vi.spyOn(attendanceApi, 'mark');
  if (code === 409) mark.mockRejectedValue(new ApiClientError(409, 'Already recorded'));
  else
    mark.mockResolvedValue({
      ...input,
      id: 1,
      memberName: 'An',
      sessionDate: '2026-12-12',
      startTime: '08:00:00',
      checkedAt: '2026-12-12T01:00:00Z',
    });
  const { result } = renderHook(() => useMarkAttendance(), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  await act(async () => {
    const pending = result.current.mutateAsync(input);
    if (code === 409) await expect(pending).rejects.toMatchObject({ code: 409 });
    else await expect(pending).resolves.toMatchObject(input);
  });
  expect(client.getQueryState(attendance)?.isInvalidated).toBe(true);
  expect(client.getQueryState(roster)?.isInvalidated).toBe(true);
  expect(client.getQueryState(other)?.isInvalidated).toBe(false);
  client.clear();
});
