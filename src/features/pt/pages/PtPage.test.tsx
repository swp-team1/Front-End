import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { UserRole } from '@/shared/constants/enums';
import { toDateKeyVN } from '@/shared/utils/format';
import { addDaysToDateKey } from '@/shared/utils/week';
import { useAuthStore } from '@/features/auth/store/authStore';
import { resetPtMock } from '@/mocks/ptMock';
import { PtPage } from '@/features/pt/pages/PtPage';
import { ptApi } from '@/features/pt/api/ptApi';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

function renderAs(role: UserRole) {
  useAuthStore.getState().switchDemoRole(role);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <PtPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

describe('PtPage', () => {
  beforeEach(resetPtMock);
  afterEach(() => vi.restoreAllMocks());

  it('Hội viên chọn HLV, ngày, giờ trống rồi đặt; gói PT trừ 1 buổi', async () => {
    renderAs(UserRole.MEMBER);
    expect(await screen.findByText('PT 1-1 · 10 buổi')).toBeInTheDocument();
    // Gói nhóm không xuất hiện trong lựa chọn gói PT (PT01).
    expect(screen.queryByText('Gói tháng không giới hạn')).not.toBeInTheDocument();

    const coach = screen.getByLabelText('Huấn luyện viên');
    await screen.findByRole('option', { name: /Trần Hoàng Huấn/ });
    await userEvent.selectOptions(coach, '2');
    fireEvent.change(screen.getByLabelText('Ngày tập'), {
      target: { value: addDaysToDateKey(toDateKeyVN(), 3) },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Chọn 07:00 đến 08:00' }));
    // Giờ 06:15 có trong lưới 15 phút của BE nhưng nhóm chốt phút 00/30 (PT16).
    expect(screen.queryByRole('button', { name: /^Chọn 06:15/ })).not.toBeInTheDocument();

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/12 giờ trước giờ tập/)).toBeInTheDocument();
    const calls = vi.spyOn(ptApi, 'book');
    const confirm = within(dialog).getByRole('button', { name: 'Đặt buổi PT' });
    // Hai lần xác nhận ngay trước khi React kịp cập nhật trạng thái pending.
    act(() => {
      confirm.click();
      confirm.click();
    });
    expect(await screen.findByText(/Đã đặt buổi PT 07:00–08:00/)).toBeInTheDocument();
    expect(calls).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Còn 5 buổi/)).toBeInTheDocument();
  });

  it('PT16: BE chỉ còn giờ lệch 00/30 (gói 45 phút) thì báo rõ, không nói HLV kín lịch', async () => {
    const spy = vi
      .spyOn(ptApi, 'listSlots')
      .mockResolvedValue([{ startTime: '06:45:00', endTime: '07:30:00' }]);
    renderAs(UserRole.MEMBER);
    await screen.findByText('PT 1-1 · 10 buổi');
    await screen.findByRole('option', { name: /Trần Hoàng Huấn/ });
    await userEvent.selectOptions(screen.getByLabelText('Huấn luyện viên'), '2');
    fireEvent.change(screen.getByLabelText('Ngày tập'), {
      target: { value: addDaysToDateKey(toDateKeyVN(), 3) },
    });
    expect(await screen.findByText('Không còn giờ bắt đầu tròn hoặc rưỡi')).toBeInTheDocument();
    expect(screen.getByText(/HLV vẫn trống lúc 06:45/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Chọn 06:45/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Ngày này HLV đã kín lịch')).not.toBeInTheDocument();
    spy.mockRestore();
  });

  it('Hội viên hủy lịch còn trên 12 giờ và được hoàn buổi', async () => {
    const calls = vi.spyOn(ptApi, 'cancel');
    renderAs(UserRole.MEMBER);
    const upcoming = await screen.findByRole('region', { name: 'Sắp tới' });
    await userEvent.click(within(upcoming).getByRole('button', { name: 'Hủy lịch' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Lý do hủy/), 'Đi công tác');
    const confirm = within(dialog).getByRole('button', { name: 'Hủy lịch hẹn' });
    // Hai lần xác nhận ngay trước khi React kịp cập nhật trạng thái pending.
    act(() => {
      confirm.click();
      confirm.click();
    });
    expect(await screen.findByText('Đã hủy lịch hẹn và hoàn 1 buổi.')).toBeInTheDocument();
    expect(calls).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Lý do hủy: Đi công tác')).toBeInTheDocument();
    expect(await screen.findByText(/Còn 7 buổi/)).toBeInTheDocument();
  });

  it('PT08: xác nhận sau hạn 12 giờ không gửi lệnh hủy dù hộp thoại đã mở', async () => {
    const cancel = vi.spyOn(ptApi, 'cancel');
    renderAs(UserRole.MEMBER);
    const upcoming = await screen.findByRole('region', { name: 'Sắp tới' });
    await userEvent.click(within(upcoming).getByRole('button', { name: 'Hủy lịch' }));
    const dialog = await screen.findByRole('dialog');
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now + 7 * 86400000);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Hủy lịch hẹn' }));
    expect(cancel).not.toHaveBeenCalled();
    expect(within(dialog).getByText(/đã qua thời hạn thao tác/)).toBeInTheDocument();
  });

  it('slot bị lấy khi đang xác nhận thì không thể gửi lại', async () => {
    const book = vi.spyOn(ptApi, 'book');
    const slots = vi.spyOn(ptApi, 'listSlots');
    const client = renderAs(UserRole.MEMBER);
    await screen.findByRole('option', { name: /Trần Hoàng Huấn/ });
    await userEvent.selectOptions(screen.getByLabelText('Huấn luyện viên'), '2');
    fireEvent.change(screen.getByLabelText('Ngày tập'), {
      target: { value: addDaysToDateKey(toDateKeyVN(), 3) },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Chọn 07:00 đến 08:00' }));
    const dialog = await screen.findByRole('dialog');
    slots.mockResolvedValue([]);
    await act(async () => {
      await client.invalidateQueries({ queryKey: ['pt', 'slots'] });
    });
    expect(await within(dialog).findByText(/không còn khả dụng/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Đặt buổi PT' })).toBeDisabled();
    expect(book).not.toHaveBeenCalled();
  });

  it('dùng lượt cuối vẫn thấy xác nhận và làm mới cache gói liên quan', async () => {
    const subs = await ptApi.listMySubscriptions(4);
    vi.spyOn(ptApi, 'listMySubscriptions')
      .mockResolvedValueOnce(subs.map((s) => ({ ...s, remainingSessions: 1 })))
      .mockResolvedValue(subs.map((s) => ({ ...s, remainingSessions: 0 })));
    const client = renderAs(UserRole.MEMBER);
    const keys = [
      ['subscriptions', 'dashboard', 'me', 4],
      ['dashboard', 'member-subscriptions', 4],
    ];
    for (const key of keys) client.setQueryData(key, subs);
    await screen.findByRole('option', { name: /Trần Hoàng Huấn/ });
    await userEvent.selectOptions(screen.getByLabelText('Huấn luyện viên'), '2');
    fireEvent.change(screen.getByLabelText('Ngày tập'), {
      target: { value: addDaysToDateKey(toDateKeyVN(), 3) },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Chọn 07:00 đến 08:00' }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Đặt buổi PT' }),
    );
    expect(await screen.findByText(/Đã đặt buổi PT 07:00–08:00/)).toBeInTheDocument();
    expect(await screen.findByText('Gói PT đã hết buổi')).toBeInTheDocument();
    for (const key of keys) expect(client.getQueryState(key)?.isInvalidated).toBe(true);
  });

  it('HLV ghi hội viên vắng mặt cho buổi đã qua, hội viên mất buổi', async () => {
    renderAs(UserRole.COACH);
    expect(await screen.findByText('Nguyễn Thảo Linh')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Vắng mặt' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/mất buổi đã trừ/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi vắng mặt' }));
    expect(await screen.findByText('Đã ghi hội viên vắng mặt.')).toBeInTheDocument();
    expect(screen.getByText('Mất 1 buổi do vắng')).toBeInTheDocument();
  });

  it('HLV mở khung giờ trùng thì thấy lỗi của BE bằng tiếng Việt', async () => {
    renderAs(UserRole.COACH);
    await userEvent.click(await screen.findByRole('tab', { name: 'Lịch rảnh' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Mở khung giờ' }));
    expect(await screen.findByText('Khung giờ trùng với khung đã có.')).toBeInTheDocument();
  });

  it('Lễ tân không có mục lịch rảnh HLV; quản lý có', async () => {
    renderAs(UserRole.RECEPTIONIST);
    expect(await screen.findByRole('tab', { name: 'Đặt hộ hội viên' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Lịch rảnh HLV' })).not.toBeInTheDocument();
  });

  it('Lễ tân đặt hộ: hội viên không có gói PT thì không hiện form đặt', async () => {
    renderAs(UserRole.RECEPTIONIST);
    await userEvent.click(await screen.findByRole('tab', { name: 'Đặt hộ hội viên' }));
    await userEvent.type(screen.getByLabelText('Tìm hội viên'), 'Khang');
    await userEvent.click(screen.getByRole('button', { name: 'Tìm' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Chọn' }));
    expect(await screen.findByText('Hội viên chưa có gói PT còn buổi')).toBeInTheDocument();
  });

  it('Quản lý xem lịch rảnh của HLV đã chọn', async () => {
    renderAs(UserRole.MANAGER);
    await userEvent.click(await screen.findByRole('tab', { name: 'Lịch rảnh HLV' }));
    const select = screen.getByLabelText('Huấn luyện viên');
    await screen.findByRole('option', { name: 'Đỗ Minh Khôi' });
    await userEvent.selectOptions(select, '5');
    expect((await screen.findAllByText('08:00–11:00')).length).toBeGreaterThan(0);
  });

  it('HLV bị chặn thêm khung giờ cho ngày quá khứ (Asia/Ho_Chi_Minh)', async () => {
    const createSpy = vi.spyOn(ptApi, 'createAvailability');
    renderAs(UserRole.COACH);
    await userEvent.click(await screen.findByRole('tab', { name: 'Lịch rảnh' }));
    const dateInput = await screen.findByLabelText('Ngày');
    fireEvent.change(dateInput, { target: { value: addDaysToDateKey(toDateKeyVN(), -1) } });
    await userEvent.click(screen.getByRole('button', { name: 'Mở khung giờ' }));
    expect(
      await screen.findByText('Không thêm khung giờ cho ngày đã qua.'),
    ).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();
  });
});
