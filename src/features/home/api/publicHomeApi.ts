import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import type { ApiResponse } from '@/shared/types/api';

/** Khớp MembershipPackageResponse của endpoint công khai GET /api/v1/membership-packages. */
export interface PublicMembershipPackage {
  id: number;
  name: string;
  description: string | null;
  price: number;
  durationDays: number;
  sessionLimit: number | null;
  isActive: boolean;
}

function sortPublicPackages(items: readonly PublicMembershipPackage[]): PublicMembershipPackage[] {
  return items
    .filter((pkg) => pkg.isActive)
    .sort((a, b) => (a.price !== b.price ? a.price - b.price : a.durationDays - b.durationDays));
}

export const publicHomeApi = {
  /**
   * Đọc danh mục gói thành viên đang mở bán cho khách vãng lai (không cần JWT).
   * - `VITE_USE_MOCK=false`: gọi trực tiếp GET /api/v1/membership-packages (permitAll trên BE).
   * - `VITE_USE_MOCK=true`: dynamic import mock để không lọt dữ liệu mock vào bundle API thật.
   */
  async listActivePackages(signal?: AbortSignal): Promise<PublicMembershipPackage[]> {
    if (USE_MOCK_API) {
      const { mockListActivePackages } = await import('@/mocks/membershipsMock');
      const items = unwrapApiResponse(await mockListActivePackages());
      return sortPublicPackages(items);
    }

    const { data } = await httpClient.get<ApiResponse<PublicMembershipPackage[]>>(
      '/api/v1/membership-packages',
      signal ? { signal } : undefined,
    );
    return sortPublicPackages(unwrapApiResponse(data));
  },
};
