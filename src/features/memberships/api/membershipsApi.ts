import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import { AccountStatus, UserRole } from '@/shared/constants/enums';
import type { ApiResponse, PaginatedData } from '@/shared/types/api';
import type {
  CreateSubscriptionPayload,
  MemberLookupOption,
  MembershipPackage,
  MembershipPackagePayload,
  MemberSubscription,
} from '@/features/memberships/types';

async function loadMembershipsMock() {
  return import('@/mocks/membershipsMock');
}

interface UserSummaryDto {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  accountStatus: AccountStatus;
}

export const membershipsApi = {
  /** GET /api/v1/membership-packages — danh sách gói đang mở bán */
  async listActivePackages(): Promise<MembershipPackage[]> {
    if (USE_MOCK_API) {
      const { mockListActivePackages } = await loadMembershipsMock();
      return unwrapApiResponse(await mockListActivePackages());
    }
    const { data } = await httpClient.get<ApiResponse<MembershipPackage[]>>(
      '/api/v1/membership-packages',
    );
    return unwrapApiResponse(data);
  },

  /** GET /api/v1/membership-packages/manage — toàn bộ gói chưa xóa mềm (MANAGER) */
  async listPackagesForManager(): Promise<MembershipPackage[]> {
    if (USE_MOCK_API) {
      const { mockListPackagesForManager } = await loadMembershipsMock();
      return unwrapApiResponse(await mockListPackagesForManager());
    }
    const { data } = await httpClient.get<ApiResponse<MembershipPackage[]>>(
      '/api/v1/membership-packages/manage',
    );
    return unwrapApiResponse(data);
  },

  /** POST /api/v1/membership-packages — tạo gói mới (MANAGER) */
  async createPackage(payload: MembershipPackagePayload): Promise<MembershipPackage> {
    if (USE_MOCK_API) {
      const { mockCreatePackage } = await loadMembershipsMock();
      return unwrapApiResponse(await mockCreatePackage(payload));
    }
    const { data } = await httpClient.post<ApiResponse<MembershipPackage>>(
      '/api/v1/membership-packages',
      payload,
    );
    return unwrapApiResponse(data);
  },

  /** PUT /api/v1/membership-packages/{id} — cập nhật gói (MANAGER) */
  async updatePackage(id: number, payload: MembershipPackagePayload): Promise<MembershipPackage> {
    if (USE_MOCK_API) {
      const { mockUpdatePackage } = await loadMembershipsMock();
      return unwrapApiResponse(await mockUpdatePackage(id, payload));
    }
    const { data } = await httpClient.put<ApiResponse<MembershipPackage>>(
      `/api/v1/membership-packages/${id}`,
      payload,
    );
    return unwrapApiResponse(data);
  },

  /** DELETE /api/v1/membership-packages/{id} — xóa mềm gói (MANAGER) */
  async deletePackage(id: number): Promise<void> {
    if (USE_MOCK_API) {
      const { mockDeletePackage } = await loadMembershipsMock();
      await mockDeletePackage(id);
      return;
    }
    await httpClient.delete<ApiResponse<null>>(`/api/v1/membership-packages/${id}`);
  },

  /** GET /api/v1/subscriptions/me — danh sách gói của học viên đang đăng nhập (MEMBER) */
  async listMySubscriptions(memberId: number): Promise<MemberSubscription[]> {
    if (USE_MOCK_API) {
      const { mockListSubscriptionsForMember } = await loadMembershipsMock();
      return unwrapApiResponse(await mockListSubscriptionsForMember(memberId));
    }
    const { data } = await httpClient.get<ApiResponse<MemberSubscription[]>>(
      '/api/v1/subscriptions/me',
    );
    return unwrapApiResponse(data);
  },

  /** POST /api/v1/subscriptions — học viên tự mua gói mới (MEMBER) */
  async createMySubscription(
    memberId: number,
    payload: CreateSubscriptionPayload,
  ): Promise<MemberSubscription> {
    if (USE_MOCK_API) {
      const { mockCreateSubscription } = await loadMembershipsMock();
      return unwrapApiResponse(await mockCreateSubscription(memberId, payload));
    }
    const { data } = await httpClient.post<ApiResponse<MemberSubscription>>(
      '/api/v1/subscriptions',
      payload,
    );
    return unwrapApiResponse(data);
  },

  /** POST /api/v1/subscriptions/{subscriptionId}/renew — học viên tự gia hạn gói (MEMBER) */
  async renewMySubscription(memberId: number, subscriptionId: number): Promise<MemberSubscription> {
    if (USE_MOCK_API) {
      const { mockRenewSubscription } = await loadMembershipsMock();
      return unwrapApiResponse(await mockRenewSubscription(memberId, subscriptionId));
    }
    const { data } = await httpClient.post<ApiResponse<MemberSubscription>>(
      `/api/v1/subscriptions/${subscriptionId}/renew`,
    );
    return unwrapApiResponse(data);
  },

  /**
   * POST /api/v1/subscriptions/{subscriptionId}/cancel — hủy gói đang chờ thanh toán
   * (MEMBER: gói của mình; MANAGER/RECEPTIONIST: gói của học viên). Không có body.
   * BE đồng thời đóng các giao dịch PENDING của gói thành FAILED ("Subscription cancelled").
   * `memberId` chỉ dùng cho mock; API thật xác định chủ gói theo token và subscriptionId.
   */
  async cancelPendingSubscription(
    memberId: number,
    subscriptionId: number,
  ): Promise<MemberSubscription> {
    if (USE_MOCK_API) {
      const { mockCancelPendingSubscription } = await import('@/mocks/paymentsMock');
      return unwrapApiResponse(await mockCancelPendingSubscription(memberId, subscriptionId));
    }
    const { data } = await httpClient.post<ApiResponse<MemberSubscription>>(
      `/api/v1/subscriptions/${subscriptionId}/cancel`,
    );
    return unwrapApiResponse(data);
  },

  /** GET /api/v1/subscriptions/members/{memberId} — xem gói của 1 học viên (MANAGER/RECEPTIONIST) */
  async listMemberSubscriptions(memberId: number): Promise<MemberSubscription[]> {
    if (USE_MOCK_API) {
      const { mockListSubscriptionsForMember } = await loadMembershipsMock();
      return unwrapApiResponse(await mockListSubscriptionsForMember(memberId));
    }
    const { data } = await httpClient.get<ApiResponse<MemberSubscription[]>>(
      `/api/v1/subscriptions/members/${memberId}`,
    );
    return unwrapApiResponse(data);
  },

  /** POST /api/v1/subscriptions/members/{memberId} — mua gói hộ học viên tại quầy (MANAGER/RECEPTIONIST) */
  async createSubscriptionForMember(
    memberId: number,
    payload: CreateSubscriptionPayload,
  ): Promise<MemberSubscription> {
    if (USE_MOCK_API) {
      const { mockCreateSubscription } = await loadMembershipsMock();
      return unwrapApiResponse(await mockCreateSubscription(memberId, payload));
    }
    const { data } = await httpClient.post<ApiResponse<MemberSubscription>>(
      `/api/v1/subscriptions/members/${memberId}`,
      payload,
    );
    return unwrapApiResponse(data);
  },

  /** POST /api/v1/subscriptions/members/{memberId}/{subscriptionId}/renew — gia hạn hộ học viên (MANAGER/RECEPTIONIST) */
  async renewSubscriptionForMember(
    memberId: number,
    subscriptionId: number,
  ): Promise<MemberSubscription> {
    if (USE_MOCK_API) {
      const { mockRenewSubscription } = await loadMembershipsMock();
      return unwrapApiResponse(await mockRenewSubscription(memberId, subscriptionId));
    }
    const { data } = await httpClient.post<ApiResponse<MemberSubscription>>(
      `/api/v1/subscriptions/members/${memberId}/${subscriptionId}/renew`,
    );
    return unwrapApiResponse(data);
  },

  /** GET /api/v1/users?role=MEMBER&status=ACTIVE — tìm học viên cho quầy lễ tân / quản lý */
  async searchMembers(keyword: string): Promise<MemberLookupOption[]> {
    if (USE_MOCK_API) {
      const { mockSearchMembers } = await loadMembershipsMock();
      return unwrapApiResponse(await mockSearchMembers(keyword));
    }
    const { data } = await httpClient.get<ApiResponse<PaginatedData<UserSummaryDto>>>(
      '/api/v1/users',
      {
        params: {
          role: UserRole.MEMBER,
          status: AccountStatus.ACTIVE,
          keyword: keyword.trim() || undefined,
          page: 0,
          size: 20,
        },
      },
    );
    return unwrapApiResponse(data).items.map((item) => ({
      id: item.id,
      fullName: item.fullName,
      email: item.email,
      phone: item.phone,
      accountStatus: item.accountStatus,
    }));
  },
};
