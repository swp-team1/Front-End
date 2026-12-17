import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AccountStatus,
  PaymentMethod,
  PaymentStatus,
  SubscriptionStatus,
} from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import type { CounterPaymentInput } from '@/features/payments/types';

const mockGet = vi.fn();
const mockPost = vi.fn();
const enabled = vi.hoisted(() => ({ offline: false, cancelSepay: false }));

vi.mock('@/features/payments/paymentWritePolicy', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/payments/paymentWritePolicy')>()),
  realPaymentWrites: enabled,
}));

// Giả lập chạy với BE thật (VITE_USE_MOCK=false)
vi.mock('@/shared/api/httpClient', () => ({
  USE_MOCK_API: false,
  httpClient: { get: mockGet, post: mockPost },
  unwrapApiResponse: <T>(response: { data: T }) => response.data,
}));

vi.mock('@/mocks/paymentsMock', () => {
  throw new Error('Mock Payments must not be loaded in API mode');
});

const { paymentsApi, extractPdfFilename, PAYMENTS_NOT_SUPPORTED_CODE } =
  await import('@/features/payments/api/paymentsApi');
const { getPaymentDisplayState, FILTERABLE_PAYMENT_STATES } =
  await import('@/features/payments/paymentStatus');
const { PAYMENT_EXPIRED_REASON, PaymentOutcomeState } = await import('@/features/payments/types');

const counterInput = {
  viewerId: 8,
  member: {
    id: 4,
    fullName: 'Hội viên A',
    email: 'member@example.test',
    accountStatus: AccountStatus.ACTIVE,
  },
  subscription: {
    id: 31,
    membershipPackageId: 1,
    membershipPackageName: 'Gói tháng',
    status: SubscriptionStatus.PENDING_PAYMENT,
    price: 50_000,
    startDate: '2026-12-10',
    endDate: '2027-01-08',
    remainingSessions: 10,
  },
  paymentMethod: PaymentMethod.CASH,
  confirmedAmount: 50_000,
} satisfies CounterPaymentInput;

describe('payments khi chạy API thật', () => {
  afterEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    enabled.offline = false;
    enabled.cancelSepay = false;
  });

  it('khóa thu tại quầy, hủy phiên VietQR và mock retry ở chế độ API', async () => {
    await expect(paymentsApi.recordCounterPayment(counterInput)).rejects.toMatchObject({
      code: 503,
    });
    await expect(paymentsApi.cancelRealPayment(7)).rejects.toMatchObject({ code: 503 });
    await expect(paymentsApi.retryMockCheckout(7, 4)).rejects.toMatchObject({ code: 501 });
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('khi contract offline được phép, gửi đúng DTO và giữ cùng key sau timeout hoặc 409', async () => {
    enabled.offline = true;
    const paid = {
      id: 7,
      memberId: 4,
      subscriptionId: 31,
      paymentMethod: PaymentMethod.CASH,
      status: PaymentStatus.PAID,
      amount: 50_000,
    };
    mockPost
      .mockRejectedValueOnce(new ApiClientError(504, 'timeout'))
      .mockRejectedValueOnce(new ApiClientError(409, 'conflict'))
      .mockResolvedValueOnce({ data: { data: paid } });
    await expect(paymentsApi.recordCounterPayment(counterInput)).rejects.toMatchObject({
      code: 504,
    });
    await expect(paymentsApi.recordCounterPayment(counterInput)).rejects.toMatchObject({
      code: 409,
    });
    await expect(paymentsApi.recordCounterPayment(counterInput)).resolves.toMatchObject({ id: 7 });
    expect(mockPost.mock.calls).toEqual(
      Array.from({ length: 3 }, () => [
        '/api/v1/payments/offline',
        { subscriptionId: 31, paymentMethod: 'CASH', idempotencyKey: 'counter-staff-8-sub-31' },
      ]),
    );
    mockPost.mockResolvedValueOnce({ data: { data: { ...paid, amount: 60_000 } } });
    await expect(paymentsApi.recordCounterPayment(counterInput)).rejects.toMatchObject({
      code: 409,
    });
  });

  it('dùng trang zero-based và cùng bộ lọc ngày Việt Nam cho danh sách và Excel', async () => {
    const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const file = new Blob(['test workbook'], { type: mime });
    const signal = new AbortController().signal;
    const filters = {
      fromDate: '2026-12-09',
      toDate: '2026-12-10',
      memberId: 4,
      status: PaymentStatus.PAID,
    };
    const params = {
      memberId: 4,
      status: PaymentStatus.PAID,
      from: '2026-12-08T17:00:00.000Z',
      through: '2026-12-10T17:00:00.000Z',
    };
    const page = { items: [], page: 1, size: 20, totalElements: 20, totalPages: 1, last: true };
    mockGet.mockResolvedValueOnce({ data: { data: page } }).mockResolvedValueOnce({ data: file });

    await expect(paymentsApi.listStaffPayments(filters, 1, signal)).resolves.toEqual(page);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/api/v1/payments', {
      params: { ...params, page: 1, size: 20 },
      signal,
    });
    await expect(paymentsApi.exportStaffPayments(filters, signal)).resolves.toBe(file);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/api/v1/payments/export', {
      params,
      responseType: 'blob',
      headers: { Accept: mime },
      signal,
    });
    mockGet.mockResolvedValueOnce({ data: new Blob(['{}'], { type: 'application/json' }) });
    await expect(paymentsApi.exportStaffPayments(filters, signal)).rejects.toMatchObject({
      code: 502,
    });
  });

  it('gọi đúng 5 endpoint đọc Phase 1 của Member và map DTO chính xác theo BE', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: {
          code: 200,
          message: 'Success',
          data: [
            {
              id: 42,
              subscriptionId: 11,
              memberId: 4,
              memberName: 'Nguyễn Minh Quân',
              amount: 1_200_000,
              paymentMethod: PaymentMethod.BANK_TRANSFER,
              status: PaymentStatus.PAID,
              transactionReference: 'REF-42',
              checkoutUrl: null,
              paidAt: '2026-12-08T02:00:00Z',
              createdAt: '2026-12-08T01:55:00Z',
              expiresAt: null,
              cancelledAt: null,
              failureReason: null,
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: 200,
          message: 'Success',
          data: {
            id: 42,
            subscriptionId: 11,
            memberId: 4,
            memberName: 'Nguyễn Minh Quân',
            amount: 1_200_000,
            paymentMethod: PaymentMethod.ONLINE,
            status: PaymentStatus.PENDING,
            transactionReference: 'PAYOS-LINK-1',
            checkoutUrl: 'https://stub.local/pay/42',
            paidAt: null,
            createdAt: '2026-12-08T01:55:00Z',
            expiresAt: '2026-12-08T02:10:00Z',
            cancelledAt: null,
            failureReason: null,
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: 200,
          message: 'Success',
          data: [
            {
              id: 11,
              membershipPackageId: 3,
              membershipPackageName: 'Gói Quý Pro',
              status: SubscriptionStatus.SCHEDULED,
              price: 1_200_000,
              startDate: '2026-12-10',
              endDate: '2027-03-09',
              remainingSessions: null,
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: 200,
          message: 'Success',
          data: [
            {
              id: 7,
              paymentId: 42,
              subscriptionId: 11,
              invoiceNumber: 'INV-000000000042',
              totalAmount: 1_200_000,
              issuedAt: '2026-12-08T02:00:05Z',
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: 200,
          message: 'Success',
          data: {
            id: 7,
            paymentId: 42,
            subscriptionId: 11,
            invoiceNumber: 'INV-000000000042',
            totalAmount: 1_200_000,
            issuedAt: '2026-12-08T02:00:05Z',
          },
        },
      });

    const list = await paymentsApi.listMyRealPayments();
    expect(mockGet).toHaveBeenNthCalledWith(1, '/api/v1/payments/me');
    expect(list).toEqual([
      {
        id: 42,
        subscriptionId: 11,
        memberId: 4,
        memberName: 'Nguyễn Minh Quân',
        amount: 1_200_000,
        method: PaymentMethod.BANK_TRANSFER,
        status: PaymentStatus.PAID,
        provider: null,
        transactionReference: 'REF-42',
        checkoutUrl: null,
        paidAt: '2026-12-08T02:00:00Z',
        createdAt: '2026-12-08T01:55:00Z',
        expiresAt: null,
        cancelledAt: null,
        failureReason: null,
      },
    ]);

    const detail = await paymentsApi.getRealPaymentById(42);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/api/v1/payments/42');
    expect(detail.method).toBe(PaymentMethod.ONLINE);
    expect(detail.checkoutUrl).toBe('https://stub.local/pay/42');
    expect(detail.expiresAt).toBe('2026-12-08T02:10:00Z');

    const subs = await paymentsApi.listMySubscriptions();
    expect(mockGet).toHaveBeenNthCalledWith(3, '/api/v1/subscriptions/me');
    expect(subs[0]?.status).toBe(SubscriptionStatus.SCHEDULED);
    expect(subs[0]?.remainingSessions).toBeNull();

    const invoices = await paymentsApi.listMyInvoices();
    expect(mockGet).toHaveBeenNthCalledWith(4, '/api/v1/invoices/me');
    expect(invoices[0]?.invoiceNumber).toBe('INV-000000000042');

    const invoice = await paymentsApi.getInvoiceByPaymentId(42);
    expect(mockGet).toHaveBeenNthCalledWith(5, '/api/v1/invoices/payments/42');
    expect(invoice.paymentId).toBe(42);
  });

  it('gọi POST /api/v1/payments/online/checkout đúng contract Phase 2 và map PaymentResponseDto', async () => {
    mockPost.mockResolvedValueOnce({
      data: {
        code: 201,
        message: 'Checkout created successfully',
        data: {
          id: 55,
          subscriptionId: 11,
          memberId: 4,
          memberName: 'Nguyễn Minh Quân',
          amount: 1_200_000,
          paymentMethod: PaymentMethod.ONLINE,
          status: PaymentStatus.PENDING,
          provider: 'SEPAY',
          transactionReference: 'DH55',
          checkoutUrl:
            'https://qr.sepay.vn/img?acc=0123456789&bank=MBBank&amount=1200000&des=DH55&template=compact',
          paidAt: null,
          createdAt: '2026-12-08T04:00:00Z',
          expiresAt: '2026-12-08T04:15:00Z',
          cancelledAt: null,
          failureReason: null,
        },
      },
    });

    const result = await paymentsApi.createSePayCheckout({
      subscriptionId: 11,
      idempotencyKey: 'sepay-sub-11-attempt-1',
    });
    expect(mockPost).toHaveBeenCalledExactlyOnceWith('/api/v1/payments/online/checkout', {
      subscriptionId: 11,
      idempotencyKey: 'sepay-sub-11-attempt-1',
    });
    expect(result).toEqual({
      id: 55,
      subscriptionId: 11,
      memberId: 4,
      memberName: 'Nguyễn Minh Quân',
      amount: 1_200_000,
      method: PaymentMethod.ONLINE,
      status: PaymentStatus.PENDING,
      provider: 'SEPAY',
      transactionReference: 'DH55',
      checkoutUrl:
        'https://qr.sepay.vn/img?acc=0123456789&bank=MBBank&amount=1200000&des=DH55&template=compact',
      paidAt: null,
      createdAt: '2026-12-08T04:00:00Z',
      expiresAt: '2026-12-08T04:15:00Z',
      cancelledAt: null,
      failureReason: null,
    });
  });

  it('tải hóa đơn PDF thật qua GET /api/v1/invoices/payments/{id}/export và xử lý tên tệp an toàn', async () => {
    const pdfBlob = new Blob(['%PDF-1.4 sample'], { type: 'application/pdf' });
    mockGet.mockResolvedValueOnce({
      data: pdfBlob,
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': 'attachment; filename="INV-000000000042.pdf"',
      },
    });

    const downloaded = await paymentsApi.downloadInvoicePdfByPayment(42);
    expect(mockGet).toHaveBeenCalledWith('/api/v1/invoices/payments/42/export', {
      responseType: 'blob',
      headers: { Accept: 'application/pdf' },
    });
    expect(downloaded.blob).toBe(pdfBlob);
    expect(downloaded.filename).toBe('INV-000000000042.pdf');
    expect(extractPdfFilename('attachment; filename="../../evil.pdf"', 'fallback.pdf')).toBe(
      '....evil.pdf',
    );

    mockGet.mockResolvedValueOnce({
      data: new Blob(['<html>error</html>'], { type: 'text/html' }),
      headers: { 'content-type': 'text/html' },
    });
    await expect(paymentsApi.downloadInvoicePdfByPayment(42)).rejects.toMatchObject({
      code: 502,
    });
  });

  it('khi contract hủy được phép, gửi reason và map trạng thái BE trả về', async () => {
    enabled.cancelSepay = true;
    mockPost.mockResolvedValueOnce({
      data: {
        code: 200,
        message: 'Payment cancelled',
        data: {
          id: 55,
          subscriptionId: 11,
          memberId: 4,
          memberName: 'Nguyễn Minh Quân',
          amount: 1_200_000,
          paymentMethod: PaymentMethod.ONLINE,
          status: PaymentStatus.FAILED,
          transactionReference: 'DH55',
          checkoutUrl:
            'https://qr.sepay.vn/img?acc=0123456789&bank=MBBank&amount=1200000&des=DH55&template=compact',
          paidAt: null,
          createdAt: '2026-12-08T04:00:00Z',
          expiresAt: '2026-12-08T04:15:00Z',
          cancelledAt: '2026-12-08T04:03:00Z',
          failureReason: 'Member cancelled',
        },
      },
    });

    const cancelled = await paymentsApi.cancelRealPayment(55, { reason: 'Member cancelled' });
    expect(mockPost).toHaveBeenCalledExactlyOnceWith('/api/v1/payments/55/cancel', {
      reason: 'Member cancelled',
    });
    expect(cancelled.status).toBe(PaymentStatus.FAILED);
    expect(cancelled.cancelledAt).toBe('2026-12-08T04:03:00Z');
    expect(cancelled.failureReason).toBe('Member cancelled');
  });

  it('báo 501 khi gọi các thao tác mock trong chế độ API thật', async () => {
    const error = await paymentsApi.list({}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiClientError);
    expect((error as ApiClientError).code).toBe(PAYMENTS_NOT_SUPPORTED_CODE);
    expect((error as ApiClientError).message).toMatch(/chưa tích hợp API/);

    const actions = [
      paymentsApi.listMine(4),
      paymentsApi.getById(9001, 4),
      paymentsApi.getCheckout(9001, 4),
      paymentsApi.getCheckoutBySubscription(501, 4),
      paymentsApi.cancel(9001, 4),
      paymentsApi.simulate(9001, 4, 'PAID'),
    ];
    await Promise.all(
      actions.map((action) =>
        expect(action).rejects.toMatchObject({ code: PAYMENTS_NOT_SUPPORTED_CODE }),
      ),
    );
  });

  it('suy nhãn Đã hủy / Hết hạn chỉ từ cancelledAt và failureReason mà BE trả về', () => {
    expect(getPaymentDisplayState({ status: PaymentStatus.FAILED })).toBe(PaymentStatus.FAILED);
    expect(
      getPaymentDisplayState({ status: PaymentStatus.FAILED, cancelledAt: '2026-12-08T04:03:00Z' }),
    ).toBe(PaymentOutcomeState.CANCELLED);
    expect(
      getPaymentDisplayState({
        status: PaymentStatus.FAILED,
        failureReason: PAYMENT_EXPIRED_REASON,
      }),
    ).toBe(PaymentOutcomeState.EXPIRED);
  });

  it('ô lọc trạng thái chỉ gồm trạng thái BE có thể lọc', () => {
    expect(FILTERABLE_PAYMENT_STATES).toEqual([
      PaymentStatus.PENDING,
      PaymentStatus.RECONCILIATION_REQUIRED,
      PaymentStatus.PAID,
      PaymentStatus.FAILED,
      PaymentStatus.REFUNDED,
    ]);
  });
});
