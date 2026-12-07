import { unwrapApiResponse } from '@/shared/api/httpClient';
import {
  mockCreateSupportTicket,
  mockFetchSupportTickets,
  mockUpdateSupportTicket,
} from '@/mocks/supportMock';
import type {
  CreateSupportTicketRequest,
  SupportTicketItem,
  SupportTicketListQuery,
  UpdateSupportTicketRequest,
} from '@/features/support/types';

// Hiện tại BE chưa có API cho module Hỗ trợ thành viên nên luôn sử dụng mock có kiểu dữ liệu đầy đủ.
// TODO: Chuyển sang gọi /api/v1/support-requests khi BE hoàn thiện endpoint.
export const supportApi = {
  async list(query: SupportTicketListQuery): Promise<SupportTicketItem[]> {
    return unwrapApiResponse(await mockFetchSupportTickets(query));
  },

  async create(payload: CreateSupportTicketRequest): Promise<SupportTicketItem> {
    return unwrapApiResponse(await mockCreateSupportTicket(payload));
  },

  async update(payload: UpdateSupportTicketRequest): Promise<SupportTicketItem> {
    return unwrapApiResponse(await mockUpdateSupportTicket(payload));
  },
};
