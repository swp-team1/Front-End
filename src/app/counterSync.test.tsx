import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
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
