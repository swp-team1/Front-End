import { afterEach, describe, expect, it, vi } from 'vitest';
import { PaymentMethod, PaymentStatus, SubscriptionStatus } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';

const mockGet = vi.fn();

// Giả lập chạy với BE thật (VITE_USE_MOCK=false)
vi.mock('@/shared/api/httpClient', () => ({
  USE_MOCK_API: false,
  httpClient: { get: mockGet },
  unwrapApiResponse: <T>(response: { data: T }) => response.data,
}));

vi.mock('@/mocks/paymentsMock', () => {
  throw new Error('Mock Payments must not be loaded in API mode');
});

const { paymentsApi, PAYMENTS_NOT_SUPPORTED_CODE } =
  await import('@/features/payments/api/paymentsApi');
const { getPaymentDisplayState, FILTERABLE_PAYMENT_STATES } =
  await import('@/features/payments/paymentStatus');
const { MockPaymentUiState } = await import('@/features/payments/types');

describe('payments khi chạy API thật', () => {
  afterEach(() => {
    mockGet.mockReset();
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
              amount: 1_200_000,
              paymentMethod: PaymentMethod.BANK_TRANSFER,
              status: PaymentStatus.PAID,
              transactionReference: 'REF-42',
              checkoutUrl: null,
              paidAt: '2026-12-08T02:00:00Z',
              createdAt: '2026-12-08T01:55:00Z',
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
            amount: 1_200_000,
            paymentMethod: PaymentMethod.ONLINE,
            status: PaymentStatus.PENDING,
            transactionReference: 'PAYOS-LINK-1',
            checkoutUrl: 'https://stub.local/pay/42',
            paidAt: null,
            createdAt: '2026-12-08T01:55:00Z',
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
        amount: 1_200_000,
        method: PaymentMethod.BANK_TRANSFER,
        status: PaymentStatus.PAID,
        transactionReference: 'REF-42',
        checkoutUrl: null,
        paidAt: '2026-12-08T02:00:00Z',
        createdAt: '2026-12-08T01:55:00Z',
      },
    ]);

    const detail = await paymentsApi.getRealPaymentById(42);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/api/v1/payments/42');
    expect(detail.method).toBe(PaymentMethod.ONLINE);
    expect(detail.checkoutUrl).toBe('https://stub.local/pay/42');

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

  it('báo 501 cho danh sách staff và các thao tác mock-only chưa có contract thật', async () => {
    const error = await paymentsApi.list({}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiClientError);
    expect((error as ApiClientError).code).toBe(PAYMENTS_NOT_SUPPORTED_CODE);
    expect((error as ApiClientError).message).toMatch(/chưa tích hợp API/);

    const actions = [
      paymentsApi.listMine(4),
      paymentsApi.getById(9001, 4),
      paymentsApi.getCheckout(9001, 4),
      paymentsApi.cancel(9001, 4),
      paymentsApi.simulate(9001, 4, 'PAID'),
    ];
    await Promise.all(
      actions.map((action) =>
        expect(action).rejects.toMatchObject({ code: PAYMENTS_NOT_SUPPORTED_CODE }),
      ),
    );
  });

  it('bỏ qua trạng thái mô phỏng, chỉ hiện trạng thái BE xác nhận', () => {
    const state = getPaymentDisplayState({
      status: PaymentStatus.FAILED,
      mockUiState: MockPaymentUiState.CANCELLED,
    });
    expect(state).toBe(PaymentStatus.FAILED);
  });

  it('ô lọc trạng thái không có trạng thái mock', () => {
    expect(FILTERABLE_PAYMENT_STATES).toEqual([
      PaymentStatus.PENDING,
      PaymentStatus.PAID,
      PaymentStatus.FAILED,
      PaymentStatus.REFUNDED,
    ]);
  });
});
