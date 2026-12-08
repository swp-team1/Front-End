import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import {
  mapPaymentResponseDto,
  type InvoiceResponseDto,
  type MemberPaymentRecord,
  type PaymentCheckoutInfo,
  type PaymentItem,
  type PaymentListQuery,
  type PaymentResponseDto,
  type SubscriptionResponseDto,
} from '@/features/payments/types';

export const PAYMENTS_NOT_SUPPORTED_CODE = 501;

async function loadMock() {
  if (!USE_MOCK_API) {
    throw new ApiClientError(PAYMENTS_NOT_SUPPORTED_CODE, 'FE chưa tích hợp API thanh toán.');
  }
  return import('@/mocks/paymentsMock');
}

function assertRealApiMode() {
  if (USE_MOCK_API) {
    throw new ApiClientError(
      PAYMENTS_NOT_SUPPORTED_CODE,
      'Endpoint đọc dữ liệu thật chỉ chạy khi VITE_USE_MOCK=false.',
    );
  }
}

export const paymentsApi = {
  // === Phase 1: Member Real API (READ-ONLY) ===

  async listMyRealPayments(): Promise<MemberPaymentRecord[]> {
    assertRealApiMode();
    const { data } = await httpClient.get<ApiResponse<PaymentResponseDto[]>>('/api/v1/payments/me');
    return unwrapApiResponse(data).map(mapPaymentResponseDto);
  },

  async getRealPaymentById(paymentId: number): Promise<MemberPaymentRecord> {
    assertRealApiMode();
    const { data } = await httpClient.get<ApiResponse<PaymentResponseDto>>(
      `/api/v1/payments/${paymentId}`,
    );
    return mapPaymentResponseDto(unwrapApiResponse(data));
  },

  async listMySubscriptions(): Promise<SubscriptionResponseDto[]> {
    assertRealApiMode();
    const { data } = await httpClient.get<ApiResponse<SubscriptionResponseDto[]>>(
      '/api/v1/subscriptions/me',
    );
    return unwrapApiResponse(data);
  },

  async listMyInvoices(): Promise<InvoiceResponseDto[]> {
    assertRealApiMode();
    const { data } = await httpClient.get<ApiResponse<InvoiceResponseDto[]>>('/api/v1/invoices/me');
    return unwrapApiResponse(data);
  },

  async getInvoiceByPaymentId(paymentId: number): Promise<InvoiceResponseDto> {
    assertRealApiMode();
    const { data } = await httpClient.get<ApiResponse<InvoiceResponseDto>>(
      `/api/v1/invoices/payments/${paymentId}`,
    );
    return unwrapApiResponse(data);
  },

  // === Mock-only operations (chưa mở ở API thật: staff list, checkout, cancel, simulate) ===

  async list(query: PaymentListQuery): Promise<PaymentItem[]> {
    const { mockFetchPayments } = await loadMock();
    return unwrapApiResponse(await mockFetchPayments(query));
  },

  async listMine(memberId: number): Promise<PaymentItem[]> {
    const { mockFetchMyPayments } = await loadMock();
    return unwrapApiResponse(await mockFetchMyPayments(memberId));
  },

  async getById(paymentId: number, memberId: number): Promise<PaymentItem> {
    const { mockFetchPayment } = await loadMock();
    return unwrapApiResponse(await mockFetchPayment(paymentId, memberId));
  },

  async getCheckout(paymentId: number, memberId: number): Promise<PaymentCheckoutInfo> {
    const { mockFetchCheckout } = await loadMock();
    return unwrapApiResponse(await mockFetchCheckout(paymentId, memberId));
  },

  async cancel(paymentId: number, memberId: number): Promise<PaymentItem> {
    const { mockCancelPayment } = await loadMock();
    return unwrapApiResponse(await mockCancelPayment(paymentId, memberId));
  },

  async simulate(
    paymentId: number,
    memberId: number,
    outcome: 'PAID' | 'EXPIRED',
  ): Promise<PaymentItem> {
    const { mockSimulatePaid, mockSimulateExpired } = await loadMock();
    const response =
      outcome === 'PAID'
        ? await mockSimulatePaid(paymentId, memberId)
        : await mockSimulateExpired(paymentId, memberId);
    return unwrapApiResponse(response);
  },
};
