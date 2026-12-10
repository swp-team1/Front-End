import { afterEach, expect, it } from 'vitest';
import { BookingCreditStatus, BookingStatus } from '@/shared/constants/enums';
import { toDateKeyVN } from '@/shared/utils/format';
import { mondayOf, shiftDay } from '@/features/booking/bookingRules';
import {
  mockBookingSubscriptions,
  mockBookingWeek,
  mockBookingsForMember,
  mockCancelBooking,
  mockCreateBooking,
  resetBookingMock,
} from '@/mocks/bookingMock';

const member = { id: 4, fullName: 'Hội viên A', email: 'member@example.test' };
const second = { id: 101, fullName: 'Hội viên B', email: 'member-b@example.test' };
afterEach(resetBookingMock);

function sessions() {
  const date = shiftDay(toDateKeyVN(), 2);
  return mockBookingWeek(mondayOf(date)).data.filter((session) => session.sessionDate === date);
}

it('lượt đặt cạnh tranh chỉ trừ một buổi; hủy hoàn buổi và chỗ, lần lặp không hoàn lần nữa', async () => {
  const [yoga, pilates] = sessions();
  const subscriptionId = 499;
  const remaining = async () =>
    (await mockBookingSubscriptions(member.id)).data.find((pkg) => pkg.id === subscriptionId)
      ?.remainingSessions;
  const before = await remaining();
  const all = await Promise.allSettled([
    mockCreateBooking(member, { classSessionId: yoga!.id, subscriptionId }),
    mockCreateBooking(member, { classSessionId: pilates!.id, subscriptionId }),
  ]);
  expect(all.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  expect(all.filter((result) => result.status === 'rejected')).toHaveLength(1);
  const [record] = mockBookingsForMember(member.id).data;
  expect(record?.creditStatus).toBe(BookingCreditStatus.DEDUCTED);
  expect(await remaining()).toBe(before! - 1);
  expect(mockBookingsForMember(second.id).data).toEqual([]);
  expect(() => mockCancelBooking(second.id, record!.id)).toThrow(/Không tìm thấy/);
  expect(mockCancelBooking(member.id, record!.id, 'Trùng việc').data).toMatchObject({
    status: BookingStatus.CANCELLED,
    creditStatus: BookingCreditStatus.REFUNDED,
  });
  expect(() => mockCancelBooking(member.id, record!.id)).toThrow(/đã hủy/);
  expect(await remaining()).toBe(before);
  expect(sessions().map((slot) => slot.availableSpots)).toEqual([
    yoga!.availableSpots,
    pilates!.availableSpots,
    0,
  ]);
});

it('khóa buổi hết chỗ và gói của hội viên khác; gói không giới hạn không bị trừ lượt', async () => {
  const [yoga, , boxing] = sessions();
  await expect(
    mockCreateBooking(member, { classSessionId: boxing!.id, subscriptionId: 499 }),
  ).rejects.toMatchObject({ code: 409 });
  await expect(
    mockCreateBooking(member, { classSessionId: yoga!.id, subscriptionId: 502 }),
  ).rejects.toMatchObject({ code: 409 });
  const confirmed = (
    await mockCreateBooking(second, { classSessionId: yoga!.id, subscriptionId: 502 })
  ).data;
  expect(confirmed.creditStatus).toBe(BookingCreditStatus.NOT_APPLICABLE);
  expect(mockCancelBooking(second.id, confirmed.id).data.creditStatus).toBe(
    BookingCreditStatus.NOT_APPLICABLE,
  );
});
