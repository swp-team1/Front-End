import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { membershipsApi } from '@/features/memberships/api/membershipsApi';
import type {
  CreateSubscriptionPayload,
  MembershipPackagePayload,
} from '@/features/memberships/types';

/**
 * Contract query key với module Payment:
 * - Mọi query danh sách subscription bắt buộc có prefix ['subscriptions'] để Payment
 *   có thể invalidateQueries({ queryKey: ['subscriptions'] }) sau khi thanh toán thành công.
 * - Key của member hiện tại trùng ['subscriptions', 'me', memberId] với SUBSCRIPTION_QUERY_KEYS.me.
 */
export const MEMBERSHIP_QUERY_KEYS = {
  packagesAll: ['membership-packages'] as const,
  activePackages: ['membership-packages', 'active'] as const,
  managerPackages: ['membership-packages', 'manage'] as const,
  subscriptionsAll: ['subscriptions'] as const,
  mySubscriptions: (memberId: number) => ['subscriptions', 'me', memberId] as const,
  memberSubscriptions: (memberId: number) => ['subscriptions', 'member', memberId] as const,
  memberLookup: (keyword: string) => ['membership-member-lookup', keyword] as const,
};

export function useActivePackages(enabled = true) {
  return useQuery({
    queryKey: MEMBERSHIP_QUERY_KEYS.activePackages,
    queryFn: () => membershipsApi.listActivePackages(),
    enabled,
  });
}

export function useManagerPackages(enabled = true) {
  return useQuery({
    queryKey: MEMBERSHIP_QUERY_KEYS.managerPackages,
    queryFn: () => membershipsApi.listPackagesForManager(),
    enabled,
  });
}

export function useCreatePackage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: MembershipPackagePayload) => membershipsApi.createPackage(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MEMBERSHIP_QUERY_KEYS.packagesAll });
    },
  });
}

export function useUpdatePackage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: MembershipPackagePayload }) =>
      membershipsApi.updatePackage(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MEMBERSHIP_QUERY_KEYS.packagesAll });
    },
  });
}

export function useDeletePackage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => membershipsApi.deletePackage(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MEMBERSHIP_QUERY_KEYS.packagesAll });
    },
  });
}

export function useMySubscriptions(memberId: number | null, enabled = true) {
  return useQuery({
    queryKey: MEMBERSHIP_QUERY_KEYS.mySubscriptions(memberId ?? 0),
    queryFn: () => membershipsApi.listMySubscriptions(memberId ?? 0),
    enabled: enabled && memberId !== null && memberId > 0,
  });
}

export function useCreateMySubscription(memberId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSubscriptionPayload) =>
      membershipsApi.createMySubscription(memberId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MEMBERSHIP_QUERY_KEYS.subscriptionsAll });
    },
  });
}

export function useRenewMySubscription(memberId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (subscriptionId: number) =>
      membershipsApi.renewMySubscription(memberId, subscriptionId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MEMBERSHIP_QUERY_KEYS.subscriptionsAll });
    },
  });
}

/**
 * Hủy gói chờ thanh toán. BE đóng luôn các giao dịch PENDING của gói nên phải làm mới cả
 * ['subscriptions'] (contract Membership–Payment), ['payments'] (danh sách + checkout) và ['dashboard'].
 * Dùng onSettled để thất bại (409: trạng thái đã đổi) cũng đọc lại dữ liệu mới.
 */
export function useCancelPendingSubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, subscriptionId }: { memberId: number; subscriptionId: number }) =>
      membershipsApi.cancelPendingSubscription(memberId, subscriptionId),
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: MEMBERSHIP_QUERY_KEYS.subscriptionsAll }),
        queryClient.invalidateQueries({ queryKey: ['payments'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
  });
}

export function useMemberLookup(keyword: string, enabled = true) {
  return useQuery({
    queryKey: MEMBERSHIP_QUERY_KEYS.memberLookup(keyword),
    queryFn: () => membershipsApi.searchMembers(keyword),
    enabled,
  });
}

export function useMemberSubscriptions(memberId: number | null, enabled = true) {
  return useQuery({
    queryKey: MEMBERSHIP_QUERY_KEYS.memberSubscriptions(memberId ?? 0),
    queryFn: () => membershipsApi.listMemberSubscriptions(memberId ?? 0),
    enabled: enabled && memberId !== null && memberId > 0,
  });
}

export function useCreateSubscriptionForMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, payload }: { memberId: number; payload: CreateSubscriptionPayload }) =>
      membershipsApi.createSubscriptionForMember(memberId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MEMBERSHIP_QUERY_KEYS.subscriptionsAll });
    },
  });
}

export function useRenewSubscriptionForMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, subscriptionId }: { memberId: number; subscriptionId: number }) =>
      membershipsApi.renewSubscriptionForMember(memberId, subscriptionId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MEMBERSHIP_QUERY_KEYS.subscriptionsAll });
    },
  });
}
