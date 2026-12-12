import { afterEach, expect, it, vi } from 'vitest';
import { PtBookingStatus, UserRole } from '@/shared/constants/enums';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/shared/api/httpClient', () => ({
  USE_MOCK_API: false,
  httpClient: { get, post },
  unwrapApiResponse: <T>(payload: { data: T }) => payload.data,
}));
vi.mock('@/mocks/ptMock', () => {
  throw new Error('Không tải dữ liệu giả ở chế độ API thật');
});

const { ptApi } = await import('@/features/pt/api/ptApi');
const row = (id: number, bookingDate: string) => ({ id, bookingDate });

afterEach(() => {
  get.mockReset();
  post.mockReset();
});

it('không gửi fromDate, toDate lên BE (lỗi 500 trên PostgreSQL) mà lọc ngày tại FE', async () => {
  get.mockResolvedValue({
    data: { data: [row(1, '2026-12-01'), row(2, '2026-12-15'), row(3, '2027-02-01')] },
  });
  const items = await ptApi.listBookings({
    coachId: 2,
    status: PtBookingStatus.CONFIRMED,
    fromDate: '2026-12-10',
    toDate: '2027-01-10',
  });
  expect(get).toHaveBeenCalledWith('/api/v1/pt/bookings', {
    params: { coachId: 2, status: PtBookingStatus.CONFIRMED },
    signal: undefined,
  });
  expect(items.map((item) => item.id)).toEqual([2]);
});

it('hội viên đặt PT gọi endpoint của mình, không gửi memberId', async () => {
  post.mockResolvedValue({ data: { data: { id: 9 } } });
  await ptApi.book(
    {
      memberId: 4,
      coachId: 2,
      subscriptionId: 901,
      bookingDate: '2026-12-20',
      startTime: '07:00:00',
    },
    UserRole.MEMBER,
  );
  expect(post).toHaveBeenCalledWith('/api/v1/pt/bookings', {
    coachId: 2,
    subscriptionId: 901,
    bookingDate: '2026-12-20',
    startTime: '07:00:00',
    notes: undefined,
  });
});

it('lễ tân đặt hộ gọi /staff kèm memberId', async () => {
  post.mockResolvedValue({ data: { data: { id: 9 } } });
  await ptApi.book(
    {
      memberId: 4,
      coachId: 2,
      subscriptionId: 901,
      bookingDate: '2026-12-20',
      startTime: '07:00:00',
    },
    UserRole.RECEPTIONIST,
  );
  expect(post.mock.calls[0][0]).toBe('/api/v1/pt/bookings/staff');
  expect(post.mock.calls[0][1]).toMatchObject({ memberId: 4 });
});

it('hủy không lý do thì không gửi body', async () => {
  post.mockResolvedValue({ data: { data: { id: 9 } } });
  await ptApi.cancel({ id: 9, reason: '  ', actorRole: UserRole.MEMBER });
  expect(post).toHaveBeenCalledWith('/api/v1/pt/bookings/9/cancel', undefined);
});

it('lịch rảnh chỉ gửi coachId, lọc ngày tại FE', async () => {
  get.mockResolvedValue({
    data: {
      data: [
        { id: 1, availableDate: '2026-12-14' },
        { id: 2, availableDate: '2026-12-22' },
      ],
    },
  });
  const items = await ptApi.listAvailabilities({
    coachId: 5,
    fromDate: '2026-12-14',
    toDate: '2026-12-20',
  });
  expect(get).toHaveBeenCalledWith('/api/v1/pt/availabilities', {
    params: { coachId: 5 },
    signal: undefined,
  });
  expect(items.map((item) => item.id)).toEqual([1]);
});

it('bộ chọn HLV lấy cả các trang sau và giữ lọc ACTIVE', async () => {
  get
    .mockResolvedValueOnce({ data: { data: { items: [{ id: 1 }], totalPages: 2 } } })
    .mockResolvedValueOnce({ data: { data: { items: [{ id: 21 }], totalPages: 2 } } });
  expect((await ptApi.searchUsers(UserRole.COACH, '')).map((x) => x.id)).toEqual([1, 21]);
  expect(get.mock.calls[1][1].params).toMatchObject({ page: 1, role: 'COACH', status: 'ACTIVE' });
});
