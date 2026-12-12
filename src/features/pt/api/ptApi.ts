import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import { AccountStatus, UserRole } from '@/shared/constants/enums';
import type { ApiResponse, PaginatedData } from '@/shared/types/api';
import type {
  PtAvailability,
  PtAvailabilityCopyRequest,
  PtAvailabilityCopyResult,
  PtAvailabilityRequest,
  PtBooking,
  PtBookingFilters,
  PtBookingRequest,
  PtCoach,
  PtSlot,
  PtSubscription,
  PtUserOption,
} from '@/features/pt/types';

type Params = Record<string, string | number | undefined>;

async function get<T>(url: string, params?: Params, signal?: AbortSignal): Promise<T> {
  const { data } = await httpClient.get<ApiResponse<T>>(url, { params, signal });
  return unwrapApiResponse(data);
}

async function post<T>(url: string, body?: unknown): Promise<T> {
  const { data } = await httpClient.post<ApiResponse<T>>(url, body);
  return unwrapApiResponse(data);
}

/**
 * BE 2f18c53: PtBookingRepository.search và CoachAvailabilityRepository.search dùng
 * "(:fromDate is null or ...)". Trên PostgreSQL, gửi fromDate hoặc toDate làm danh sách lịch hẹn
 * và lịch rảnh trả 500 ("could not determine data type of parameter"), đã tái hiện trên BE thật
 * ngày 12/12. FE không gửi hai tham số ngày, lọc ngày tại trình duyệt cho tới khi BE sửa query.
 * Các bộ lọc khác (coachId, memberId, status) vẫn gửi lên BE.
 */
function withinDates<T>(
  items: T[],
  dateOf: (item: T) => string,
  { fromDate, toDate }: { fromDate?: string; toDate?: string },
): T[] {
  return items.filter((item) => {
    const date = dateOf(item);
    return (!fromDate || date >= fromDate) && (!toDate || date <= toDate);
  });
}

const bookingDate = (booking: PtBooking) => booking.bookingDate;

/** PT 1-1 theo PtAvailabilityController và PtBookingController của BE (dev 2f18c53). */
export const ptApi = {
  /** GET /api/v1/pt/coaches: HLV đang có lịch rảnh từ hôm nay, mọi vai trò. */
  async listCoaches(signal?: AbortSignal): Promise<PtCoach[]> {
    if (USE_MOCK_API) {
      const { mockPtCoaches } = await import('@/mocks/ptMock');
      return unwrapApiResponse(await mockPtCoaches());
    }
    return get('/api/v1/pt/coaches', undefined, signal);
  },

  /**
   * GET /api/v1/pt/coaches/{coachId}/slots?date&subscriptionId: giờ trống trên lưới 15 phút.
   * Có subscriptionId thì BE lấy thời lượng đã lưu của gói (PT15).
   */
  async listSlots(
    coachId: number,
    date: string,
    subscriptionId: number,
    signal?: AbortSignal,
  ): Promise<PtSlot[]> {
    if (USE_MOCK_API) {
      const { mockPtSlots } = await import('@/mocks/ptMock');
      return unwrapApiResponse(await mockPtSlots(coachId, date, subscriptionId));
    }
    return get(`/api/v1/pt/coaches/${coachId}/slots`, { date, subscriptionId }, signal);
  },

  /** GET /api/v1/pt/availabilities: COACH chỉ thấy của mình; MANAGER, RECEPTIONIST lọc theo coachId. */
  async listAvailabilities(
    filters: { coachId?: number; fromDate: string; toDate: string },
    signal?: AbortSignal,
  ): Promise<PtAvailability[]> {
    if (USE_MOCK_API) {
      const { mockListAvailabilities } = await import('@/mocks/ptMock');
      return unwrapApiResponse(await mockListAvailabilities(filters));
    }
    const { fromDate, toDate, coachId } = filters;
    const items = await get<PtAvailability[]>('/api/v1/pt/availabilities', { coachId }, signal);
    return withinDates(items, (window) => window.availableDate, { fromDate, toDate });
  },

  /** POST /api/v1/pt/availabilities: COACH thêm cho mình, MANAGER thêm cho HLV qua coachId. */
  async createAvailability(payload: PtAvailabilityRequest): Promise<PtAvailability> {
    if (USE_MOCK_API) {
      const { mockCreateAvailability } = await import('@/mocks/ptMock');
      return unwrapApiResponse(await mockCreateAvailability(payload));
    }
    return post('/api/v1/pt/availabilities', payload);
  },

  /** POST /api/v1/pt/availabilities/copy: bỏ qua ngày đã qua và khung bị trùng. */
  async copyAvailability(payload: PtAvailabilityCopyRequest): Promise<PtAvailabilityCopyResult> {
    if (USE_MOCK_API) {
      const { mockCopyAvailability } = await import('@/mocks/ptMock');
      return unwrapApiResponse(await mockCopyAvailability(payload));
    }
    return post('/api/v1/pt/availabilities/copy', payload);
  },

  /** DELETE /api/v1/pt/availabilities/{id}: BE trả 409 nếu còn lịch hẹn đã xác nhận trong khung. */
  async deleteAvailability(id: number): Promise<void> {
    if (USE_MOCK_API) {
      const { mockDeleteAvailability } = await import('@/mocks/ptMock');
      unwrapApiResponse(await mockDeleteAvailability(id));
      return;
    }
    const { data } = await httpClient.delete<ApiResponse<null>>(`/api/v1/pt/availabilities/${id}`);
    unwrapApiResponse(data);
  },

  /** GET /api/v1/pt/bookings/me (MEMBER) */
  async listMyBookings(memberId: number, signal?: AbortSignal): Promise<PtBooking[]> {
    if (USE_MOCK_API) {
      const { mockListPtBookings } = await import('@/mocks/ptMock');
      return unwrapApiResponse(await mockListPtBookings({ memberId }));
    }
    return get('/api/v1/pt/bookings/me', undefined, signal);
  },

  /** GET /api/v1/pt/bookings/coach/me (COACH) */
  async listCoachBookings(
    coachId: number,
    filters: { fromDate?: string; toDate?: string },
    signal?: AbortSignal,
  ): Promise<PtBooking[]> {
    if (USE_MOCK_API) {
      const { mockListPtBookings } = await import('@/mocks/ptMock');
      return unwrapApiResponse(await mockListPtBookings({ ...filters, coachId }));
    }
    return withinDates(
      await get<PtBooking[]>('/api/v1/pt/bookings/coach/me', undefined, signal),
      bookingDate,
      filters,
    );
  },

  /** GET /api/v1/pt/bookings (MANAGER, RECEPTIONIST) */
  async listBookings(filters: PtBookingFilters, signal?: AbortSignal): Promise<PtBooking[]> {
    if (USE_MOCK_API) {
      const { mockListPtBookings } = await import('@/mocks/ptMock');
      return unwrapApiResponse(await mockListPtBookings(filters));
    }
    const { fromDate, toDate, ...serverFilters } = filters;
    const items = await get<PtBooking[]>('/api/v1/pt/bookings', serverFilters, signal);
    return withinDates(items, bookingDate, { fromDate, toDate });
  },

  /**
   * MEMBER: POST /api/v1/pt/bookings. MANAGER, RECEPTIONIST: POST /api/v1/pt/bookings/staff có memberId.
   * BE xác nhận ngay và trừ 1 buổi (PT07).
   */
  async book(payload: PtBookingRequest, actorRole: UserRole): Promise<PtBooking> {
    if (USE_MOCK_API) {
      const { mockBookPt } = await import('@/mocks/ptMock');
      return unwrapApiResponse(await mockBookPt(payload));
    }
    if (actorRole === UserRole.MEMBER) {
      const { coachId, subscriptionId, bookingDate, startTime, notes } = payload;
      return post('/api/v1/pt/bookings', {
        coachId,
        subscriptionId,
        bookingDate,
        startTime,
        notes,
      });
    }
    return post('/api/v1/pt/bookings/staff', payload);
  },

  /** POST /api/v1/pt/bookings/{id}/cancel, body tùy chọn { cancellationReason }. */
  async cancel(input: { id: number; reason?: string; actorRole: UserRole }): Promise<PtBooking> {
    if (USE_MOCK_API) {
      const { mockCancelPt } = await import('@/mocks/ptMock');
      return unwrapApiResponse(await mockCancelPt(input.id, input.actorRole, input.reason));
    }
    const reason = input.reason?.trim();
    return post(
      `/api/v1/pt/bookings/${input.id}/cancel`,
      reason ? { cancellationReason: reason } : undefined,
    );
  },

  /** PATCH /api/v1/pt/bookings/{id}/status (COACH phụ trách, MANAGER) */
  async updateStatus(input: {
    id: number;
    status: 'COMPLETED' | 'NO_SHOW';
    notes?: string;
  }): Promise<PtBooking> {
    if (USE_MOCK_API) {
      const { mockUpdatePtStatus } = await import('@/mocks/ptMock');
      return unwrapApiResponse(await mockUpdatePtStatus(input.id, input.status));
    }
    const { data } = await httpClient.patch<ApiResponse<PtBooking>>(
      `/api/v1/pt/bookings/${input.id}/status`,
      { status: input.status, notes: input.notes?.trim() || undefined },
    );
    return unwrapApiResponse(data);
  },

  /** GET /api/v1/subscriptions/me (MEMBER). Lọc gói PT ở ptRules. */
  async listMySubscriptions(memberId: number, signal?: AbortSignal): Promise<PtSubscription[]> {
    if (USE_MOCK_API) {
      const { mockPtSubscriptions } = await import('@/mocks/ptMock');
      return unwrapApiResponse(await mockPtSubscriptions(memberId));
    }
    return get('/api/v1/subscriptions/me', undefined, signal);
  },

  /** GET /api/v1/subscriptions/members/{memberId} (MANAGER, RECEPTIONIST) */
  async listMemberSubscriptions(memberId: number, signal?: AbortSignal): Promise<PtSubscription[]> {
    if (USE_MOCK_API) {
      const { mockPtSubscriptions } = await import('@/mocks/ptMock');
      return unwrapApiResponse(await mockPtSubscriptions(memberId));
    }
    return get(`/api/v1/subscriptions/members/${memberId}`, undefined, signal);
  },

  /** GET /api/v1/users?role=MEMBER|COACH&status=ACTIVE (MANAGER, RECEPTIONIST) */
  async searchUsers(
    role: typeof UserRole.MEMBER | typeof UserRole.COACH,
    keyword: string,
    signal?: AbortSignal,
  ): Promise<PtUserOption[]> {
    if (USE_MOCK_API) {
      const { mockPtUsers } = await import('@/mocks/ptMock');
      return unwrapApiResponse(await mockPtUsers(role, keyword));
    }
    const load = (page: number) =>
      get<PaginatedData<PtUserOption>>(
        '/api/v1/users',
        { role, status: AccountStatus.ACTIVE, keyword: keyword || undefined, page, size: 20 },
        signal,
      );
    const first = await load(0);
    // Bộ chọn HLV không có ô tìm, nên không được bỏ sót HLV từ trang 2.
    if (role !== UserRole.COACH || first.totalPages <= 1) return first.items;
    const items = [...first.items];
    for (let page = 1; page < first.totalPages; page++) items.push(...(await load(page)).items);
    return items;
  },
};
