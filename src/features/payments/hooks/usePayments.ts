import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PaymentStatus } from '@/shared/constants/enums';
import { paymentsApi } from '@/features/payments/api/paymentsApi';
import { getPaymentDisplayState } from '@/features/payments/paymentStatus';
import type {
  CreateOnlineCheckoutRequestDto,
  PaymentItem,
  PaymentListQuery,
  StaffPaymentFilters,
  SubscriptionResponseDto,
} from '@/features/payments/types';

/** Query key prefix dùng chung với module Membership theo contract FE–FE. */
export const SUBSCRIPTION_QUERY_KEYS = {
  all: ['subscriptions'] as const,
  me: (memberId: number) => ['subscriptions', 'me', memberId] as const,
};

export const PAYMENT_QUERY_KEYS = {
  all: ['payments'] as const,
  list: (query: PaymentListQuery) => ['payments', 'list', query] as const,
  mine: (memberId: number) => ['payments', 'mine', memberId] as const,
  detail: (paymentId: number, memberId: number) =>
    ['payments', 'detail', memberId, paymentId] as const,
  checkout: (paymentId: number, memberId: number) =>
    ['payments', 'checkout', memberId, paymentId] as const,
  checkoutBySubscription: (subscriptionId: number, memberId: number) =>
    ['payments', 'checkout-subscription', memberId, subscriptionId] as const,
  realMine: (memberId: number) => ['payments', 'api', 'mine', memberId] as const,
  realDetail: (memberId: number, paymentId: number) =>
    ['payments', 'api', 'detail', memberId, paymentId] as const,
  realSubscriptions: (memberId: number) => SUBSCRIPTION_QUERY_KEYS.me(memberId),
  realInvoices: (memberId: number) => ['payments', 'api', 'invoices', memberId] as const,
  realPaymentInvoice: (memberId: number, paymentId: number) =>
    ['payments', 'api', 'invoice', memberId, paymentId] as const,
  staffList: (viewerId: number, filters: StaffPaymentFilters, page: number) =>
    ['payments', 'api', 'staff', viewerId, 'list', filters, page] as const,
  staffDetail: (viewerId: number, paymentId: number) =>
    ['payments', 'api', 'staff', viewerId, 'detail', paymentId] as const,
  staffInvoice: (viewerId: number, paymentId: number) =>
    ['payments', 'api', 'staff', viewerId, 'invoice', paymentId] as const,
};

// Chu kỳ đọc lại trạng thái giao dịch.
export const PAYMENT_POLL_MS = 3000;

function isStillPending(payment: PaymentItem | undefined): boolean {
  return payment !== undefined && getPaymentDisplayState(payment) === PaymentStatus.PENDING;
}

// staleTime 0 ở các query bên dưới: webhook SePay và quầy lễ tân đổi trạng thái từ bên ngoài, nên mở
// lại màn hình là phải đọc lại, không dùng bản lưu 60 giây mặc định của App.
// Lỗi "chưa hỗ trợ" / 403 / 404 không tự hết khi thử lại nên không retry
const noRetry = { retry: false } as const;

export function useStaffPayments(viewerId: number, filters: StaffPaymentFilters, page: number) {
  return useQuery({
    queryKey: PAYMENT_QUERY_KEYS.staffList(viewerId, filters, page),
    staleTime: 0,
    queryFn: ({ signal }) => paymentsApi.listStaffPayments(filters, page, signal),
    ...noRetry,
  });
}

export function usePaymentsList(query: PaymentListQuery) {
  return useQuery({
    queryKey: PAYMENT_QUERY_KEYS.list(query),
    queryFn: () => paymentsApi.list(query),
    // Giao dịch có thể đổi trạng thái rồi mới khớp bộ lọc hiện tại.
    refetchInterval: PAYMENT_POLL_MS,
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

export function usePaymentCheckoutBySubscription(
  subscriptionId: number,
  memberId: number,
  subscriptionSnapshot?: SubscriptionResponseDto,
) {
  return useQuery({
    queryKey: PAYMENT_QUERY_KEYS.checkoutBySubscription(subscriptionId, memberId),
    staleTime: 0,
    queryFn: () =>
      paymentsApi.getCheckoutBySubscription(subscriptionId, memberId, subscriptionSnapshot),
    refetchInterval: (q) => (isStillPending(q.state.data?.payment) ? PAYMENT_POLL_MS : false),
    ...noRetry,
  });
}

export function useMyRealPayments(memberId: number, options?: { pollWhilePending?: boolean }) {
  const pollWhilePending = options?.pollWhilePending ?? false;
  return useQuery({
    queryKey: PAYMENT_QUERY_KEYS.realMine(memberId),
    staleTime: 0,
    queryFn: () => paymentsApi.listMyRealPayments(),
    // Checkout cần thấy giao dịch khác của cùng gói đổi trạng thái (ví dụ tiền đến muộn vào phiên đã hủy).
    // Nếu lần đọc đầu thất bại (chưa có dữ liệu) thì tự thử lại để QR không bị ẩn mãi.
    refetchInterval: pollWhilePending
      ? (q) =>
          q.state.data === undefined || q.state.data.some((p) => p.status === PaymentStatus.PENDING)
            ? PAYMENT_POLL_MS
            : false
      : false,
    ...noRetry,
  });
}

export function useRealPaymentDetail(
  memberId: number,
  paymentId: number,
  options?: { enabled?: boolean; pollWhilePending?: boolean; scope?: 'staff' },
) {
  const enabled = options?.enabled ?? true;
  const pollWhilePending = options?.pollWhilePending ?? false;
  return useQuery({
    queryKey:
      options?.scope === 'staff'
        ? PAYMENT_QUERY_KEYS.staffDetail(memberId, paymentId)
        : PAYMENT_QUERY_KEYS.realDetail(memberId, paymentId),
    staleTime: 0,
    enabled,
    queryFn: () => paymentsApi.getRealPaymentById(paymentId),
    refetchInterval: pollWhilePending
      ? (q) => (q.state.data?.status === PaymentStatus.PENDING ? PAYMENT_POLL_MS : false)
      : false,
    ...noRetry,
  });
}

export function useMySubscriptions(memberId: number, options?: { retryWhileFailed?: boolean }) {
  const retryWhileFailed = options?.retryWhileFailed ?? false;
  return useQuery({
    queryKey: PAYMENT_QUERY_KEYS.realSubscriptions(memberId),
    staleTime: 0,
    queryFn: () => paymentsApi.listMySubscriptions(),
    // Chỉ khi chưa có dữ liệu nào (lần đọc đầu lỗi) mới thử lại định kỳ.
    refetchInterval: retryWhileFailed
      ? (q) => (q.state.status === 'error' && q.state.data === undefined ? PAYMENT_POLL_MS : false)
      : false,
    ...noRetry,
  });
}

export function useMyInvoices(memberId: number) {
  return useQuery({
    queryKey: PAYMENT_QUERY_KEYS.realInvoices(memberId),
    staleTime: 0,
    queryFn: () => paymentsApi.listMyInvoices(),
    ...noRetry,
  });
}

export function usePaymentInvoice(
  memberId: number,
  paymentId: number,
  enabled: boolean,
  scope?: 'staff',
) {
  return useQuery({
    queryKey:
      scope === 'staff'
        ? PAYMENT_QUERY_KEYS.staffInvoice(memberId, paymentId)
        : PAYMENT_QUERY_KEYS.realPaymentInvoice(memberId, paymentId),
    staleTime: 0,
    enabled,
    queryFn: () => paymentsApi.getInvoiceByPaymentId(paymentId),
    ...noRetry,
  });
}

export function useCreateSePayCheckout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateOnlineCheckoutRequestDto) =>
      paymentsApi.createSePayCheckout(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PAYMENT_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_QUERY_KEYS.all });
    },
  });
}

export function useCancelPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { paymentId: number; memberId: number }) =>
      paymentsApi.cancel(params.paymentId, params.memberId),
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: PAYMENT_QUERY_KEYS.all }),
        queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_QUERY_KEYS.all }),
      ]);
    },
  });
}

export function useSimulatePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { paymentId: number; memberId: number; outcome: 'PAID' | 'EXPIRED' }) =>
      paymentsApi.simulate(params.paymentId, params.memberId, params.outcome),
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: PAYMENT_QUERY_KEYS.all }),
        queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_QUERY_KEYS.all }),
      ]);
    },
  });
}
