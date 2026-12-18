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

function renderMemberships(viewer: { id: number; role: UserRole }) {
  const queryClient = new QueryClient({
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

  it('Manager xem đủ gói đang mở bán và tạm ngưng, tạo gói mới và xóa mềm thành công', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);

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

    // Xóa mềm gói vừa tạo
    const deleteButtons = screen.getAllByRole('button', { name: 'Xóa' });
    await user.click(deleteButtons[0]);

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/Đã xóa gói/i);
    });
  });

  it('Manager nhập giá thập phân hoặc 0 VND → chặn gửi form để tương thích PayOS', async () => {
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

  it('Member bấm hủy gói chờ → mở Modal xác nhận (không dùng window.confirm) và gọi API hủy khi xác nhận', async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, 'confirm');
    const cancelSpy = vi.spyOn(membershipsApi, 'cancelSubscription').mockResolvedValue({
      id: 501,
      membershipPackageId: 1,
      membershipPackageName: 'Gói Tháng Cơ bản (30 ngày)',
      status: SubscriptionStatus.CANCELLED,
      price: 650_000,
      startDate: '2026-12-10',
      endDate: '2027-01-08',
      remainingSessions: 12,
    });

    renderMemberships({ id: 4, role: UserRole.MEMBER });

    expect(await screen.findByText(/Bạn đang có gói chờ thanh toán \(#501\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hủy gói chờ này' }));
    expect(confirmSpy).not.toHaveBeenCalled();

    const dialog = screen.getByRole('dialog', { name: 'Hủy gói chờ thanh toán' });
    expect(dialog).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận hủy' }));

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledExactlyOnceWith(501);
    });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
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
