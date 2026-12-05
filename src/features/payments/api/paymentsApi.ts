import { unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import { ApiClientError } from '@/shared/types/api';
import type { PaymentCheckoutInfo, PaymentItem, PaymentListQuery } from '@/features/payments/types';

export const PAYMENTS_NOT_SUPPORTED_CODE = 501;

async function loadMock() {
  if (!USE_MOCK_API) {
    throw new ApiClientError(PAYMENTS_NOT_SUPPORTED_CODE, 'FE chưa tích hợp API thanh toán.');
  }
  return import('@/mocks/paymentsMock');
}

// Các tham số dưới đây là đầu vào cho mock, chưa phải hợp đồng HTTP.
export const paymentsApi = {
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
