import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { paymentsApi } from '@/features/payments/api/paymentsApi';
import { PaymentStatus } from '@/shared/constants/enums';
import {
  PAYMENT_POLL_MS,
  PAYMENT_QUERY_KEYS,
  SUBSCRIPTION_QUERY_KEYS,
} from '@/features/payments/hooks/usePayments';
import type { CounterPaymentInput } from '@/features/payments/types';

export function useCounterMembers(
  viewerId: number,
  keyword: string | null,
  memberId: number | null,
) {
  const lookup = useQuery({
    queryKey: ['payments', 'counter', viewerId, 'lookup', keyword],
    queryFn: ({ signal }) => paymentsApi.searchCounterMembers(keyword ?? '', signal),
    enabled: keyword !== null,
    retry: false,
  });
  const member = useQuery({
    queryKey: ['payments', 'counter', viewerId, 'member', memberId],
    queryFn: ({ signal }) => paymentsApi.getCounterMember(memberId ?? 0, signal),
    enabled: memberId !== null,
    retry: false,
  });
  const subscriptions = useQuery({
    queryKey: ['subscriptions', 'counter', viewerId, memberId],
    queryFn: ({ signal }) => paymentsApi.listCounterSubscriptions(memberId ?? 0, signal),
    enabled: member.isSuccess,
    staleTime: 0,
    retry: false,
  });
  const memberPayments = useQuery({
    queryKey: ['payments', 'counter', viewerId, 'member-payments', memberId],
    queryFn: ({ signal }) => paymentsApi.listCounterMemberPayments(memberId ?? 0, signal),
    enabled: member.isSuccess,
    // Hội viên có thể hủy hoặc trả xong VietQR trên máy của họ khi lễ tân đang mở quầy.
    staleTime: 0,
    refetchInterval: (query) =>
      query.state.data?.some((item) => item.status === PaymentStatus.PENDING)
        ? PAYMENT_POLL_MS
        : false,
    retry: false,
  });
  return { lookup, member, subscriptions, memberPayments };
}

export function useCounterPayment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CounterPaymentInput) => paymentsApi.recordCounterPayment(input),
    retry: false,
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: PAYMENT_QUERY_KEYS.all }),
        client.invalidateQueries({ queryKey: SUBSCRIPTION_QUERY_KEYS.all }),
      ]),
  });
}

export function useCancelSePay() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason?: string }) =>
      paymentsApi.cancelRealPayment(id, { reason }),
    retry: false,
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: PAYMENT_QUERY_KEYS.all }),
        client.invalidateQueries({ queryKey: SUBSCRIPTION_QUERY_KEYS.all }),
      ]),
  });
}

export function useRetryMockCheckout(memberId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (paymentId: number) => paymentsApi.retryMockCheckout(paymentId, memberId),
    retry: false,
    onSuccess: () => client.invalidateQueries({ queryKey: PAYMENT_QUERY_KEYS.all }),
  });
}
