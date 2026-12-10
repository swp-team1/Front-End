import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SupportRequestStatus, UserRole } from '@/shared/constants/enums';
import { supportApi } from '@/features/support/api/supportApi';
import { StaffSupportApiView } from '@/features/support/components/StaffSupportApiView';
import type { SupportRequestRecord, SupportUserOption } from '@/features/support/types';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'false');
});

const STAFF_OPTIONS: SupportUserOption[] = [
  {
    id: 3,
    fullName: 'Lê Thị Lễ Tân',
    email: 'reception@sportcenter.vn',
    phone: '0901000003',
    role: UserRole.RECEPTIONIST,
  },
  {
    id: 1,
    fullName: 'Nguyễn Minh Quản',
    email: 'manager@sportcenter.vn',
    phone: '0901000001',
    role: UserRole.MANAGER,
  },
];

function makeTicket(overrides: Partial<SupportRequestRecord>): SupportRequestRecord {
  return {
    id: 301,
    ticketCode: '#TK-301',
    memberId: 12,
    memberCode: '#MB12',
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
    ...overrides,
  };
}

function renderStaffView(viewerId = 3, viewerRole: UserRole = UserRole.RECEPTIONIST) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <StaffSupportApiView viewerId={viewerId} viewerRole={viewerRole} />
    </QueryClientProvider>,
  );
}

describe('StaffSupportApiView (BR30 strict transition & resolution alignment)', () => {
  beforeEach(() => {
    vi.spyOn(supportApi, 'listAssignableStaff').mockResolvedValue(STAFF_OPTIONS);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('không gọi PATCH /status khi chưa đổi trạng thái; chỉ đổi nhân viên phụ trách thì gọi PATCH /assign', async () => {
    const user = userEvent.setup();
    const openTicket = makeTicket({ id: 301, ticketCode: '#TK-301', status: SupportRequestStatus.OPEN });
    const assignedTicket = {
      ...openTicket,
      assignedStaffId: 1,
      assignedStaffName: 'Nguyễn Minh Quản',
      updatedAt: '2026-04-01T11:05:00Z',
    };

    vi.spyOn(supportApi, 'listStaffRequests').mockResolvedValue([openTicket]);
    vi.spyOn(supportApi, 'getRequestById').mockResolvedValue(openTicket);
    const assignSpy = vi.spyOn(supportApi, 'assignRequest').mockResolvedValue(assignedTicket);
    const updateStatusSpy = vi.spyOn(supportApi, 'updateRequestStatus');

    renderStaffView();

    expect(await screen.findByRole('heading', { name: 'Phiếu #TK-301' })).toBeInTheDocument();

    // Khi chưa có thay đổi nào → nút Lưu bị disable (tránh gọi PATCH /status trả 409)
    expect(screen.getByRole('button', { name: 'Lưu & Cập nhật' })).toBeDisabled();
    // Ở trạng thái OPEN → ô Kết quả xử lý bị khóa vì BE không lưu resolution khi OPEN -> IN_PROGRESS
    expect(screen.getByLabelText('Kết quả xử lý')).toBeDisabled();

    // Đổi nhân viên phụ trách nhưng giữ nguyên trạng thái OPEN → gọi PATCH /assign, không gọi /status
    await user.selectOptions(screen.getByLabelText('Nhân viên phụ trách'), '1');
    const submitBtn = screen.getByRole('button', { name: /Lưu & Cập nhật/i });
    expect(submitBtn).toBeEnabled();
    await user.click(submitBtn);

    expect(assignSpy).toHaveBeenCalledWith(301, 1);
    expect(updateStatusSpy).not.toHaveBeenCalled();
  });

  it('chỉ mở ô Kết quả xử lý khi chuyển IN_PROGRESS -> RESOLVED và bắt buộc nhập trước khi gửi', async () => {
    const user = userEvent.setup();
    const inProgressTicket = makeTicket({
      id: 302,
      ticketCode: '#TK-302',
      status: SupportRequestStatus.IN_PROGRESS,
      assignedStaffId: 3,
      assignedStaffName: 'Lê Thị Lễ Tân',
    });
    const resolvedTicket = {
      ...inProgressTicket,
      status: SupportRequestStatus.RESOLVED,
      resolution: 'Đã kiểm tra và đặt lịch lớp Yoga thành công.',
      updatedAt: '2026-04-01T12:00:00Z',
    };

    vi.spyOn(supportApi, 'listStaffRequests').mockResolvedValue([inProgressTicket]);
    vi.spyOn(supportApi, 'getRequestById').mockResolvedValue(inProgressTicket);
    const updateStatusSpy = vi
      .spyOn(supportApi, 'updateRequestStatus')
      .mockResolvedValue(resolvedTicket);

    renderStaffView();

    expect(await screen.findByRole('heading', { name: 'Phiếu #TK-302' })).toBeInTheDocument();
    expect(screen.getByLabelText('Kết quả xử lý')).toBeDisabled();

    const statusGroup = screen.getByRole('group', { name: 'Trạng thái phiếu hỗ trợ' });
    await user.click(within(statusGroup).getByRole('button', { name: 'Đã giải quyết' }));

    const resolutionInput = screen.getByLabelText('Kết quả xử lý');
    expect(resolutionInput).toBeEnabled();

    await user.click(screen.getByRole('button', { name: /Lưu & Cập nhật/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Vui lòng nhập kết quả xử lý trước khi chuyển sang trạng thái Đã giải quyết.',
    );
    expect(updateStatusSpy).not.toHaveBeenCalled();

    await user.type(resolutionInput, 'Đã kiểm tra và đặt lịch lớp Yoga thành công.');
    await user.click(screen.getByRole('button', { name: /Lưu & Cập nhật/i }));

    expect(updateStatusSpy).toHaveBeenCalledWith(302, {
      status: SupportRequestStatus.RESOLVED,
      resolution: 'Đã kiểm tra và đặt lịch lớp Yoga thành công.',
      assignedStaffId: 3,
    });
  });

  it('khóa ô Kết quả xử lý ở trạng thái RESOLVED để phản ánh đúng việc BE giữ nguyên ghi chú cũ khi đóng phiếu', async () => {
    const user = userEvent.setup();
    const resolvedTicket = makeTicket({
      id: 303,
      ticketCode: '#TK-303',
      status: SupportRequestStatus.RESOLVED,
      assignedStaffId: 3,
      assignedStaffName: 'Lê Thị Lễ Tân',
      resolution: 'Đã hỗ trợ xử lý hoàn tất.',
    });
    const closedTicket = {
      ...resolvedTicket,
      status: SupportRequestStatus.CLOSED,
      updatedAt: '2026-04-01T13:00:00Z',
    };

    vi.spyOn(supportApi, 'listStaffRequests').mockResolvedValue([resolvedTicket]);
    vi.spyOn(supportApi, 'getRequestById').mockResolvedValue(resolvedTicket);
    const updateStatusSpy = vi
      .spyOn(supportApi, 'updateRequestStatus')
      .mockResolvedValue(closedTicket);

    renderStaffView();

    expect(await screen.findByRole('heading', { name: 'Phiếu #TK-303' })).toBeInTheDocument();

    const resolutionInput = screen.getByLabelText('Kết quả xử lý');
    expect(resolutionInput).toBeDisabled();
    expect(resolutionInput).toHaveValue('Đã hỗ trợ xử lý hoàn tất.');

    const statusGroup = screen.getByRole('group', { name: 'Trạng thái phiếu hỗ trợ' });
    await user.click(within(statusGroup).getByRole('button', { name: 'Đã đóng' }));

    expect(resolutionInput).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /Lưu & Cập nhật/i }));

    expect(updateStatusSpy).toHaveBeenCalledWith(303, {
      status: SupportRequestStatus.CLOSED,
      resolution: null,
      assignedStaffId: 3,
    });
  });
});
