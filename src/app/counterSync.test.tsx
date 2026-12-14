import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { mapSupportRequestDto } from '@/features/support/types';
import { supportApi } from '@/features/support/api/supportApi';
import {
  useMySupportRequests,
  useStaffSupportRequests,
  useSupportRequestDetail,
} from '@/features/support/hooks/useSupportTickets';
import { reportsApi } from '@/features/reports/api/reportsApi';
import { useManagerAnalyticsReport } from '@/features/reports/hooks/useReports';
import { usersApi } from '@/features/users/api/usersApi';
import { useAuditLogs, useUsersList } from '@/features/users/hooks/useUsers';

vi.hoisted(() => vi.stubEnv('VITE_USE_MOCK', 'true'));
afterEach(() => vi.restoreAllMocks());

it('Manager mở lại màn hình sau thao tác ở quầy phải tải lại dữ liệu trong vòng 60 giây', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: 60_000, retry: false } },
  });
  const reports = vi.spyOn(reportsApi, 'getOverview');
  const users = vi.spyOn(usersApi, 'list');
  const logs = vi.spyOn(usersApi, 'getAuditLogs');
  const mount = () =>
    renderHook(
      () => [
        useManagerAnalyticsReport('this_month'),
        useUsersList({ page: 0, size: 10 }),
        useAuditLogs({ page: 0, size: 10 }),
      ],
      {
        wrapper: ({ children }) => (
          <QueryClientProvider client={client}>{children}</QueryClientProvider>
        ),
      },
    );
  const first = mount();
  await waitFor(() => expect(first.result.current.every((q) => q.isSuccess)).toBe(true));
  first.unmount();
  const second = mount();
  await waitFor(() =>
    expect(second.result.current.every((q) => q.isSuccess && !q.isFetching)).toBe(true),
  );
  expect([reports, users, logs].map((spy) => spy.mock.calls.length)).toEqual([2, 2, 2]);
  second.unmount();
  client.clear();
});

it('Support đọc lại danh sách hai vai trò và chi tiết khi quay lại sau thay đổi ở phiên khác', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: 60_000, retry: false } },
  });
  const mine = vi.spyOn(supportApi, 'listMyRequests').mockResolvedValue([]);
  const staff = vi.spyOn(supportApi, 'listStaffRequests').mockResolvedValue([]);
  const ticket = mapSupportRequestDto({
    id: 12,
    memberId: 4,
    memberName: 'A',
    subject: 'Lịch tập',
    description: 'Kiểm tra lịch tập',
    category: 'OTHER',
    priority: 'LOW',
    status: 'OPEN',
    resolution: null,
    assignedStaffId: null,
    assignedStaffName: null,
    handledById: null,
    createdAt: '2026-12-13T00:00:00Z',
    updatedAt: '2026-12-13T00:00:00Z',
  });
  const detail = vi
    .spyOn(supportApi, 'getRequestById')
    .mockResolvedValueOnce(ticket)
    .mockResolvedValue({ ...ticket, status: 'CLOSED' });
  const mount = () =>
    renderHook(
      () => [useMySupportRequests(), useStaffSupportRequests({}), useSupportRequestDetail(12)],
      {
        wrapper: ({ children }) => (
          <QueryClientProvider client={client}>{children}</QueryClientProvider>
        ),
      },
    );
  for (const count of [1, 2]) {
    const view = mount();
    await waitFor(() => expect(view.result.current.every((q) => !q.isFetching)).toBe(true));
    expect([mine, staff, detail].map((spy) => spy.mock.calls.length)).toEqual([
      count,
      count,
      count,
    ]);
    expect(view.result.current[2].data).toMatchObject({ status: count === 1 ? 'OPEN' : 'CLOSED' });
    view.unmount();
  }
  client.clear();
});
