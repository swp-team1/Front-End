import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { PackageType, SubscriptionStatus, UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { resetMembershipsMock } from '@/mocks/membershipsMock';
import {
  mockFetchCheckoutBySubscription,
  mockSimulatePaid,
  resetPaymentsMock,
} from '@/mocks/paymentsMock';
import { ApiClientError } from '@/shared/types/api';
import { membershipsApi } from '@/features/memberships/api/membershipsApi';
import { MembershipsPage } from '@/features/memberships/pages/MembershipsPage';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

function LocationEcho() {
  const location = useLocation();
  return (
    <div data-testid="location-echo">
      <span data-testid="location-path">{location.pathname}</span>
      <span data-testid="location-search">{location.search}</span>
      <span data-testid="location-state">{JSON.stringify(location.state)}</span>
    </div>
  );
}

function renderMemberships(viewer: { id: number; role: UserRole }, client?: QueryClient) {
  const queryClient =
    client ??
    new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[ROUTES.MEMBERSHIPS]}>
        <Routes>
          <Route path={ROUTES.MEMBERSHIPS} element={<MembershipsPage viewer={viewer} />} />
          <Route path={ROUTES.PAYMENT_SUBSCRIPTION_CHECKOUT} element={<LocationEcho />} />
          <Route path={ROUTES.PAYMENTS} element={<LocationEcho />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('MembershipsPage', () => {
  beforeEach(() => {
    resetMembershipsMock();
    resetPaymentsMock();
    vi.restoreAllMocks();
  });

  it('Manager xem đủ gói đang mở bán và tạm ngưng, tạo gói mới và xóa mềm qua Modal (không dùng window.confirm)', async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, 'confirm');

    renderMemberships({ id: 1, role: UserRole.MANAGER });

    expect(await screen.findByText('Gói Tháng Cơ bản (30 ngày)')).toBeInTheDocument();
    expect(screen.getByText('Gói Khuyến mãi Hè (Tạm ngưng)')).toBeInTheDocument();

    // Tạo gói mới
    await user.click(screen.getByRole('button', { name: /Tạo gói mới/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Tên gói thành viên/i), 'Gói 6 Tháng Bạc');
    await user.type(screen.getByLabelText(/Giá gói \(VND\)/i), '3600000');
    const durationInput = screen.getByLabelText(/Thời hạn \(ngày\)/i);
    await user.clear(durationInput);
    await user.type(durationInput, '180');
    await user.click(screen.getByRole('button', { name: 'Tạo gói tập' }));

    expect(await screen.findByText('Gói 6 Tháng Bạc')).toBeInTheDocument();
    expect(screen.getByText(/Đã tạo gói thành viên "Gói 6 Tháng Bạc"/i)).toBeInTheDocument();

    // Xóa mềm gói vừa tạo qua Modal xác nhận
    const deleteButtons = screen.getAllByRole('button', { name: 'Xóa' });
    await user.click(deleteButtons[0]);
    expect(confirmSpy).not.toHaveBeenCalled();

    const deleteDialog = screen.getByRole('dialog', { name: 'Xóa gói thành viên' });
    await user.click(within(deleteDialog).getByRole('button', { name: 'Xác nhận xóa' }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/Đã xóa gói/i);
    });
  });

  it('Manager nhập giá thập phân hoặc 0 VND → chặn gửi form để khớp số tiền VietQR/SePay', async () => {
    const user = userEvent.setup();
    const createSpy = vi.spyOn(membershipsApi, 'createPackage');

    renderMemberships({ id: 1, role: UserRole.MANAGER });

    await user.click(await screen.findByRole('button', { name: /Tạo gói mới/i }));
    await user.type(screen.getByLabelText(/Tên gói thành viên/i), 'Gói Giá Thập Phân');
    await user.type(screen.getByLabelText(/Giá gói \(VND\)/i), '150000.5');
    await user.click(screen.getByRole('button', { name: 'Tạo gói tập' }));

    expect(await screen.findByText('Giá gói phải là số nguyên dương (VND)')).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();

    const priceInput = screen.getByLabelText(/Giá gói \(VND\)/i);
    await user.clear(priceInput);
    await user.type(priceInput, '0');
    await user.click(screen.getByRole('button', { name: 'Tạo gói tập' }));

    expect(screen.getByText('Giá gói phải là số nguyên dương (VND)')).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('Manager tạo gói PT 1-1 bắt buộc số buổi và thời lượng; sửa gói PT vẫn giữ đúng loại PERSONAL_TRAINING', async () => {
    const user = userEvent.setup();
    const updateSpy = vi.spyOn(membershipsApi, 'updatePackage');

    renderMemberships({ id: 1, role: UserRole.MANAGER });

    expect(await screen.findByText('Gói PT 1-1 Cơ bản (10 buổi)')).toBeInTheDocument();

    // Tạo gói PT mới
    await user.click(screen.getByRole('button', { name: /Tạo gói mới/i }));
    const createDialog = screen.getByRole('dialog');
    await user.selectOptions(
      within(createDialog).getByLabelText(/Loại gói tập/i),
      PackageType.PERSONAL_TRAINING,
    );
    await user.type(
      within(createDialog).getByLabelText(/Tên gói thành viên/i),
      'Gói PT 1-1 Tăng Tốc',
    );
    await user.type(within(createDialog).getByLabelText(/Giá gói \(VND\)/i), '2800000');
    // Thiếu số buổi PT phải báo lỗi
    await user.click(within(createDialog).getByRole('button', { name: 'Tạo gói tập' }));
    expect(
      await within(createDialog).findByText('Gói PT 1-1 bắt buộc nhập số buổi tập'),
    ).toBeInTheDocument();

    await user.type(within(createDialog).getByLabelText(/Số buổi PT/i), '8');
    await user.selectOptions(within(createDialog).getByLabelText(/Thời lượng mỗi buổi PT/i), '45');
    await user.click(within(createDialog).getByRole('button', { name: 'Tạo gói tập' }));

    expect(await screen.findByText('Gói PT 1-1 Tăng Tốc')).toBeInTheDocument();
    expect(screen.getByText('PT 1-1 · 45 phút/buổi')).toBeInTheDocument();

    // Lọc riêng gói PT và sửa lại tên -> payload PUT phải giữ PERSONAL_TRAINING + 45 phút
    await user.selectOptions(
      screen.getByLabelText('Lọc loại gói tập'),
      PackageType.PERSONAL_TRAINING,
    );
    expect(screen.queryByText('Gói Tháng Cơ bản (30 ngày)')).not.toBeInTheDocument();

    const editButtons = screen.getAllByRole('button', { name: 'Sửa' });
    await user.click(editButtons[1]); // Gói PT 1-1 Tăng Tốc
    const nameInput = screen.getByLabelText(/Tên gói thành viên/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Gói PT 1-1 Tăng Tốc VIP');
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        expect.any(Number),
        expect.objectContaining({
          name: 'Gói PT 1-1 Tăng Tốc VIP',
          packageType: PackageType.PERSONAL_TRAINING,
          sessionDurationMinutes: 45,
          sessionLimit: 8,
        }),
      );
    });
  });

  it('Member đã có PENDING_PAYMENT (#501) → tái sử dụng ID chuyển thẳng sang checkout, không gọi POST tạo mới', async () => {
    const user = userEvent.setup();
    const createSpy = vi.spyOn(membershipsApi, 'createMySubscription');

    renderMemberships({ id: 4, role: UserRole.MEMBER });

    expect(await screen.findByText(/Bạn đang có gói chờ thanh toán \(#501\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Tiếp tục thanh toán/i }));

    expect(await screen.findByTestId('location-path')).toHaveTextContent(
      '/payments/subscriptions/501/checkout',
    );
    expect(screen.getByTestId('location-state')).toHaveTextContent('"from":"memberships"');
    expect(screen.getByTestId('location-state')).toHaveTextContent('"id":501');
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('Member chưa có PENDING_PAYMENT → mua gói mới và gia hạn đều điều hướng đúng contract checkout', async () => {
    const user = userEvent.setup();

    // Member 101 có gói ACTIVE (#502), chưa có PENDING_PAYMENT
    const { unmount } = renderMemberships({ id: 101, role: UserRole.MEMBER });

    expect(await screen.findByText('Mã gói #502')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Gia hạn' }));

    expect(await screen.findByTestId('location-path')).toHaveTextContent(
      '/payments/subscriptions/510/checkout',
    );
    expect(screen.getByTestId('location-state')).toHaveTextContent('"from":"memberships"');
    expect(screen.getByTestId('location-state')).toHaveTextContent('"id":510');

    unmount();

    // Reset mock và kiểm tra luồng mua gói mới cho Member 102 (chỉ có gói EXPIRED)
    resetMembershipsMock();
    renderMemberships({ id: 102, role: UserRole.MEMBER });

    const buyButtons = await screen.findAllByRole('button', { name: /Mua gói ngay/i });
    await user.click(buyButtons[0]);

    expect(await screen.findByTestId('location-path')).toHaveTextContent(
      '/payments/subscriptions/510/checkout',
    );
  });

  it('Lễ tân chỉ thấy giao diện đăng ký hộ tại quầy, tạo gói hộ Member và bàn giao sang /payments', async () => {
    const user = userEvent.setup();

    renderMemberships({ id: 3, role: UserRole.RECEPTIONIST });

    expect(screen.queryByRole('button', { name: /Tạo gói mới/i })).not.toBeInTheDocument();

    // Chọn Nguyễn Thảo Linh (chưa có PENDING_PAYMENT)
    const memberBtn = await screen.findByRole('button', { name: /Nguyễn Thảo Linh/i });
    await user.click(memberBtn);

    expect(await screen.findByText(/Danh sách gói của Nguyễn Thảo Linh/i)).toBeInTheDocument();

    const pkgSelect = screen.getByLabelText(/Chọn gói thành viên đang mở bán/i);
    await user.selectOptions(pkgSelect, '1');
    await user.click(screen.getByRole('button', { name: /Đăng ký hộ học viên/i }));

    expect(await screen.findByText(/Đã tạo gói .* \(#510\) chờ thanh toán/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Sang Thanh toán & Hóa đơn/i }));

    expect(await screen.findByTestId('location-path')).toHaveTextContent('/payments');
    expect(screen.getByTestId('location-search')).toHaveTextContent(
      '?collectMemberId=101&collectSubscriptionId=510',
    );
    expect(screen.getByTestId('location-state')).toHaveTextContent('"memberId":101');
    expect(screen.getByTestId('location-state')).toHaveTextContent('"id":510');
  });

  it('Lễ tân đang tạo gói hộ Member A → khóa chuyển sang Member B và giữ đúng memberId khi bàn giao Payment', async () => {
    const user = userEvent.setup();

    let resolveCreate!: (
      value: Awaited<ReturnType<typeof membershipsApi.createSubscriptionForMember>>,
    ) => void;
    const pendingPromise = new Promise<
      Awaited<ReturnType<typeof membershipsApi.createSubscriptionForMember>>
    >((resolve) => {
      resolveCreate = resolve;
    });
    vi.spyOn(membershipsApi, 'createSubscriptionForMember').mockReturnValueOnce(pendingPromise);

    renderMemberships({ id: 3, role: UserRole.RECEPTIONIST });

    await user.click(await screen.findByRole('button', { name: /Nguyễn Thảo Linh/i }));
    expect(await screen.findByText(/Danh sách gói của Nguyễn Thảo Linh/i)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/Chọn gói thành viên đang mở bán/i), '1');
    await user.click(screen.getByRole('button', { name: /Đăng ký hộ học viên/i }));

    // Trong lúc mutation đang chạy, nút chuyển sang Member B và ô tìm kiếm phải bị khóa
    const memberBButton = screen.getByRole('button', { name: /Trần Minh Khang/i });
    expect(memberBButton).toBeDisabled();
    expect(screen.getByPlaceholderText('Tìm học viên...')).toBeDisabled();

    resolveCreate({
      id: 599,
      membershipPackageId: 1,
      membershipPackageName: 'Gói Tháng Cơ bản (30 ngày)',
      status: SubscriptionStatus.PENDING_PAYMENT,
      price: 650_000,
      startDate: '2026-12-10',
      endDate: '2027-01-08',
      remainingSessions: 12,
    });

    expect(await screen.findByText(/Đã tạo gói .* \(#599\) chờ thanh toán/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Sang Thanh toán & Hóa đơn/i }));

    expect(await screen.findByTestId('location-path')).toHaveTextContent('/payments');
    expect(screen.getByTestId('location-search')).toHaveTextContent(
      '?collectMemberId=101&collectSubscriptionId=599',
    );
    expect(screen.getByTestId('location-state')).toHaveTextContent('"memberId":101');
  });

  it('không cho tạo thêm gói PT khi đã có gói nhóm chờ thanh toán', async () => {
    await expect(
      membershipsApi.createMySubscription(4, { membershipPackageId: 6 }),
    ).rejects.toMatchObject({ code: 409 });
  });

  it('Mock Payment thanh toán thành công → đồng bộ ngay trạng thái subscription sang SCHEDULED/ACTIVE', async () => {
    // Trường hợp 1: Subscription #501 của Member #4 bắt đầu trong tương lai -> SCHEDULED
    await mockSimulatePaid(9001, 4);
    const member4Subs = await membershipsApi.listMySubscriptions(4);
    const sub501 = member4Subs.find((s) => s.id === 501);
    expect(sub501?.status).toBe(SubscriptionStatus.SCHEDULED);

    // Trường hợp 2: Member #102 mua gói mới bắt đầu hôm nay -> checkout không cần snapshot -> PAID -> ACTIVE
    const created = await membershipsApi.createMySubscription(102, { membershipPackageId: 1 });
    expect(created.status).toBe(SubscriptionStatus.PENDING_PAYMENT);

    const checkoutRes = await mockFetchCheckoutBySubscription(created.id, 102);
    await mockSimulatePaid(checkoutRes.data.payment.id, 102);

    const member102Subs = await membershipsApi.listMySubscriptions(102);
    const updatedCreated = member102Subs.find((s) => s.id === created.id);
    expect(updatedCreated?.status).toBe(SubscriptionStatus.ACTIVE);
  });

  describe('hủy gói chờ thanh toán (POST /subscriptions/{id}/cancel)', () => {
    it('Member: hộp thoại cảnh báo → xác nhận → gói bị hủy, thông báo thành công, cache được làm mới, phiên QR bị đóng', async () => {
      const user = userEvent.setup();
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
      });
      const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
      const cancelSpy = vi.spyOn(membershipsApi, 'cancelPendingSubscription');

      renderMemberships({ id: 4, role: UserRole.MEMBER }, queryClient);
      await screen.findByText(/Bạn đang có gói chờ thanh toán \(#501\)/i);

      await user.click(screen.getByRole('button', { name: 'Hủy gói chờ thanh toán' }));
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText(/đừng hủy/i)).toBeInTheDocument();
      expect(within(dialog).getByText(/Gói Quý Pro \(90 ngày\) \(#501\)/)).toBeInTheDocument();
      expect(cancelSpy).not.toHaveBeenCalled(); // chưa xác nhận thì chưa gọi BE

      await user.click(within(dialog).getByRole('button', { name: 'Xác nhận hủy gói' }));

      expect(
        await screen.findByText(/Đã hủy gói "Gói Quý Pro \(90 ngày\)" \(#501\)/),
      ).toBeInTheDocument();
      expect(cancelSpy).toHaveBeenCalledExactlyOnceWith(4, 501);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(screen.queryByText(/Bạn đang có gói chờ thanh toán/)).toBeNull();
      expect(screen.queryByRole('button', { name: 'Hủy gói chờ thanh toán' })).toBeNull();
      expect(screen.queryByRole('button', { name: /Tiếp tục thanh toán/ })).toBeNull();

      // Cache subscriptions, payments (checkout/danh sách) và dashboard đều bị invalidate.
      const keys = invalidate.mock.calls.map(([filters]) => filters?.queryKey?.[0]);
      expect(keys).toEqual(expect.arrayContaining(['subscriptions', 'payments', 'dashboard']));

      // Giao dịch QR đang chờ của gói bị đóng như BE: không còn thanh toán/giả lập được nữa.
      await expect(mockSimulatePaid(9001, 4)).rejects.toThrow(/không còn ở trạng thái chờ/);
      expect((await membershipsApi.listMySubscriptions(4)).find((s) => s.id === 501)?.status).toBe(
        SubscriptionStatus.CANCELLED,
      );
    });

    it('chống gửi lặp: bấm xác nhận nhiều lần liên tiếp chỉ gọi BE một lần, nút chuyển "Đang hủy…"', async () => {
      const user = userEvent.setup();
      let release: (
        value: Awaited<ReturnType<typeof membershipsApi.cancelPendingSubscription>>,
      ) => void = () => {};
      const cancelSpy = vi
        .spyOn(membershipsApi, 'cancelPendingSubscription')
        .mockReturnValue(new Promise((resolve) => (release = resolve)));

      renderMemberships({ id: 4, role: UserRole.MEMBER });
      await user.click(await screen.findByRole('button', { name: 'Hủy gói chờ thanh toán' }));
      const dialog = await screen.findByRole('dialog');
      const confirm = within(dialog).getByRole('button', { name: 'Xác nhận hủy gói' });
      await user.dblClick(confirm);
      await user.click(confirm);

      expect(await within(dialog).findByRole('button', { name: 'Đang hủy…' })).toBeDisabled();
      expect(within(dialog).getByRole('button', { name: 'Quay lại' })).toBeDisabled();
      expect(cancelSpy).toHaveBeenCalledTimes(1);
      release({
        id: 501,
        membershipPackageId: 2,
        membershipPackageName: 'Gói Quý Pro (90 ngày)',
        status: SubscriptionStatus.CANCELLED,
        price: 1_950_000,
        startDate: '2026-12-20',
        endDate: '2027-03-19',
        remainingSessions: null,
      });
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(cancelSpy).toHaveBeenCalledTimes(1);
    });

    it('Quay lại / Esc đóng hộp thoại mà không gọi BE, gói vẫn chờ thanh toán', async () => {
      const user = userEvent.setup();
      const cancelSpy = vi.spyOn(membershipsApi, 'cancelPendingSubscription');
      renderMemberships({ id: 4, role: UserRole.MEMBER });

      await user.click(await screen.findByRole('button', { name: 'Hủy gói chờ thanh toán' }));
      await user.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: 'Quay lại' }),
      );

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(cancelSpy).not.toHaveBeenCalled();
      expect(screen.getByText(/Bạn đang có gói chờ thanh toán \(#501\)/)).toBeInTheDocument();
    });

    it('mất mạng: báo lỗi tiếng Việt trong hộp thoại, giữ hộp thoại để thử lại và gói không đổi', async () => {
      const user = userEvent.setup();
      vi.spyOn(membershipsApi, 'cancelPendingSubscription')
        .mockRejectedValueOnce(new ApiClientError(0, 'Network Error'))
        .mockResolvedValueOnce({
          id: 501,
          membershipPackageId: 2,
          membershipPackageName: 'Gói Quý Pro (90 ngày)',
          status: SubscriptionStatus.CANCELLED,
          price: 1_950_000,
          startDate: '2026-12-20',
          endDate: '2027-03-19',
          remainingSessions: null,
        });
      renderMemberships({ id: 4, role: UserRole.MEMBER });

      await user.click(await screen.findByRole('button', { name: 'Hủy gói chờ thanh toán' }));
      const dialog = await screen.findByRole('dialog');
      await user.click(within(dialog).getByRole('button', { name: 'Xác nhận hủy gói' }));

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(/Mất kết nối tới máy chủ/);
      expect(screen.getByRole('dialog')).toBeInTheDocument();

      await user.click(within(dialog).getByRole('button', { name: 'Thử hủy lại' }));
      expect(await screen.findByText(/Đã hủy gói/)).toBeInTheDocument();
    });

    it('409 gói đã có giao dịch PAID → đóng hộp thoại, báo tiếng Việt bằng thông báo của màn hình và refetch', async () => {
      const user = userEvent.setup();
      vi.spyOn(membershipsApi, 'cancelPendingSubscription').mockRejectedValue(
        new ApiClientError(409, 'Subscription already has a paid payment'),
      );
      const listSpy = vi.spyOn(membershipsApi, 'listMySubscriptions');
      renderMemberships({ id: 4, role: UserRole.MEMBER });

      await user.click(await screen.findByRole('button', { name: 'Hủy gói chờ thanh toán' }));
      await user.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xác nhận hủy gói' }),
      );

      expect(
        await screen.findByText(/đã có khoản thanh toán thành công nên không thể hủy/),
      ).toBeInTheDocument();
      expect(screen.queryByText(/already has a paid payment/)).toBeNull();
      expect(screen.queryByRole('dialog')).toBeNull();
      await waitFor(() => expect(listSpy.mock.calls.length).toBeGreaterThanOrEqual(2));
    });

    it('mock giữ đúng hợp đồng BE: giao dịch PAID hoặc cần đối soát chặn hủy (409), gói đã hủy không hủy lần 2', async () => {
      await mockSimulatePaid(9001, 4); // gói #501 → đã thanh toán
      await expect(membershipsApi.cancelPendingSubscription(4, 501)).rejects.toMatchObject({
        code: 409,
        message: 'Only pending-payment subscriptions can be cancelled',
      });

      const created = await membershipsApi.createMySubscription(102, { membershipPackageId: 1 });
      await expect(membershipsApi.cancelPendingSubscription(101, created.id)).rejects.toMatchObject(
        {
          code: 404, // gói của người khác: BE trả 404
        },
      );
      const cancelled = await membershipsApi.cancelPendingSubscription(102, created.id);
      expect(cancelled.status).toBe(SubscriptionStatus.CANCELLED);
      await expect(membershipsApi.cancelPendingSubscription(102, created.id)).rejects.toMatchObject(
        {
          code: 409,
        },
      );
    });

    it('Lễ tân: chỉ gói chờ thanh toán của học viên được chọn có nút hủy hộ; hủy xong mở lại được đăng ký hộ', async () => {
      const user = userEvent.setup();
      const cancelSpy = vi.spyOn(membershipsApi, 'cancelPendingSubscription');
      renderMemberships({ id: 3, role: UserRole.RECEPTIONIST });

      // Học viên không có gói chờ → không có nút hủy.
      await user.click(await screen.findByRole('button', { name: /Nguyễn Thảo Linh/i }));
      await screen.findByText(/Danh sách gói của Nguyễn Thảo Linh/i);
      expect(screen.queryByRole('button', { name: 'Hủy gói chờ thanh toán' })).toBeNull();

      await user.click(screen.getByRole('button', { name: /Phạm Quốc Bảo/i }));
      await screen.findByText(/Học viên đang có gói chờ thanh toán \(#504\)/i);
      await user.click(screen.getByRole('button', { name: 'Hủy gói chờ thanh toán' }));
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText(/học viên Phạm Quốc Bảo/)).toBeInTheDocument();
      expect(within(dialog).getByText(/Nếu học viên đã chuyển khoản/)).toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: 'Xác nhận hủy gói' }));

      expect(
        await screen.findByText(/Đã hủy gói .* \(#504\) của Phạm Quốc Bảo/),
      ).toBeInTheDocument();
      expect(cancelSpy).toHaveBeenCalledExactlyOnceWith(104, 504);
      // Không còn gói chờ → chọn gói là bật lại được nút đăng ký hộ (trước đó bị khóa vì gói trùng).
      await user.selectOptions(screen.getByLabelText(/Chọn gói thành viên đang mở bán/i), '1');
      await waitFor(() =>
        expect(screen.getByRole('button', { name: /Đăng ký hộ học viên/i })).toBeEnabled(),
      );
      expect(screen.queryByRole('button', { name: 'Hủy gói chờ thanh toán' })).toBeNull();
    });
  });

  it('Lễ tân chọn học viên đã có PENDING_PAYMENT (#504) → cảnh báo và khóa tạo gói trùng', async () => {
    const user = userEvent.setup();

    renderMemberships({ id: 3, role: UserRole.RECEPTIONIST });

    await user.click(await screen.findByRole('button', { name: /Phạm Quốc Bảo/i }));

    expect(
      await screen.findByText(/Học viên đang có gói chờ thanh toán \(#504\)/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Đăng ký hộ học viên/i })).toBeDisabled();
  });
});
