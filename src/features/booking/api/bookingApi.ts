import { httpClient, unwrapApiResponse, USE_MOCK_API } from '@/shared/api/httpClient';
import { AccountStatus, UserRole } from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse, type PaginatedData } from '@/shared/types/api';
import {
  bookingRealWrites,
  canCancelBooking,
  CREATE_BOOKING_LOCKED,
  STAFF_CANCELLATION_LOCKED,
} from '@/features/booking/bookingRules';
import type {
  BookingMember,
  BookingRecord,
  BookingSession,
  BookingSubscription,
  BookingViewer,
  CreateBookingRequest,
} from '@/features/booking/types';

const bookingsPath = '/api/v1/bookings';

export const bookingApi = {
  async week(weekStart: string, signal?: AbortSignal): Promise<BookingSession[]> {
    if (USE_MOCK_API)
      return unwrapApiResponse((await import('@/mocks/bookingMock')).mockBookingWeek(weekStart));
    const { data } = await httpClient.get<ApiResponse<BookingSession[]>>(
      '/api/v1/class-sessions/weekly',
      { params: { weekStart }, signal },
    );
    return unwrapApiResponse(data);
  },

  async session(id: number, signal?: AbortSignal): Promise<BookingSession> {
    if (USE_MOCK_API)
      return unwrapApiResponse((await import('@/mocks/bookingMock')).mockBookingSession(id));
    const { data } = await httpClient.get<ApiResponse<BookingSession>>(
      '/api/v1/class-sessions/' + id,
      { signal },
    );
    return unwrapApiResponse(data);
  },

  async members(keyword: string, signal?: AbortSignal): Promise<BookingMember[]> {
    if (USE_MOCK_API)
      return unwrapApiResponse(
        await (await import('@/mocks/bookingMock')).mockBookingMembers(keyword),
      );
    const { data } = await httpClient.get<ApiResponse<PaginatedData<BookingMember>>>(
      '/api/v1/users',
      {
        params: { role: UserRole.MEMBER, status: AccountStatus.ACTIVE, keyword, page: 0, size: 20 },
        signal,
      },
    );
    return unwrapApiResponse(data).items;
  },

  async subscriptions(
    viewer: BookingViewer,
    memberId: number,
    signal?: AbortSignal,
  ): Promise<BookingSubscription[]> {
    assertMemberScope(viewer, memberId);
    if (USE_MOCK_API)
      return unwrapApiResponse(
        await (await import('@/mocks/bookingMock')).mockBookingSubscriptions(memberId),
      );
    const path = viewer.role === UserRole.MEMBER ? '/me' : '/members/' + memberId;
    const { data } = await httpClient.get<ApiResponse<BookingSubscription[]>>(
      '/api/v1/subscriptions' + path,
      { signal },
    );
    return unwrapApiResponse(data);
  },

  async bookings(
    viewer: BookingViewer,
    memberId: number,
    signal?: AbortSignal,
  ): Promise<BookingRecord[]> {
    assertMemberScope(viewer, memberId);
    if (USE_MOCK_API)
      return unwrapApiResponse(
        (await import('@/mocks/bookingMock')).mockBookingsForMember(memberId),
      );
    const member = viewer.role === UserRole.MEMBER;
    const { data } = await httpClient.get<ApiResponse<BookingRecord[]>>(
      member ? bookingsPath + '/me' : bookingsPath,
      { params: member ? undefined : { memberId }, signal },
    );
    return unwrapApiResponse(data);
  },

  async create(
    viewer: BookingViewer,
    member: BookingMember,
    payload: CreateBookingRequest,
  ): Promise<BookingRecord> {
    assertMemberScope(viewer, member.id);
    // BR06 requires an atomic overlap check at the server. BE 379f548 only checks the same session.
    if (USE_MOCK_API)
      return unwrapApiResponse(
        await (await import('@/mocks/bookingMock')).mockCreateBooking(member, payload),
      );
    if (!bookingRealWrites.create) throw new ApiClientError(503, CREATE_BOOKING_LOCKED);
    const isStaff = viewer.role === UserRole.RECEPTIONIST;
    const { data } = await httpClient.post<ApiResponse<BookingRecord>>(
      isStaff ? bookingsPath + '/staff' : bookingsPath,
      isStaff ? { ...payload, memberId: member.id } : payload,
    );
    return unwrapApiResponse(data);
  },

  async cancel(
    viewer: BookingViewer,
    memberId: number,
    booking: BookingRecord,
    reason: string,
  ): Promise<BookingRecord> {
    assertMemberScope(viewer, memberId);
    if (booking.memberId !== memberId) throw new ApiClientError(404, 'Không tìm thấy chỗ đã đặt.');
    if (!canCancelBooking(booking))
      throw new ApiClientError(409, 'Chỉ hủy chỗ khi còn ít nhất 12 giờ trước buổi học.');
    const isStaff = viewer.role === UserRole.RECEPTIONIST;
    if (!USE_MOCK_API && isStaff && !bookingRealWrites.staffCancel) {
      throw new ApiClientError(503, STAFF_CANCELLATION_LOCKED);
    }
    const cancellationReason = reason.trim() || undefined;
    if (cancellationReason && cancellationReason.length > 500)
      throw new ApiClientError(400, 'Lý do hủy tối đa 500 ký tự.');
    if (USE_MOCK_API)
      return unwrapApiResponse(
        (await import('@/mocks/bookingMock')).mockCancelBooking(
          memberId,
          booking.id,
          cancellationReason,
        ),
      );
    const action = isStaff ? '/staff-cancel' : '/cancel';
    const { data } = await httpClient.post<ApiResponse<BookingRecord>>(
      bookingsPath + '/' + booking.id + action,
      { cancellationReason },
    );
    return unwrapApiResponse(data);
  },
};

function assertMemberScope(viewer: BookingViewer, memberId: number): void {
  if (
    !Number.isSafeInteger(memberId) ||
    memberId <= 0 ||
    (viewer.role !== UserRole.RECEPTIONIST &&
      (viewer.role !== UserRole.MEMBER || viewer.id !== memberId))
  )
    throw new ApiClientError(403, 'Bạn không có quyền thao tác trên hội viên này.');
}
