import { unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import { ApiClientError } from '@/shared/types/api';
import type {
  CreateSupportTicketRequest,
  SupportTicketItem,
  SupportTicketListQuery,
  UpdateSupportTicketRequest,
} from '@/features/support/types';

async function loadSupportMock() {
  if (!USE_MOCK_API) {
    throw new ApiClientError(501, 'Chế độ API thật chưa tích hợp yêu cầu hỗ trợ.');
  }
  return import('@/mocks/supportMock');
}

// Hiện tại BE chưa có API cho module Hỗ trợ thành viên.
// Chỉ dùng dữ liệu mock khi USE_MOCK_API=true; ở chế độ API thật từ chối 501 để tránh rò dữ liệu mock.
export const supportApi = {
  async list(query: SupportTicketListQuery): Promise<SupportTicketItem[]> {
    const { mockFetchSupportTickets } = await loadSupportMock();
    return unwrapApiResponse(await mockFetchSupportTickets(query));
  },

  async create(payload: CreateSupportTicketRequest): Promise<SupportTicketItem> {
    const { mockCreateSupportTicket } = await loadSupportMock();
    return unwrapApiResponse(await mockCreateSupportTicket(payload));
  },

  async update(payload: UpdateSupportTicketRequest): Promise<SupportTicketItem> {
    const { mockUpdateSupportTicket } = await loadSupportMock();
    return unwrapApiResponse(await mockUpdateSupportTicket(payload));
  },
};
