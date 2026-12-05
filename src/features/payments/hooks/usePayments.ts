import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PaymentStatus } from '@/shared/constants/enums';
import { paymentsApi } from '@/features/payments/api/paymentsApi';
import { getPaymentDisplayState } from '@/features/payments/paymentStatus';
import type { PaymentItem, PaymentListQuery } from '@/features/payments/types';

export const PAYMENT_QUERY_KEYS = {
  all: ['payments'] as const,
  list: (query: PaymentListQuery) => ['payments', 'list', query] as const,
  mine: (memberId: number) => ['payments', 'mine', memberId] as const,
  detail: (paymentId: number, memberId: number) =>
    ['payments', 'detail', memberId, paymentId] as const,
  checkout: (paymentId: number, memberId: number) =>
    ['payments', 'checkout', memberId, paymentId] as const,
};

// Đọc lại nguồn mock trong khi vẫn có giao dịch chờ kết quả hoặc chờ hết hạn.
export const PAYMENT_POLL_MS = 3000;

function isStillPending(payment: PaymentItem | undefined): boolean {
  return payment !== undefined && getPaymentDisplayState(payment) === PaymentStatus.PENDING;
}

// Lỗi "chưa hỗ trợ" / 403 / 404 không tự hết khi thử lại nên không retry
const noRetry = { retry: false } as const;

export function usePaymentsList(query: PaymentListQuery) {
  return useQuery({
    queryKey: PAYMENT_QUERY_KEYS.list(query),
    queryFn: () => paymentsApi.list(query),
    refetchInterval: (q) => (q.state.data?.some(isStillPending) ? PAYMENT_POLL_MS : false),
    ...noRetry,
  });
}

export function useMyPayments(memberId: number) {
  return useQuery({
    queryKey: PAYMENT_QUERY_KEYS.mine(memberId),
    queryFn: () => paymentsApi.listMine(memberId),
    refetchInterval: (q) => (q.state.data?.some(isStillPending) ? PAYMENT_POLL_MS : false),
    ...noRetry,
  });
}

export function usePayment(paymentId: number, memberId: number) {
  return useQuery({
    queryKey: PAYMENT_QUERY_KEYS.detail(paymentId, memberId),
    staleTime: 0,
    queryFn: () => paymentsApi.getById(paymentId, memberId),
    refetchInterval: (q) => (isStillPending(q.state.data) ? PAYMENT_POLL_MS : false),
    ...noRetry,
  });
}

export function usePaymentCheckout(paymentId: number, memberId: number) {
  return useQuery({
    queryKey: PAYMENT_QUERY_KEYS.checkout(paymentId, memberId),
    staleTime: 0,
    queryFn: () => paymentsApi.getCheckout(paymentId, memberId),
    refetchInterval: (q) => (isStillPending(q.state.data?.payment) ? PAYMENT_POLL_MS : false),
    ...noRetry,
  });
}

export function useCancelPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { paymentId: number; memberId: number }) =>
      paymentsApi.cancel(params.paymentId, params.memberId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: PAYMENT_QUERY_KEYS.all }),
  });
}

export function useSimulatePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { paymentId: number; memberId: number; outcome: 'PAID' | 'EXPIRED' }) =>
      paymentsApi.simulate(params.paymentId, params.memberId, params.outcome),
    onSettled: () => queryClient.invalidateQueries({ queryKey: PAYMENT_QUERY_KEYS.all }),
  });
}
