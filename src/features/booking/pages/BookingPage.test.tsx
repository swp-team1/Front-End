import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import {
  BookingCreditStatus,
  BookingStatus,
  ClassSessionStatus,
  SubscriptionStatus,
  UserRole,
} from '@/shared/constants/enums';
import { toDateKeyVN } from '@/shared/utils/format';
import { mondayOf, shiftDay } from '@/features/booking/bookingRules';
import { mockBookingsForMember, mockBookingWeek, resetBookingMock } from '@/mocks/bookingMock';

const { get, post, mode } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  mode: { mock: false },
}));
vi.mock('@/shared/api/httpClient', () => ({
  get USE_MOCK_API() {
    return mode.mock;
  },
  httpClient: { get, post },
  unwrapApiResponse: <T,>(payload: { data: T }) => payload.data,
}));
const { BookingPage } = await import('@/features/booking/pages/BookingPage');

const date = shiftDay(toDateKeyVN(), 3);
const session = {
  id: 33,
  sportClassId: 9,
  sportClassName: 'Yoga sáng',
  disciplineName: 'Yoga',
  coachName: 'HLV A',
  substituteCoachName: null,
  roomName: 'Studio 1',
  sessionDate: date,
  startTime: '09:00:00',
  endTime: '10:00:00',
  capacity: 10,
  currentBookings: 2,
  availableSpots: 8,
  status: ClassSessionStatus.SCHEDULED,
};
const pack = (id: number, name: string, endDate: string, remainingSessions: number | null) => ({
  id,
  membershipPackageName: name,
  status: SubscriptionStatus.ACTIVE,
  startDate: toDateKeyVN(),
  endDate,
  remainingSessions,
});
const subscriptions = [
  pack(1, 'Gói quý', shiftDay(date, 80), null),
  pack(2, 'Gói 12 buổi', shiftDay(date, 10), 4),
];
const member = { id: 4, fullName: 'Hội viên A', email: 'member@example.test' };
const booked = {
  id: 5,
  classSessionId: 33,
  className: 'Yoga sáng',
  sessionDate: date,
  startTime: '09:00:00',
  endTime: '10:00:00',
  memberId: 4,
  memberName: 'Hội viên A',
  subscriptionId: 2,
  status: BookingStatus.CONFIRMED,
  creditStatus: BookingCreditStatus.DEDUCTED,
  bookedAt: new Date().toISOString(),
  cancelledAt: null,
  cancellationReason: null,
};

function renderPage(
  role: typeof UserRole.MEMBER | typeof UserRole.RECEPTIONIST = UserRole.MEMBER,
  sessionId = session.id,
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const viewer =
    role === UserRole.MEMBER ? { ...member, role } : { id: 3, fullName: 'Lễ tân A', role };
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/bookings?week=${mondayOf(date)}&sessionId=${sessionId}`]}>
        <BookingPage viewer={viewer} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  get.mockImplementation(async (url: string) => {
    const data = url.endsWith('/weekly')
      ? [session]
      : url.includes('/class-sessions/')
        ? session
        : url.includes('/subscriptions')
          ? subscriptions
          : url.endsWith('/users')
            ? { items: [member] }
            : [booked];
    return { data: { data } };
  });
});
afterEach(() => {
  get.mockReset();
  post.mockReset();
  mode.mock = false;
  resetBookingMock();
});

it.each([UserRole.MEMBER, UserRole.RECEPTIONIST])(
  'cho phép đặt và hủy chỗ thật ở vai trò %s sau khi BE hoàn thiện BR25/BR26',
  async (role) => {
    const cancelled = {
      ...booked,
      subscriptionId: 7,
      status: BookingStatus.CANCELLED,
      creditStatus: BookingCreditStatus.REFUNDED,
      cancellationReason: 'Bận việc',
    };
    post
      .mockResolvedValueOnce({ data: { data: { ...booked, subscriptionId: 7 } } })
      .mockResolvedValueOnce({ data: { data: cancelled } });

    // Ban đầu chưa có booking để test luồng đặt mới, rồi hiện booking sau khi tạo xong
    let activeBookings: (typeof booked)[] = [];
    get.mockImplementation(async (url: string) => {
      const data = url.endsWith('/weekly')
        ? [session]
        : url.includes('/class-sessions/')
          ? session
          : url.includes('/subscriptions')
            ? subscriptions
            : url.endsWith('/users')
              ? { items: [member] }
              : activeBookings;
      return { data: { data } };
    });

    renderPage(role);
    if (role === UserRole.RECEPTIONIST) {
      await userEvent.click(screen.getByRole('button', { name: 'Tìm hội viên' }));
      await userEvent.click(await screen.findByRole('button', { name: /Hội viên A/ }));
    }
    expect(await screen.findByText('Gói 12 buổi')).toBeInTheDocument();
    const submit = screen.getByRole('button', { name: 'Xác nhận đặt chỗ' });
    await waitFor(() => expect(submit).toBeEnabled());

    // BE nhìn thấy gói khác tại thời điểm khóa giao dịch.
    const actual = { ...booked, subscriptionId: 7 };
    activeBookings = [actual];
    await userEvent.click(submit);
    expect(await screen.findByText(/Gói tập trừ 1 buổi/)).toBeInTheDocument();

    expect(screen.getByText(/Gói sử dụng: đăng ký #7/)).toBeVisible();
    expect(screen.getByText('Đã đặt bằng đăng ký #7')).toBeVisible();
    expect(screen.queryByText('Gói 12 buổi')).not.toBeInTheDocument();
    const cancel = await screen.findByRole('button', { name: /Hủy chỗ Yoga sáng/ });
    const dialog = screen.getByRole<HTMLDialogElement>('dialog', { hidden: true });
    dialog.showModal ??= () => dialog.setAttribute('open', '');
    dialog.close ??= () => dialog.removeAttribute('open');
    await userEvent.click(cancel);
    const confirmation = within(screen.getByRole('dialog', { name: 'Xác nhận hủy chỗ' }));
    await userEvent.type(confirmation.getByRole('textbox', { name: /Lý do hủy/ }), 'Bận việc');
    await userEvent.click(confirmation.getByRole('button', { name: 'Xác nhận hủy' }));

    expect(await screen.findByText('Đã hủy chỗ và hoàn 1 buổi tập.')).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(2);
  },
);

it('tự chọn gói, trừ và hoàn một buổi trong chế độ mô phỏng', async () => {
  mode.mock = true;
  const mockSession = mockBookingWeek(mondayOf(date)).data.find(
    (item) => item.sessionDate === date,
  )!;
  renderPage(UserRole.MEMBER, mockSession.id);
  const submit = await screen.findByRole('button', { name: 'Xác nhận đặt chỗ' });
  await waitFor(() => expect(submit).toBeEnabled());
  expect(screen.getByText('Gói Tháng Cơ bản (30 ngày)')).toBeInTheDocument();
  expect(screen.getByText(/còn 5 buổi, đặt xong còn 4/)).toBeInTheDocument();
  await userEvent.click(submit);
  expect(await screen.findByText(/Gói tập trừ 1 buổi/)).toBeInTheDocument();
  expect(mockBookingsForMember(member.id).data).toMatchObject([
    {
      classSessionId: mockSession.id,
      subscriptionId: 499,
      status: BookingStatus.CONFIRMED,
      creditStatus: BookingCreditStatus.DEDUCTED,
    },
  ]);

  const cancel = await screen.findByRole('button', { name: /Hủy chỗ Yoga cân bằng/ });
  const dialog = screen.getByRole<HTMLDialogElement>('dialog', { hidden: true });
  dialog.showModal ??= () => dialog.setAttribute('open', '');
  dialog.close ??= () => dialog.removeAttribute('open');
  await userEvent.click(cancel);
  const confirmation = within(screen.getByRole('dialog', { name: 'Xác nhận hủy chỗ' }));
  await userEvent.type(confirmation.getByRole('textbox', { name: /Lý do hủy/ }), 'Bận');
  await userEvent.click(confirmation.getByRole('button', { name: 'Xác nhận hủy' }));
  expect(await screen.findByText('Đã hủy chỗ và hoàn 1 buổi tập.')).toBeInTheDocument();
  expect(mockBookingsForMember(member.id).data).toMatchObject([
    {
      status: BookingStatus.CANCELLED,
      creditStatus: BookingCreditStatus.REFUNDED,
      cancellationReason: 'Bận',
    },
  ]);
  expect(post).not.toHaveBeenCalled();
});
