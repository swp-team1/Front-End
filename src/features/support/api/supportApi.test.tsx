import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { AccountStatus, SupportRequestStatus, UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { ApiClientError } from '@/shared/types/api';
import { router } from '@/app/router';
import { useAuthStore } from '@/features/auth/store/authStore';
import { supportApi } from '@/features/support/api/supportApi';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

function RealModeRoutes() {
  return useRoutes(router.routes);
}

function setRealSession(role: UserRole) {
  useAuthStore.getState().setSession({
    accessToken: 'real-access',
    refreshToken: 'real-refresh',
    tokenType: 'Bearer',
    expiresInSeconds: 900,
    user: {
      id: 10,
      email: `${role.toLowerCase()}@sportcenter.vn`,
      fullName: `User ${role}`,
      role,
      accountStatus: AccountStatus.ACTIVE,
    },
  });
}

describe('support real API isolation (VITE_USE_MOCK=false)', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
  });

  it('từ chối toàn bộ lời gọi supportApi (list/create/update) bằng mã 501 khi chạy API thật', async () => {
    const listErr = await supportApi.list({ status: 'ALL' }).catch((e: unknown) => e);
    expect(listErr).toBeInstanceOf(ApiClientError);
    expect((listErr as ApiClientError).code).toBe(501);

    const createErr = await supportApi
      .create({
        memberCode: '#MB1024',
        memberName: 'Nguyễn Văn A',
        category: 'OTHER',
        priority: 'LOW',
        assignedStaff: 'Thu Linh (Lễ tân)',
        description: 'Kiểm tra cô lập API thật',
        status: SupportRequestStatus.OPEN,
      })
      .catch((e: unknown) => e);
    expect(createErr).toBeInstanceOf(ApiClientError);
    expect((createErr as ApiClientError).code).toBe(501);

    const updateErr = await supportApi
      .update({
        id: 2047,
        memberCode: '#MB1089',
        memberName: 'Trần Thị Minh',
        category: 'LOCKER_ISSUE',
        priority: 'MEDIUM',
        assignedStaff: 'Minh Quân (Kỹ thuật cơ sở)',
        description: 'Mô tả',
        resolutionNote: 'Kết quả',
        status: SupportRequestStatus.RESOLVED,
      })
      .catch((e: unknown) => e);
    expect(updateErr).toBeInstanceOf(ApiClientError);
    expect((updateErr as ApiClientError).code).toBe(501);
  });

  it.each([UserRole.RECEPTIONIST, UserRole.MANAGER, UserRole.MEMBER])(
    'hiển thị màn hình chưa tích hợp API thật ở /support cho %s và không render dữ liệu mock',
    async (role) => {
      setRealSession(role);
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      render(
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={[ROUTES.SUPPORT]}>
            <RealModeRoutes />
          </MemoryRouter>
        </QueryClientProvider>,
      );

      expect(
        await screen.findByRole('heading', { name: 'Tiếp nhận yêu cầu hỗ trợ' }),
      ).toBeInTheDocument();
      expect(screen.getByText('Chế độ API thật chưa tích hợp yêu cầu hỗ trợ.')).toBeInTheDocument();
      expect(screen.queryByText('#TK-2048')).toBeNull();
      expect(screen.queryByRole('button', { name: /Tạo yêu cầu mới/i })).toBeNull();
    },
  );

  it('chặn COACH truy cập /support bằng 403 trong chế độ API thật', async () => {
    setRealSession(UserRole.COACH);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[ROUTES.SUPPORT]}>
          <RealModeRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByRole('heading', { name: /403/ })).toBeInTheDocument();
  });
});
