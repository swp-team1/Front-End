import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import { ApiClientError, type ApiResponse, type PaginatedData } from '@/shared/types/api';
import {
  mapPaymentResponseDto,
  type CancelPaymentRequestDto,
  type CreateOnlineCheckoutRequestDto,
  type DownloadedInvoicePdf,
  type InvoiceResponseDto,
  type MemberPaymentRecord,
  type PaymentCheckoutInfo,
  type PaymentItem,
  type PaymentListQuery,
  type PaymentResponseDto,
  type StaffPaymentFilters,
  type SubscriptionResponseDto,
} from '@/features/payments/types';

export const PAYMENTS_NOT_SUPPORTED_CODE = 501;
const EXCEL_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function getStaffPaymentParams({ date, ...filters }: StaffPaymentFilters) {
  if (!date) return filters;
  const midnightVN = new Date(date + 'T00:00:00+07:00');
  const nextMidnightVN = new Date(midnightVN.getTime() + 24 * 60 * 60 * 1000);
  return { ...filters, from: midnightVN.toISOString(), through: nextMidnightVN.toISOString() };
}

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

export function extractPdfFilename(contentDisposition: unknown, fallbackFilename: string): string {
  if (typeof contentDisposition !== 'string' || !contentDisposition.trim()) {
    return fallbackFilename;
  }
  const quotedMatch = /filename="([^"]+)"/i.exec(contentDisposition);
  const plainMatch = /filename=([^;\s]+)/i.exec(contentDisposition);
  const rawName = (quotedMatch?.[1] ?? plainMatch?.[1] ?? '').trim();
  const sanitized = rawName.replace(/[\\/:*?"<>|\r\n]/g, '').trim();
  if (!sanitized) return fallbackFilename;
  return sanitized.toLowerCase().endsWith('.pdf') ? sanitized : `${sanitized}.pdf`;
}

function assertValidPdfBlob(data: unknown, contentType: unknown): Blob {
  if (!(data instanceof Blob) || data.size === 0) {
    throw new ApiClientError(502, 'Máy chủ không trả về dữ liệu hóa đơn PDF hợp lệ.');
  }
  const typeHeader = typeof contentType === 'string' ? contentType : data.type;
  if (typeHeader && !typeHeader.toLowerCase().includes('pdf')) {
    throw new ApiClientError(502, 'Định dạng tệp hóa đơn từ máy chủ không phải PDF.');
  }
  return data;
}

export const paymentsApi = {
  async listStaffPayments(
    filters: StaffPaymentFilters,
    page: number,
    signal: AbortSignal,
  ): Promise<PaginatedData<MemberPaymentRecord>> {
    assertRealApiMode();
    const { data } = await httpClient.get<ApiResponse<PaginatedData<PaymentResponseDto>>>(
      '/api/v1/payments',
      { params: { ...getStaffPaymentParams(filters), page, size: 20 }, signal },
    );
    const result = unwrapApiResponse(data);
    return { ...result, items: result.items.map(mapPaymentResponseDto) };
  },

  async exportStaffPayments(filters: StaffPaymentFilters, signal: AbortSignal): Promise<Blob> {
    assertRealApiMode();
    const { data, headers } = await httpClient.get<Blob>('/api/v1/payments/export', {
      params: getStaffPaymentParams(filters),
      responseType: 'blob',
      headers: { Accept: EXCEL_MIME },
      signal,
    });
    const contentType = String(
      headers?.['content-type'] ?? (data instanceof Blob ? data.type : ''),
    );
    if (
      !(data instanceof Blob) ||
      data.size === 0 ||
      contentType.split(';')[0]?.trim().toLowerCase() !== EXCEL_MIME
    ) {
      throw new ApiClientError(502, 'Máy chủ không trả về tệp Excel hợp lệ.');
    }
    return data;
  },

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

  // === Phase 2: Member PayOS Online Checkout & Invoice PDF Export (REAL API) ===

  async createPayosCheckout(payload: CreateOnlineCheckoutRequestDto): Promise<MemberPaymentRecord> {
    assertRealApiMode();
    const { data } = await httpClient.post<ApiResponse<PaymentResponseDto>>(
      '/api/v1/payments/online/checkout',
      payload,
    );
    return mapPaymentResponseDto(unwrapApiResponse(data));
  },

  async downloadInvoicePdfByPayment(
    paymentId: number,
    fallbackFilename?: string,
    signal?: AbortSignal,
  ): Promise<DownloadedInvoicePdf> {
    assertRealApiMode();
    const response = await httpClient.get<Blob>(`/api/v1/invoices/payments/${paymentId}/export`, {
      responseType: 'blob',
      headers: { Accept: 'application/pdf' },
      ...(signal ? { signal } : {}),
    });
    const blob = assertValidPdfBlob(response.data, response.headers?.['content-type']);
    const defaultName = fallbackFilename?.trim()
      ? fallbackFilename.trim().toLowerCase().endsWith('.pdf')
        ? fallbackFilename.trim()
        : `${fallbackFilename.trim()}.pdf`
      : `invoice-payment-${paymentId}.pdf`;
    const filename = extractPdfFilename(response.headers?.['content-disposition'], defaultName);
    return { blob, filename };
  },

  async downloadInvoicePdf(invoiceId: number): Promise<DownloadedInvoicePdf> {
    assertRealApiMode();
    const response = await httpClient.get<Blob>(`/api/v1/invoices/${invoiceId}/export`, {
      responseType: 'blob',
      headers: { Accept: 'application/pdf' },
    });
    const blob = assertValidPdfBlob(response.data, response.headers?.['content-type']);
    const filename = extractPdfFilename(
      response.headers?.['content-disposition'],
      `invoice-${invoiceId}.pdf`,
    );
    return { blob, filename };
  },

  /**
   * Giữ hợp đồng hủy PENDING theo BE 379f548. UI chưa mở thao tác này vì
   * trạng thái FAILED chưa chứng minh liên kết thanh toán đã đóng trên cổng.
   */
  async cancelRealPayment(
    paymentId: number,
    payload?: CancelPaymentRequestDto,
  ): Promise<MemberPaymentRecord> {
    assertRealApiMode();
    const { data } = await httpClient.post<ApiResponse<PaymentResponseDto>>(
      `/api/v1/payments/${paymentId}/cancel`,
      payload ?? {},
    );
    return mapPaymentResponseDto(unwrapApiResponse(data));
  },

  // === Mock-only operations ===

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

  async getCheckoutBySubscription(
    subscriptionId: number,
    memberId: number,
    subscriptionSnapshot?: SubscriptionResponseDto,
  ): Promise<PaymentCheckoutInfo> {
    const { mockFetchCheckoutBySubscription } = await loadMock();
    return unwrapApiResponse(
      await mockFetchCheckoutBySubscription(subscriptionId, memberId, subscriptionSnapshot),
    );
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
