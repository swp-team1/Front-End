import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import {
  AccountStatus,
  ClassSessionStatus,
  PaymentStatus,
  SupportRequestStatus,
  UserRole,
} from '@/shared/constants/enums';
import type { ApiResponse, PaginatedData } from '@/shared/types/api';
import { toDateKeyVN } from '@/shared/utils/format';
import { addDaysToDateKey } from '@/shared/utils/week';
import type {
  ClassOccupancy,
  DashboardBooking,
  DashboardMember,
  DashboardPayment,
  DashboardSession,
  DashboardSubscription,
  DashboardSupportRequest,
  PaymentQueue,
  RevenueOverview,
  RevenuePoint,
  RevenueSummary,
} from '@/features/dashboard/types';

/** Số ngày của biểu đồ doanh thu, tính cả hôm nay. */
const REVENUE_DAYS = 14;

async function get<T>(
  url: string,
  params: Record<string, string | number> | undefined,
  signal?: AbortSignal,
): Promise<T> {
  const { data } = await httpClient.get<ApiResponse<T>>(url, { params, signal });
  return unwrapApiResponse(data);
}

/** Trang tổng quan chỉ đọc dữ liệu. Mọi thao tác ghi nằm ở trang của từng module. */
export const dashboardApi = {
  /** MANAGER, RECEPTIONIST: giao dịch theo trạng thái, mới nhất trước. */
  async listPayments(status: PaymentStatus, signal?: AbortSignal): Promise<PaymentQueue> {
    if (USE_MOCK_API) {
      const { mockFetchPayments } = await import('@/mocks/paymentsMock');
      const items = unwrapApiResponse(await mockFetchPayments({ status }));
      return { total: items.length, items: items.slice(0, 5) };
    }
    const page = await get<PaginatedData<DashboardPayment>>(
      '/api/v1/payments',
      { status, page: 0, size: 5 },
      signal,
    );
    return { total: page.totalElements, items: page.items };
  },

  /** MANAGER, RECEPTIONIST: yêu cầu hỗ trợ ở trạng thái OPEN. */
  async listOpenSupport(signal?: AbortSignal): Promise<DashboardSupportRequest[]> {
    if (USE_MOCK_API) {
      const { mockFetchSupportTickets } = await import('@/mocks/supportMock');
      return unwrapApiResponse(
        await mockFetchSupportTickets({ status: SupportRequestStatus.OPEN }),
      );
    }
    return get('/api/v1/support-requests', { status: SupportRequestStatus.OPEN }, signal);
  },

  /** Mọi vai trò. Có coachId thì BE trả các buổi người đó dạy chính hoặc dạy thay. */
  async listWeekSessions(
    weekStart: string,
    coachId?: number,
    signal?: AbortSignal,
  ): Promise<DashboardSession[]> {
    if (USE_MOCK_API) {
      const { mockListWeeklyClassSessions } = await import('@/mocks/scheduleMock');
      return unwrapApiResponse(await mockListWeeklyClassSessions({ weekStart, coachId }));
    }
    return get(
      '/api/v1/class-sessions/weekly',
      coachId === undefined ? { weekStart } : { weekStart, coachId },
      signal,
    );
  },

  async getSession(id: number, signal?: AbortSignal): Promise<DashboardSession> {
    if (USE_MOCK_API) {
      const { mockBookingSession } = await import('@/mocks/bookingMock');
      return unwrapApiResponse(mockBookingSession(id));
    }
    return get(`/api/v1/class-sessions/${id}`, undefined, signal);
  },

  /** MANAGER */
  async getRevenueOverview(signal?: AbortSignal): Promise<RevenueOverview> {
    if (USE_MOCK_API) {
      const { mockFetchManagerAnalyticsReport } = await import('@/mocks/reportsMock');
      const report = unwrapApiResponse(await mockFetchManagerAnalyticsReport('this_month'));
      return {
        rangeLabel: report.periodLabel.toLowerCase(),
        summary: {
          paidRevenue: report.kpi.monthlyRevenueVnd,
          paidTransactions: null,
          activeMembers: report.kpi.totalActiveMembers,
          confirmedBookings: null,
        },
        points: report.revenueSeries.monthly.map((point) => ({
          period: point.label,
          revenue: point.revenueVnd,
        })),
      };
    }
    const endDate = toDateKeyVN();
    const startDate = addDaysToDateKey(endDate, 1 - REVENUE_DAYS);
    const [summary, points] = await Promise.all([
      get<RevenueSummary>('/api/v1/reports/revenue', { startDate, endDate }, signal),
      get<RevenuePoint[]>(
        '/api/v1/reports/revenue/series',
        { startDate, endDate, granularity: 'DAY' },
        signal,
      ),
    ]);
    return { rangeLabel: `${REVENUE_DAYS} ngày qua`, summary, points };
  },

  /** MANAGER */
  async listOccupancy(weekStart: string, signal?: AbortSignal): Promise<ClassOccupancy[]> {
    if (USE_MOCK_API) {
      const { mockListWeeklyClassSessions } = await import('@/mocks/scheduleMock');
      const sessions = unwrapApiResponse(await mockListWeeklyClassSessions({ weekStart }));
      const classes = new Map<number, ClassOccupancy>();
      for (const session of sessions) {
        if (session.status === ClassSessionStatus.CANCELLED) continue;
        const occupancy = classes.get(session.sportClassId) ?? {
          sportClassId: session.sportClassId,
          sportClassName: session.sportClassName,
          totalCapacity: 0,
          totalBookings: 0,
          occupancyRatePercent: 0,
        };
        occupancy.totalCapacity += session.capacity;
        occupancy.totalBookings += session.currentBookings;
        occupancy.occupancyRatePercent = occupancy.totalCapacity
          ? (occupancy.totalBookings / occupancy.totalCapacity) * 100
          : 0;
        classes.set(session.sportClassId, occupancy);
      }
      return [...classes.values()].sort((a, b) => b.occupancyRatePercent - a.occupancyRatePercent);
    }
    return get(
      '/api/v1/reports/classes/occupancy',
      { startDate: weekStart, endDate: addDaysToDateKey(weekStart, 6) },
      signal,
    );
  },

  /** MEMBER */
  async listMySubscriptions(
    memberId: number,
    signal?: AbortSignal,
  ): Promise<DashboardSubscription[]> {
    if (USE_MOCK_API) {
      const { mockBookingSubscriptions } = await import('@/mocks/bookingMock');
      const { mockListSubscriptionsForMember } = await import('@/mocks/membershipsMock');
      // bookingMock đã trừ số buổi theo các chỗ vừa đặt, membershipsMock giữ giá gói.
      const [subscriptions, credits] = await Promise.all([
        mockListSubscriptionsForMember(memberId).then(unwrapApiResponse),
        mockBookingSubscriptions(memberId).then(unwrapApiResponse),
      ]);
      return subscriptions.map((item) => ({
        ...item,
        remainingSessions:
          credits.find((credit) => credit.id === item.id)?.remainingSessions ??
          item.remainingSessions,
      }));
    }
    return get('/api/v1/subscriptions/me', undefined, signal);
  },

  /** MEMBER */
  async listMyPayments(memberId: number, signal?: AbortSignal): Promise<DashboardPayment[]> {
    if (USE_MOCK_API) {
      const { mockFetchMyPayments } = await import('@/mocks/paymentsMock');
      return unwrapApiResponse(await mockFetchMyPayments(memberId));
    }
    return get('/api/v1/payments/me', undefined, signal);
  },

  /** MEMBER */
  async listMyBookings(memberId: number, signal?: AbortSignal): Promise<DashboardBooking[]> {
    if (USE_MOCK_API) {
      const { mockBookingsForMember } = await import('@/mocks/bookingMock');
      return unwrapApiResponse(mockBookingsForMember(memberId));
    }
    return get('/api/v1/bookings/me', undefined, signal);
  },

  /** RECEPTIONIST, MANAGER */
  async searchMembers(keyword: string, signal?: AbortSignal): Promise<DashboardMember[]> {
    if (USE_MOCK_API) {
      const { mockSearchMembers } = await import('@/mocks/membershipsMock');
      return unwrapApiResponse(await mockSearchMembers(keyword)).slice(0, 5);
    }
    const page = await get<PaginatedData<DashboardMember>>(
      '/api/v1/users',
      { role: UserRole.MEMBER, status: AccountStatus.ACTIVE, keyword, page: 0, size: 5 },
      signal,
    );
    return page.items;
  },

  /** RECEPTIONIST, MANAGER */
  async listMemberSubscriptions(
    memberId: number,
    signal?: AbortSignal,
  ): Promise<DashboardSubscription[]> {
    if (USE_MOCK_API) {
      const { mockListSubscriptionsForMember } = await import('@/mocks/membershipsMock');
      return unwrapApiResponse(await mockListSubscriptionsForMember(memberId));
    }
    return get(`/api/v1/subscriptions/members/${memberId}`, undefined, signal);
  },
};
