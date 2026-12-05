import { describe, expect, it, vi } from 'vitest';
import { PaymentStatus } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';

// Giả lập chạy với BE thật (VITE_USE_MOCK=false)
vi.mock('@/shared/api/httpClient', () => ({
  USE_MOCK_API: false,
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
  it('báo rõ BE dev chưa có API thay vì gọi endpoint chưa thống nhất', async () => {
    const error = await paymentsApi.list({}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiClientError);
    expect((error as ApiClientError).code).toBe(PAYMENTS_NOT_SUPPORTED_CODE);
    expect((error as ApiClientError).message).toMatch(/chưa tích hợp API/);
  });

  it('chặn cả thao tác đọc và ghi, kể cả gọi API client trực tiếp', async () => {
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
      id: 1,
      subscriptionId: 1,
      memberId: 4,
      memberName: 'Test',
      memberEmail: 'test@sportcore.vn',
      packageName: 'Gói test',
      amount: 100_000,
      method: 'ONLINE',
      status: PaymentStatus.FAILED,
      mockUiState: MockPaymentUiState.CANCELLED,
      orderCode: '1',
      transactionReference: null,
      receivedByName: null,
      createdAt: '2026-12-05T01:00:00Z',
      paidAt: null,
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
