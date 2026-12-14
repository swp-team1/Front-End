import { afterEach, expect, it, vi } from 'vitest';
import { BookingCreditStatus, BookingStatus, UserRole } from '@/shared/constants/enums';
import type { BookingRecord } from '@/features/booking/types';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/shared/api/httpClient', () => ({
  USE_MOCK_API: false,
  httpClient: { get, post },
  unwrapApiResponse: <T>(payload: { data: T }) => payload.data,
}));
vi.mock('@/mocks/bookingMock', () => {
  throw new Error('Không tải fixture ở real mode');
});

const { bookingApi } = await import('@/features/booking/api/bookingApi');
const member = { id: 4, fullName: 'Hội viên A', email: 'member@example.test' };
const memberViewer = { ...member, role: UserRole.MEMBER };
const staff = { id: 3, fullName: 'Lễ tân A', role: UserRole.RECEPTIONIST };
const input = { classSessionId: 8, subscriptionId: 9 };
const booking: BookingRecord = {
  id: 5,
  classSessionId: 8,
  className: 'Yoga',
  sessionDate: '2099-12-10',
  startTime: '09:00:00',
  endTime: '10:00:00',
  memberId: 4,
  memberName: member.fullName,
  subscriptionId: 9,
  status: BookingStatus.CONFIRMED,
  creditStatus: BookingCreditStatus.DEDUCTED,
  bookedAt: '2026-12-10T00:00:00Z',
  cancelledAt: null,
  cancellationReason: null,
};

afterEach(() => {
  get.mockReset();
  post.mockReset();
});

it('dùng cùng contract lịch của PR #20 và chọn endpoint Booking theo vai trò', async () => {
  get.mockResolvedValue({ data: { data: [] } });
  await bookingApi.week('2026-12-07');
  await bookingApi.session(8);
  await bookingApi.bookings(memberViewer, 4);
  await bookingApi.bookings(staff, 4);
  await bookingApi.subscriptions(staff, 4);
  expect(get.mock.calls.map(([path, options]) => [path, options.params])).toEqual([
    ['/api/v1/class-sessions/weekly', { weekStart: '2026-12-07' }],
    ['/api/v1/class-sessions/8', undefined],
    ['/api/v1/bookings/me', undefined],
    ['/api/v1/bookings', { memberId: 4 }],
    ['/api/v1/subscriptions/members/4', undefined],
  ]);
  await expect(bookingApi.bookings(memberViewer, 99)).rejects.toMatchObject({ code: 403 });
});

it('chặn hủy quá hạn 12 giờ (cả Lễ tân) và hủy chéo hội viên ngay trước HTTP', async () => {
  const late = { ...booking, sessionDate: '2020-01-01' };
  await expect(bookingApi.cancel(staff, 4, late, '')).rejects.toMatchObject({ code: 409 });
  await expect(bookingApi.cancel(memberViewer, 4, late, '')).rejects.toMatchObject({ code: 409 });
  await expect(bookingApi.create(memberViewer, { ...member, id: 7 }, input)).rejects.toMatchObject({
    code: 403,
  });
  await expect(
    bookingApi.cancel(memberViewer, 4, { ...booking, memberId: 7 }, ''),
  ).rejects.toMatchObject({ code: 404 });
  await expect(bookingApi.cancel(staff, 4, { ...booking, memberId: 7 }, '')).rejects.toMatchObject({
    code: 404,
  });
  expect(post).not.toHaveBeenCalled();
});

it.each([
  {
    viewer: memberViewer,
    createPath: '/api/v1/bookings',
    createBody: { classSessionId: input.classSessionId },
    cancelPath: '/api/v1/bookings/5/cancel',
  },
  {
    viewer: staff,
    createPath: '/api/v1/bookings/staff',
    createBody: { classSessionId: input.classSessionId, memberId: 4 },
    cancelPath: '/api/v1/bookings/5/staff-cancel',
  },
])(
  'gửi POST đặt và hủy chỗ thật đúng endpoint ở vai trò $viewer.role',
  async ({ viewer, createPath, createBody, cancelPath }) => {
    const cancelled: BookingRecord = {
      ...booking,
      status: BookingStatus.CANCELLED,
      creditStatus: BookingCreditStatus.REFUNDED,
      cancellationReason: 'Bận',
    };
    post
      .mockResolvedValueOnce({ data: { data: booking } })
      .mockResolvedValueOnce({ data: { data: cancelled } });

    await expect(bookingApi.create(viewer, member, input)).resolves.toEqual(booking);
    await expect(bookingApi.cancel(viewer, 4, booking, 'Bận')).resolves.toEqual(cancelled);

    expect(post).toHaveBeenNthCalledWith(1, createPath, createBody);
    expect(post).toHaveBeenNthCalledWith(2, cancelPath, { cancellationReason: 'Bận' });
  },
);
