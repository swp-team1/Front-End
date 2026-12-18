import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import {
  AccountStatus,
  PaymentMethod,
  PaymentStatus,
  SubscriptionStatus,
  UserRole,
} from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse, type PaginatedData } from '@/shared/types/api';
import {
  COUNTER_PAYMENT_LOCKED,
  SEPAY_CANCEL_LOCKED,
  realPaymentWrites,
} from '@/features/payments/paymentWritePolicy';
import {
  mapPaymentResponseDto,
  type CancelPaymentRequestDto,
  type CounterMember,
  type CounterPaymentInput,
  type CounterUserDto,
  type CreateOnlineCheckoutRequestDto,
  type DownloadedInvoicePdf,
  type InvoiceResponseDto,
  type MemberPaymentRecord,
  type OfflinePaymentRequestDto,
  type PaymentCheckoutInfo,
  type PaymentItem,
  type PaymentListQuery,
  type PaymentResponseDto,
  type StaffPaymentFilters,
  type SubscriptionResponseDto,
} from '@/features/payments/types';

export const PAYMENTS_NOT_SUPPORTED_CODE = 501;
const EXCEL_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function getStaffPaymentParams({ date, fromDate, toDate, ...filters }: StaffPaymentFilters) {
  const effectiveFrom = fromDate || date;
  const effectiveTo = toDate || date;
  const params: Record<string, string | number | undefined> = { ...filters };
  if (effectiveFrom) {
    params.from = new Date(effectiveFrom + 'T00:00:00+07:00').toISOString();
  }
  if (effectiveTo) {
    const endMidnightVN = new Date(effectiveTo + 'T00:00:00+07:00');
    params.through = new Date(endMidnightVN.getTime() + 24 * 60 * 60 * 1000).toISOString();
  }
  return params;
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
  async searchCounterMembers(keyword: string, signal: AbortSignal): Promise<CounterMember[]> {
    if (USE_MOCK_API) {
      const { mockSearchMembers } = await loadMock();
      return unwrapApiResponse(await mockSearchMembers(keyword)).filter(
        (member) => member.accountStatus === AccountStatus.ACTIVE,
      );
    }
    const { data } = await httpClient.get<ApiResponse<PaginatedData<CounterUserDto>>>(
      '/api/v1/users',
      {
        params: { role: UserRole.MEMBER, status: AccountStatus.ACTIVE, keyword, size: 20 },
        signal,
      },
    );
    return unwrapApiResponse(data).items;
  },

  async getCounterMember(memberId: number, signal: AbortSignal): Promise<CounterMember> {
    if (USE_MOCK_API) {
      const options = await paymentsApi.searchCounterMembers('', signal);
      const member = options.find((option) => option.id === memberId);
      if (member) return member;
    } else {
      const { data } = await httpClient.get<ApiResponse<CounterUserDto>>(
        '/api/v1/users/' + memberId,
        {
          signal,
        },
      );
      const user = unwrapApiResponse(data);
      if (
        user.id === memberId &&
        user.role === UserRole.MEMBER &&
        user.accountStatus === AccountStatus.ACTIVE
      )
        return user;
    }
    throw new ApiClientError(404, 'Không tìm thấy hội viên đang hoạt động.');
  },

  async listCounterSubscriptions(
    memberId: number,
    signal: AbortSignal,
  ): Promise<SubscriptionResponseDto[]> {
    if (USE_MOCK_API) {
      const { mockListSubscriptionsForMember } = await loadMock();
      return unwrapApiResponse(await mockListSubscriptionsForMember(memberId));
    }
    const { data } = await httpClient.get<ApiResponse<SubscriptionResponseDto[]>>(
      '/api/v1/subscriptions/members/' + memberId,
      { signal },
    );
    return unwrapApiResponse(data);
  },

  async listCounterMemberPayments(
    memberId: number,
    signal: AbortSignal,
  ): Promise<MemberPaymentRecord[]> {
    if (USE_MOCK_API) return [];
    const records: MemberPaymentRecord[] = [];
    let page = 0;
    for (;;) {
      const { data } = await httpClient.get<ApiResponse<PaginatedData<PaymentResponseDto>>>(
        '/api/v1/payments',
        { params: { memberId, page, size: 50 }, signal },
      );
      const result = unwrapApiResponse(data);
      records.push(...result.items.map(mapPaymentResponseDto));
      if (result.last || page + 1 >= result.totalPages) return records;
      page += 1;
    }
  },

  async recordCounterPayment(input: CounterPaymentInput): Promise<MemberPaymentRecord> {
    if (!USE_MOCK_API && !realPaymentWrites.offline) {
      throw new ApiClientError(503, COUNTER_PAYMENT_LOCKED);
    }
    const { viewerId, member, subscription, paymentMethod, confirmedAmount } = input;
    if (paymentMethod !== PaymentMethod.CASH && paymentMethod !== PaymentMethod.BANK_TRANSFER) {
      throw new ApiClientError(400, 'Chọn tiền mặt hoặc chuyển khoản.');
    }
    if (
      subscription.status !== SubscriptionStatus.PENDING_PAYMENT ||
      !Number.isSafeInteger(confirmedAmount) ||
      confirmedAmount <= 0 ||
      confirmedAmount !== subscription.price
    ) {
      throw new ApiClientError(409, 'Số tiền xác nhận phải khớp với gói đang chờ thanh toán.');
    }
    const payload: OfflinePaymentRequestDto = {
      subscriptionId: subscription.id,
      paymentMethod,
      idempotencyKey: `counter-staff-${viewerId}-sub-${subscription.id}`,
    };
    let result: MemberPaymentRecord;
    if (USE_MOCK_API) {
      const { mockRecordCounterPayment } = await loadMock();
      result = unwrapApiResponse(await mockRecordCounterPayment(payload, member, confirmedAmount));
    } else {
      const { data } = await httpClient.post<ApiResponse<PaymentResponseDto>>(
        '/api/v1/payments/offline',
        payload,
      );
      result = mapPaymentResponseDto(unwrapApiResponse(data));
    }
    if (
      result.status !== PaymentStatus.PAID ||
      result.subscriptionId !== subscription.id ||
      result.memberId !== member.id ||
      result.method !== paymentMethod ||
      result.amount !== confirmedAmount
    ) {
      throw new ApiClientError(409, 'Kết quả giao dịch cần được đối soát trước khi ghi nhận thêm.');
    }
    return result;
  },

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

  // === Phase 2: Member SePay VietQR Checkout & Invoice PDF Export (REAL API) ===

  /**
   * POST /api/v1/payments/online/checkout (BE 606dabc). Idempotent theo idempotencyKey:
   * - 201: QR sẵn sàng (checkoutUrl là ảnh QR SePay).
   * - 202: giao dịch chưa xác nhận (checkoutUrl = null).
   * FE không dựa vào mã HTTP mà đọc status + checkoutUrl của bản ghi trả về.
   */
  async createSePayCheckout(payload: CreateOnlineCheckoutRequestDto): Promise<MemberPaymentRecord> {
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
   * Hủy phiên thanh toán PENDING (BE 606dabc): giao dịch đóng ngay thành FAILED kèm cancelledAt.
   * SePay không có link cổng để hủy, nên khoản chuyển khoản đến muộn sau khi hủy sẽ được BE
   * chuyển sang RECONCILIATION_REQUIRED (cần hoàn tiền thủ công), không tự kích hoạt gói.
   */
  async cancelRealPayment(
    paymentId: number,
    payload?: CancelPaymentRequestDto,
  ): Promise<MemberPaymentRecord> {
    assertRealApiMode();
    if (!realPaymentWrites.cancelSepay) throw new ApiClientError(503, SEPAY_CANCEL_LOCKED);
    const { data } = await httpClient.post<ApiResponse<PaymentResponseDto>>(
      `/api/v1/payments/${paymentId}/cancel`,
      payload ?? {},
    );
    return mapPaymentResponseDto(unwrapApiResponse(data));
  },

  // === Mock-only operations ===

  async retryMockCheckout(paymentId: number, memberId: number): Promise<PaymentItem> {
    const { mockRetryCheckout } = await loadMock();
    return unwrapApiResponse(await mockRetryCheckout(paymentId, memberId));
  },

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
