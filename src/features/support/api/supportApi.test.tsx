import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import type { AxiosResponse } from 'axios';
import { AccountStatus, SupportRequestStatus, UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { httpClient } from '@/shared/api/httpClient';
import { ApiClientError } from '@/shared/types/api';
import { router } from '@/app/router';
import { useAuthStore } from '@/features/auth/store/authStore';
import { supportApi } from '@/features/support/api/supportApi';
import type { SupportRequestResponseDto } from '@/features/support/types';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

function RealModeRoutes() {
  return useRoutes(router.routes);
}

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

function setRealSession(role: UserRole, id = 10) {
  useAuthStore.getState().setSession({
    accessToken: 'real-access',
    refreshToken: 'real-refresh',
    tokenType: 'Bearer',
    expiresInSeconds: 900,
    user: {
      id,
      email: `${role.toLowerCase()}@sportcenter.vn`,
      fullName: `User ${role}`,
      role,
      accountStatus: AccountStatus.ACTIVE,
    },
  });
}

const SAMPLE_OPEN_DTO: SupportRequestResponseDto = {
  id: 301,
  memberId: 12,
  memberName: 'Nguyễn Văn A',
  subject: 'Không thể đặt lịch lớp Yoga',
  description: 'Hệ thống báo lỗi khi tôi chọn buổi học sáng thứ 2.',
  category: 'BOOKING',
  priority: 'HIGH',
  status: SupportRequestStatus.OPEN,
  resolution: null,
  handledById: null,
  assignedStaffId: null,
  assignedStaffName: null,
  createdAt: '2026-04-01T11:00:00Z',
  updatedAt: '2026-04-01T11:00:00Z',
};

const SAMPLE_IN_PROGRESS_DTO: SupportRequestResponseDto = {
  ...SAMPLE_OPEN_DTO,
  id: 302,
  subject: 'Kiểm tra gói tập bị trừ sai buổi',
  category: 'CUSTOM_BE_CATEGORY',
  priority: 'MEDIUM',
  status: SupportRequestStatus.IN_PROGRESS,
  assignedStaffId: 5,
  assignedStaffName: 'Lê Lễ Tân',
};

describe('support real API integration (VITE_USE_MOCK=false)', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('cô lập hoàn toàn các method mock (list/create/update) với mã 501 khi chạy API thật', async () => {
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

  it('gọi đúng URL, params và payload cho đủ 7 endpoint /api/v1/support-requests/**', async () => {
    const getSpy = vi.spyOn(httpClient, 'get').mockImplementation(async (url) => {
      if (url === '/api/v1/support-requests/me') return okResponse([SAMPLE_OPEN_DTO]);
      if (url === '/api/v1/support-requests') return okResponse([SAMPLE_OPEN_DTO]);
      if (url === '/api/v1/support-requests/301') return okResponse(SAMPLE_OPEN_DTO);
      throw new Error(`Unexpected GET ${url}`);
    });
    const postSpy = vi.spyOn(httpClient, 'post').mockResolvedValue(okResponse(SAMPLE_OPEN_DTO, 201));
    const patchSpy = vi.spyOn(httpClient, 'patch').mockResolvedValue(
      okResponse({
        ...SAMPLE_OPEN_DTO,
        status: SupportRequestStatus.RESOLVED,
        resolution: 'Đã xử lý xong',
        assignedStaffId: 5,
        assignedStaffName: 'Lê Lễ Tân',
      }),
    );

    const createPayload = {
      subject: 'Không thể đặt lịch lớp Yoga',
      description: 'Hệ thống báo lỗi khi tôi chọn buổi học sáng thứ 2.',
      category: 'BOOKING',
      priority: 'HIGH',
    };

    const createdMine = await supportApi.createMyRequest(createPayload);
    expect(createdMine.ticketCode).toBe('#TK-301');
    expect(postSpy).toHaveBeenCalledWith('/api/v1/support-requests', createPayload);

    const createdForMember = await supportApi.createForMember(12, createPayload);
    expect(createdForMember.memberCode).toBe('#MB12');
    expect(postSpy).toHaveBeenCalledWith('/api/v1/support-requests/members/12', createPayload);

    await supportApi.listMyRequests();
    expect(getSpy).toHaveBeenCalledWith('/api/v1/support-requests/me', { signal: undefined });

    await supportApi.listStaffRequests({
      status: SupportRequestStatus.OPEN,
      category: 'BOOKING',
      priority: 'HIGH',
    });
    expect(getSpy).toHaveBeenCalledWith('/api/v1/support-requests', {
      params: { status: 'OPEN', category: 'BOOKING', priority: 'HIGH' },
      signal: undefined,
    });

    await supportApi.getRequestById(301);
    expect(getSpy).toHaveBeenCalledWith('/api/v1/support-requests/301', { signal: undefined });

    await supportApi.assignRequest(301);
    expect(patchSpy).toHaveBeenCalledWith('/api/v1/support-requests/301/assign', undefined, {
      params: undefined,
    });

    await supportApi.assignRequest(301, 5);
    expect(patchSpy).toHaveBeenCalledWith('/api/v1/support-requests/301/assign', undefined, {
      params: { staffId: 5 },
    });

    await supportApi.updateRequestStatus(301, {
      status: SupportRequestStatus.RESOLVED,
      resolution: 'Đã xử lý xong',
      assignedStaffId: 5,
    });
    expect(patchSpy).toHaveBeenCalledWith('/api/v1/support-requests/301/status', {
      status: SupportRequestStatus.RESOLVED,
      resolution: 'Đã xử lý xong',
      assignedStaffId: 5,
    });
  });

  it('RECEPTIONIST & MANAGER xem danh sách thật, nhận xử lý (/assign), cập nhật trạng thái (/status) và tạo hộ học viên (/members/{id})', async () => {
    setRealSession(UserRole.MANAGER, 5);
    const user = userEvent.setup();

    const tickets: SupportRequestResponseDto[] = [SAMPLE_OPEN_DTO, SAMPLE_IN_PROGRESS_DTO];

    vi.spyOn(httpClient, 'get').mockImplementation(async (url, config) => {
      if (url === '/api/v1/support-requests') {
        return okResponse([...tickets]);
      }
      if (url === '/api/v1/support-requests/301') {
        return okResponse(tickets.find((t) => t.id === 301)!);
      }
      if (url === '/api/v1/support-requests/302') {
        return okResponse(tickets.find((t) => t.id === 302)!);
      }
      if (url === '/api/v1/users') {
        const role = (config?.params as Record<string, string>)?.role;
        if (role === UserRole.MEMBER) {
          return okResponse({
            items: [
              {
                id: 12,
                fullName: 'Nguyễn Văn A',
                email: 'member12@example.com',
                phone: '0901234567',
                role: UserRole.MEMBER,
                accountStatus: AccountStatus.ACTIVE,
              },
            ],
            page: 0,
            size: 20,
            totalElements: 1,
            totalPages: 1,
            last: true,
          });
        }
        return okResponse({
          items: [
            {
              id: 5,
              fullName: 'Lê Lễ Tân',
              email: 'staff5@example.com',
              phone: null,
              role: UserRole.RECEPTIONIST,
              accountStatus: AccountStatus.ACTIVE,
            },
          ],
          page: 0,
          size: 50,
          totalElements: 1,
          totalPages: 1,
          last: true,
        });
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    const patchSpy = vi.spyOn(httpClient, 'patch').mockImplementation(async (url, body) => {
      if (url === '/api/v1/support-requests/301/assign') {
        tickets[0] = {
          ...tickets[0],
          assignedStaffId: 5,
          assignedStaffName: 'Lê Lễ Tân',
          updatedAt: '2026-04-01T11:10:00Z',
        };
        return okResponse(tickets[0]);
      }
      if (url === '/api/v1/support-requests/302/status') {
        const payload = body as {
          status: SupportRequestStatus;
          resolution?: string | null;
          assignedStaffId?: number | null;
        };
        tickets[1] = {
          ...tickets[1],
          status: payload.status,
          resolution: payload.resolution ?? null,
          assignedStaffId: payload.assignedStaffId ?? null,
          updatedAt: '2026-04-01T11:20:00Z',
        };
        return okResponse(tickets[1]);
      }
      throw new Error(`Unexpected PATCH ${url}`);
    });

    const postSpy = vi.spyOn(httpClient, 'post').mockImplementation(async (url, body) => {
      if (url === '/api/v1/support-requests/members/12') {
        const payload = body as {
          subject: string;
          description: string;
          category: string;
          priority: string;
        };
        const created: SupportRequestResponseDto = {
          id: 303,
          memberId: 12,
          memberName: 'Nguyễn Văn A',
          subject: payload.subject,
          description: payload.description,
          category: payload.category,
          priority: payload.priority,
          status: SupportRequestStatus.OPEN,
          resolution: null,
          handledById: null,
          assignedStaffId: null,
          assignedStaffName: null,
          createdAt: '2026-04-01T12:00:00Z',
          updatedAt: '2026-04-01T12:00:00Z',
        };
        tickets.unshift(created);
        return okResponse(created, 201);
      }
      throw new Error(`Unexpected POST ${url}`);
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[ROUTES.SUPPORT]}>
          <RealModeRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Quản lý yêu cầu hỗ trợ' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('#TK-301')).toBeInTheDocument();
    // Category lạ từ BE (CUSTOM_BE_CATEGORY) hiển thị an toàn không crash
    expect(screen.getByText('CUSTOM_BE_CATEGORY')).toBeInTheDocument();

    // Nhận xử lý phiếu #TK-301 (PATCH /301/assign không truyền staffId)
    await user.click(screen.getByRole('button', { name: /Nhận xử lý/i }));
    expect(await screen.findByText('Đã nhận xử lý phiếu #TK-301.')).toBeInTheDocument();
    expect(patchSpy).toHaveBeenCalledWith('/api/v1/support-requests/301/assign', undefined, {
      params: undefined,
    });

    // Chọn phiếu #TK-302 (IN_PROGRESS) → AC-62 yêu cầu nhập kết quả khi chuyển RESOLVED
    await user.click(screen.getByText('#TK-302'));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Phiếu #TK-302' })).toBeInTheDocument();
    });
    const statusGroup = screen.getByRole('group', { name: 'Trạng thái phiếu hỗ trợ' });
    await user.click(within(statusGroup).getByRole('button', { name: 'Đã giải quyết' }));
    await user.click(screen.getByRole('button', { name: /Lưu & Cập nhật/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Vui lòng nhập kết quả xử lý trước khi chuyển sang trạng thái Đã giải quyết.',
    );

    await user.type(screen.getByLabelText('Kết quả xử lý'), 'Đã cộng lại 1 buổi tập cho học viên.');
    await user.click(screen.getByRole('button', { name: /Lưu & Cập nhật/i }));
    expect(await screen.findByText('Đã lưu cập nhật cho phiếu #TK-302.')).toBeInTheDocument();
    expect(patchSpy).toHaveBeenCalledWith('/api/v1/support-requests/302/status', {
      status: SupportRequestStatus.RESOLVED,
      resolution: 'Đã cộng lại 1 buổi tập cho học viên.',
      assignedStaffId: 5,
    });

    // Tạo phiếu hộ học viên #12
    await user.click(screen.getByRole('button', { name: /Tạo yêu cầu mới/i }));
    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Nguyễn Văn A/i })).toBeInTheDocument();
    });
    await user.selectOptions(screen.getByRole('combobox', { name: /Thành viên/i }), '12');
    await user.type(screen.getByLabelText(/Tiêu đề yêu cầu/i), 'Cấp lại thẻ từ ra vào');
    await user.type(screen.getByLabelText(/Mô tả chi tiết/i), 'Học viên làm mất thẻ tại phòng gym.');
    await user.click(screen.getByRole('button', { name: 'Tạo yêu cầu' }));

    expect(await screen.findByText('Đã tạo phiếu #TK-303 thành công.')).toBeInTheDocument();
    expect(postSpy).toHaveBeenCalledWith('/api/v1/support-requests/members/12', {
      subject: 'Cấp lại thẻ từ ra vào',
      description: 'Học viên làm mất thẻ tại phòng gym.',
      category: 'BOOKING',
      priority: 'MEDIUM',
    });
  });

  it('MEMBER xem danh sách cá nhân (/me) và tự gửi yêu cầu mới (POST /support-requests), không thấy nút xử lý của lễ tân', async () => {
    setRealSession(UserRole.MEMBER, 12);
    const user = userEvent.setup();
    const myTickets: SupportRequestResponseDto[] = [SAMPLE_OPEN_DTO];

    vi.spyOn(httpClient, 'get').mockImplementation(async (url) => {
      if (url === '/api/v1/support-requests/me') return okResponse([...myTickets]);
      if (url === '/api/v1/support-requests/301') return okResponse(myTickets[0]);
      if (url === '/api/v1/support-requests/304') return okResponse(myTickets[0]);
      throw new Error(`Unexpected GET ${url}`);
    });

    const postSpy = vi.spyOn(httpClient, 'post').mockImplementation(async (url, body) => {
      if (url === '/api/v1/support-requests') {
        const payload = body as {
          subject: string;
          description: string;
          category: string;
          priority: string;
        };
        const created: SupportRequestResponseDto = {
          ...SAMPLE_OPEN_DTO,
          id: 304,
          subject: payload.subject,
          description: payload.description,
          category: payload.category,
          priority: payload.priority,
        };
        myTickets.unshift(created);
        return okResponse(created, 201);
      }
      throw new Error(`Unexpected POST ${url}`);
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[ROUTES.SUPPORT]}>
          <RealModeRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Yêu cầu hỗ trợ của tôi' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('#TK-301')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Lưu & Cập nhật/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Nhận xử lý/i })).toBeNull();

    await user.click(screen.getByRole('button', { name: /Gửi yêu cầu hỗ trợ/i }));
    await user.type(screen.getByLabelText(/Tiêu đề/i), 'Đổi giờ lớp Pilates');
    await user.type(screen.getByLabelText(/Mô tả chi tiết/i), 'Xin đổi sang khung 19h tối thứ 4.');
    await user.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }));

    expect(await screen.findByText('Đã gửi yêu cầu hỗ trợ #TK-304 thành công.')).toBeInTheDocument();
    expect(postSpy).toHaveBeenCalledWith('/api/v1/support-requests', {
      subject: 'Đổi giờ lớp Pilates',
      description: 'Xin đổi sang khung 19h tối thứ 4.',
      category: 'BOOKING',
      priority: 'MEDIUM',
    });
  });

  it('chặn COACH truy cập /support bằng 403 trong chế độ API thật', async () => {
    setRealSession(UserRole.COACH, 20);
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
