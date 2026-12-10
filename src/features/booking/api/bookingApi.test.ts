import { afterEach, expect, it, vi } from 'vitest';
import { BookingCreditStatus, BookingStatus, UserRole } from '@/shared/constants/enums';
import type { BookingRecord } from '@/features/booking/types';

const { get, post, enabled } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  enabled: { create: false, staffCancel: false },
}));
vi.mock('@/shared/api/httpClient', () => ({
  USE_MOCK_API: false,
  httpClient: { get, post },
  unwrapApiResponse: <T>(payload: { data: T }) => payload.data,
}));
vi.mock('@/features/booking/bookingRules', async (loadOriginal) => ({
  ...(await loadOriginal<typeof import('@/features/booking/bookingRules')>()),
  bookingRealWrites: enabled,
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
  enabled.create = false;
  enabled.staffCancel = false;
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

it('khóa BR06 ở cả hai vai trò, BR07 staff và hủy chéo hội viên ngay trước HTTP', async () => {
  await expect(bookingApi.create(memberViewer, member, input)).rejects.toMatchObject({ code: 503 });
  await expect(bookingApi.create(staff, member, input)).rejects.toMatchObject({ code: 503 });
  await expect(bookingApi.cancel(staff, 4, booking, '')).rejects.toMatchObject({ code: 503 });
  await expect(
    bookingApi.cancel(memberViewer, 4, { ...booking, memberId: 7 }, ''),
  ).rejects.toMatchObject({ code: 404 });
  expect(post).not.toHaveBeenCalled();
  post.mockResolvedValue({ data: { data: { ...booking, status: BookingStatus.CANCELLED } } });
  await expect(bookingApi.cancel(memberViewer, 4, booking, ' Bận ')).resolves.toMatchObject({
    status: 'CANCELLED',
  });
  expect(post).toHaveBeenCalledExactlyOnceWith('/api/v1/bookings/5/cancel', {
    cancellationReason: 'Bận',
  });
});

it('kiểm tra contract POST đã chuẩn bị với policy mô phỏng riêng trong test', async () => {
  enabled.create = true;
  enabled.staffCancel = true;
  post.mockResolvedValue({ data: { data: booking } });
  await bookingApi.create(memberViewer, member, input);
  await bookingApi.create(staff, member, input);
  await bookingApi.cancel(staff, 4, booking, '');
  expect(post.mock.calls).toEqual([
    ['/api/v1/bookings', input],
    ['/api/v1/bookings/staff', { ...input, memberId: 4 }],
    ['/api/v1/bookings/5/staff-cancel', { cancellationReason: undefined }],
  ]);
});
