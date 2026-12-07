// Mock UI cho module Hỗ trợ thành viên (chưa có API từ Back-End).
// Dữ liệu tuân thủ envelope ApiResponse<T> để sẵn sàng thay bằng endpoint thật sau này.
import { SupportRequestStatus } from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import type {
  CreateSupportTicketRequest,
  SupportMemberOption,
  SupportTicketItem,
  SupportTicketListQuery,
  UpdateSupportTicketRequest,
} from '@/features/support/types';

export const MOCK_SUPPORT_STAFF_OPTIONS: readonly string[] = [
  'Minh Quân (Kỹ thuật cơ sở)',
  'Thu Linh (Lễ tân)',
  'Hoàng Anh (Thu ngân)',
  'Quốc Bảo (Vận hành)',
  'Chưa phân công',
];

export const MOCK_SUPPORT_MEMBERS: readonly SupportMemberOption[] = [
  { memberCode: '#MB1024', memberName: 'Nguyễn Văn A' },
  { memberCode: '#MB1089', memberName: 'Trần Thị Minh' },
  { memberCode: '#MB0942', memberName: 'Lê Hoàng Nam' },
  { memberCode: '#MB1105', memberName: 'Phạm Quốc Bảo' },
  { memberCode: '#MB0871', memberName: 'Võ Ngọc Hân' },
  { memberCode: '#MB1018', memberName: 'Đoàn Gia Huy' },
  { memberCode: '#MB1120', memberName: 'Nguyễn Thảo Linh' },
  { memberCode: '#MB1134', memberName: 'Trần Minh Khang' },
];

const INITIAL_TICKETS: SupportTicketItem[] = [
  {
    id: 2048,
    ticketCode: '#TK-2048',
    memberCode: '#MB1024',
    memberName: 'Nguyễn Văn A',
    category: 'FREEZE_PLAN',
    priority: 'HIGH',
    assignedStaff: 'Thu Linh (Lễ tân)',
    description:
      'Thành viên đề nghị bảo lưu gói tập 14 ngày do đi công tác nước ngoài từ ngày 10/12.',
    status: SupportRequestStatus.OPEN,
    createdAt: '2026-12-07T03:15:00Z',
    createdDisplay: '10:15 AM',
  },
  {
    id: 2047,
    ticketCode: '#TK-2047',
    memberCode: '#MB1089',
    memberName: 'Trần Thị Minh',
    category: 'LOCKER_ISSUE',
    priority: 'MEDIUM',
    assignedStaff: 'Minh Quân (Kỹ thuật cơ sở)',
    description:
      'Khóa điện tử tủ #B-14 báo pin yếu; đã chuyển thành viên sang tủ tạm #B-22 chờ kỹ thuật kiểm tra.',
    status: SupportRequestStatus.IN_PROGRESS,
    createdAt: '2026-12-07T02:40:00Z',
    createdDisplay: '09:40 AM',
  },
  {
    id: 2046,
    ticketCode: '#TK-2046',
    memberCode: '#MB0942',
    memberName: 'Lê Hoàng Nam',
    category: 'SCHEDULE_CHANGE',
    priority: 'LOW',
    assignedStaff: 'Thu Linh (Lễ tân)',
    description:
      'Đề nghị đổi buổi tập Yoga buổi sáng thứ Tư sang khung giờ 18:30 tối cùng ngày.',
    status: SupportRequestStatus.OPEN,
    createdAt: '2026-12-07T02:12:00Z',
    createdDisplay: '09:12 AM',
  },
  {
    id: 2045,
    ticketCode: '#TK-2045',
    memberCode: '#MB1105',
    memberName: 'Phạm Quốc Bảo',
    category: 'BILLING',
    priority: 'HIGH',
    assignedStaff: 'Hoàng Anh (Thu ngân)',
    description:
      'Thành viên đã chuyển khoản gia hạn gói 3 tháng nhưng chưa nhận được hóa đơn điện tử qua email.',
    status: SupportRequestStatus.IN_PROGRESS,
    createdAt: '2026-12-06T07:30:00Z',
    createdDisplay: 'Hôm qua',
  },
  {
    id: 2044,
    ticketCode: '#TK-2044',
    memberCode: '#MB0871',
    memberName: 'Võ Ngọc Hân',
    category: 'FREEZE_PLAN',
    priority: 'LOW',
    assignedStaff: 'Thu Linh (Lễ tân)',
    description: 'Đã xác nhận bảo lưu gói tập 7 ngày và cập nhật ngày hết hạn mới trên hệ thống.',
    status: SupportRequestStatus.RESOLVED,
    createdAt: '2026-12-06T03:00:00Z',
    createdDisplay: 'Hôm qua',
  },
  {
    id: 2043,
    ticketCode: '#TK-2043',
    memberCode: '#MB1018',
    memberName: 'Đoàn Gia Huy',
    category: 'LOCKER_ISSUE',
    priority: 'MEDIUM',
    assignedStaff: 'Minh Quân (Kỹ thuật cơ sở)',
    description: 'Đã cấp lại thẻ từ mở tủ đồ #A-09 sau khi thành viên báo thất lạc tại quầy.',
    status: SupportRequestStatus.RESOLVED,
    createdAt: '2026-11-30T08:00:00Z',
    createdDisplay: '30/11',
  },
];

let mockTickets: SupportTicketItem[] = INITIAL_TICKETS.map((item) => ({ ...item }));
let nextTicketId = 2049;

export function resetMockSupportTickets(): void {
  mockTickets = INITIAL_TICKETS.map((item) => ({ ...item }));
  nextTicketId = 2049;
}

export async function mockFetchSupportTickets(
  query: SupportTicketListQuery,
): Promise<ApiResponse<SupportTicketItem[]>> {
  const keyword = query.keyword?.trim().toLowerCase() ?? '';
  const status = query.status;

  const filtered = mockTickets.filter((ticket) => {
    if (status && status !== 'ALL' && ticket.status !== status) {
      return false;
    }
    if (!keyword) return true;
    return (
      ticket.ticketCode.toLowerCase().includes(keyword) ||
      ticket.memberName.toLowerCase().includes(keyword) ||
      ticket.memberCode.toLowerCase().includes(keyword) ||
      ticket.description.toLowerCase().includes(keyword)
    );
  });

  return {
    code: 200,
    message: 'Lấy danh sách yêu cầu hỗ trợ thành công',
    data: filtered.map((item) => ({ ...item })),
  };
}

export async function mockCreateSupportTicket(
  payload: CreateSupportTicketRequest,
): Promise<ApiResponse<SupportTicketItem>> {
  const id = nextTicketId++;
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');

  const created: SupportTicketItem = {
    id,
    ticketCode: `#TK-${id}`,
    memberCode: payload.memberCode.trim() || `#MB${1100 + (id % 900)}`,
    memberName: payload.memberName.trim(),
    category: payload.category,
    priority: payload.priority,
    assignedStaff: payload.assignedStaff,
    description: payload.description.trim(),
    status: payload.status,
    createdAt: now.toISOString(),
    createdDisplay: `${hh}:${mm}`,
  };

  mockTickets = [created, ...mockTickets];

  return {
    code: 201,
    message: 'Tạo yêu cầu hỗ trợ thành công',
    data: { ...created },
  };
}

export async function mockUpdateSupportTicket(
  payload: UpdateSupportTicketRequest,
): Promise<ApiResponse<SupportTicketItem>> {
  const index = mockTickets.findIndex((item) => item.id === payload.id);
  if (index === -1) {
    throw new ApiClientError(404, 'Không tìm thấy yêu cầu hỗ trợ');
  }

  const updated: SupportTicketItem = {
    ...mockTickets[index],
    memberCode: payload.memberCode.trim() || mockTickets[index].memberCode,
    memberName: payload.memberName.trim() || mockTickets[index].memberName,
    category: payload.category,
    priority: payload.priority,
    assignedStaff: payload.assignedStaff,
    description: payload.description.trim(),
    status: payload.status,
  };

  mockTickets = mockTickets.map((item) => (item.id === payload.id ? updated : item));

  return {
    code: 200,
    message: 'Cập nhật yêu cầu hỗ trợ thành công',
    data: { ...updated },
  };
}
