import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { paymentsApi } from '@/features/payments/api/paymentsApi';
import { PAYMENT_POLL_MS } from '@/features/payments/hooks/usePayments';
import { resetPaymentsMock } from '@/mocks/paymentsMock';
import { PaymentsPage } from '@/features/payments/pages/PaymentsPage';
import { PaymentCheckoutPage } from '@/features/payments/pages/PaymentCheckoutPage';
import { PaymentResultPage } from '@/features/payments/pages/PaymentResultPage';

vi.hoisted(() => {
  vi.stubEnv('VITE_USE_MOCK', 'true');
});

const MEMBER_ID = 4;

function Pathname() {
  const { pathname } = useLocation();
  return <output aria-label="Đường dẫn hiện tại">{pathname}</output>;
}

function renderAt(path: string, role: UserRole, memberId = MEMBER_ID) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Pathname />
        <Routes>
          <Route
            path={ROUTES.PAYMENTS}
            element={<PaymentsPage viewer={{ id: memberId, role }} />}
          />
          <Route
            path={ROUTES.PAYMENT_SUBSCRIPTION_CHECKOUT}
            element={<PaymentCheckoutPage memberId={memberId} entry="subscription" />}
          />
          <Route
            path={ROUTES.PAYMENT_CHECKOUT}
            element={<PaymentCheckoutPage memberId={memberId} />}
          />
          <Route
            path={ROUTES.PAYMENT_RETURN}
            element={<PaymentResultPage source="return" memberId={memberId} />}
          />
          <Route
            path={ROUTES.PAYMENT_CANCEL}
            element={<PaymentResultPage source="cancel" memberId={memberId} />}
          />
          <Route path={ROUTES.DASHBOARD} element={<p>Dashboard</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('Màn giao dịch (Manager, Lễ tân)', () => {
  beforeEach(() => {
    resetPaymentsMock();
  });

  it('báo đang dùng mock và ghi rõ Xuất Excel chưa hỗ trợ', async () => {
    renderAt(ROUTES.PAYMENTS, UserRole.MANAGER);
    expect(screen.getByText(/dữ liệu mock/i)).toBeInTheDocument();
    expect(
      screen.getByText('Số liệu tổng hợp dưới đây được tính theo bộ lọc hiện tại.'),
    ).toBeInTheDocument();
    const exportButton = screen.getByRole('button', { name: /Xuất Excel/ });
    expect(exportButton).toBeDisabled();
    expect(within(exportButton).getByText('Chưa hỗ trợ')).toBeInTheDocument();
  });

  it('lọc theo trạng thái mô phỏng “Đã hủy (mock)”', async () => {
    renderAt(ROUTES.PAYMENTS, UserRole.MANAGER);
    // Bỏ lọc theo ngày để test không phụ thuộc giờ chạy
    fireEvent.change(screen.getByLabelText('Ngày tạo'), { target: { value: '' } });
    await waitFor(() => expect(screen.getAllByText('Nguyễn Thảo Linh').length).toBeGreaterThan(0));

    fireEvent.change(screen.getByLabelText('Trạng thái'), { target: { value: 'CANCELLED' } });
    await waitFor(() => {
      expect(screen.queryAllByText('Nguyễn Thảo Linh')).toHaveLength(0);
    });
    expect((await screen.findAllByText('Lê Ngọc Anh')).length).toBeGreaterThan(0);
  });

  it('tự cập nhật danh sách hết hạn khi kết quả lọc ban đầu trống', async () => {
    // Giao dịch mock đã hết hạn được tạo từ hôm trước và nằm ngoài bộ lọc ngày.
    vi.setSystemTime(new Date('2026-12-04T17:30:00Z'));
    resetPaymentsMock();
    const checkout = await paymentsApi.getCheckout(9001, MEMBER_ID);

    renderAt(ROUTES.PAYMENTS, UserRole.MANAGER);
    fireEvent.change(screen.getByLabelText('Trạng thái'), { target: { value: 'EXPIRED' } });
    expect(await screen.findByText('Không có giao dịch phù hợp bộ lọc.')).toBeInTheDocument();

    const statusFilter = screen.getByLabelText('Trạng thái');
    statusFilter.focus();
    vi.setSystemTime(Date.parse(checkout.expiresAt));
    expect(
      await screen.findByRole(
        'button',
        { name: 'Xem giao dịch #9001' },
        { timeout: PAYMENT_POLL_MS + 2000 },
      ),
    ).toBeInTheDocument();
    expect(statusFilter).toHaveFocus();
  }, 10000);

  it('cho phép lễ tân chọn giao dịch bằng bàn phím', async () => {
    const user = userEvent.setup();
    renderAt(ROUTES.PAYMENTS, UserRole.RECEPTIONIST);
    fireEvent.change(screen.getByLabelText('Ngày tạo'), { target: { value: '' } });
    const receipt = await screen.findByRole('button', { name: 'Xem giao dịch #9003' });
    await user.tab();
    expect(screen.getByLabelText('Tên hoặc email hội viên')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Tìm hội viên' })).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText('Ngày tạo')).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText('Trạng thái')).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText('Phương thức')).toHaveFocus();
    for (const rowAction of screen.getAllByRole('button', { name: /Xem giao dịch/ })) {
      await user.tab();
      expect(rowAction).toHaveFocus();
      if (rowAction === receipt) break;
    }
    await user.keyboard('{Enter}');
    expect(receipt).toHaveAttribute('aria-pressed', 'true');
    const detailHeading = screen.getByRole('heading', { name: '#9003' });
    expect(detailHeading).toHaveFocus();
    expect(screen.getByText('Người nhận tiền')).toBeInTheDocument();

    await user.click(receipt);
    expect(detailHeading).toHaveFocus();
  });

  it('ô lọc phương thức chỉ có tiền mặt và VietQR (SePay)', () => {
    renderAt(ROUTES.PAYMENTS, UserRole.MANAGER);
    const options = within(screen.getByLabelText('Phương thức')).getAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual(['Tất cả', 'Tiền mặt', 'VietQR (SePay)']);
  });
});

describe('Luồng VietQR của Member', () => {
  beforeEach(() => {
    resetPaymentsMock();
  });

  it('Member chỉ thấy thanh toán của mình và có nút tiếp tục thanh toán', async () => {
    renderAt(ROUTES.PAYMENTS, UserRole.MEMBER);
    expect(await screen.findByRole('link', { name: 'Tiếp tục thanh toán' })).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(3); // 1 dòng tiêu đề + 2 thanh toán
  });

  it('SePay báo đã nhận tiền → chuyển sang trang kết quả thành công', async () => {
    const user = userEvent.setup();
    renderAt('/payments/checkout/9001', UserRole.MEMBER);

    expect(await screen.findByText('Gói Quý Pro (90 ngày)')).toBeInTheDocument();
    expect(screen.getByText(/Hết hạn sau/)).toBeInTheDocument();

    await user.tab();
    expect(screen.getByRole('link', { name: 'Về trang thanh toán' })).toHaveFocus();
    for (const name of [
      'Sao chép tên ngân hàng',
      'Sao chép số tài khoản',
      'Sao chép số tiền',
      'Sao chép nội dung chuyển khoản',
    ]) {
      await user.tab();
      expect(screen.getByRole('button', { name })).toHaveFocus();
    }
    await user.tab();
    expect(screen.getByRole('button', { name: 'Hủy thanh toán' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: /SePay báo đã nhận tiền/ })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(await screen.findByText('Thanh toán thành công')).toBeInTheDocument();
    expect(screen.getByLabelText('Đường dẫn hiện tại')).toHaveTextContent(ROUTES.PAYMENT_RETURN);
    expect(screen.getByRole('link', { name: 'Về trang thanh toán' })).toHaveAttribute(
      'href',
      ROUTES.PAYMENTS,
    );
    expect(screen.getByRole('button', { name: /Tải hóa đơn PDF/ })).toBeDisabled();
  });

  it('hủy thanh toán qua Modal (không dùng window.confirm) → trang hủy hiện trạng thái mô phỏng', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm');
    const user = userEvent.setup();
    renderAt('/payments/checkout/9001', UserRole.MEMBER);

    await user.click(await screen.findByRole('button', { name: 'Hủy thanh toán' }));
    expect(confirmSpy).not.toHaveBeenCalled();

    const dialog = screen.getByRole('dialog', { name: 'Hủy phiên thanh toán mô phỏng' });
    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận hủy' }));

    await waitFor(() =>
      expect(screen.getByLabelText('Đường dẫn hiện tại')).toHaveTextContent(ROUTES.PAYMENT_CANCEL),
    );
    expect(await screen.findByText('Thanh toán chưa hoàn tất — Đã hủy')).toBeInTheDocument();
  });

  it('không xem được thanh toán của người khác', async () => {
    renderAt('/payments/checkout/9004', UserRole.MEMBER);
    expect(await screen.findByRole('alert')).toHaveTextContent('Không tìm thấy thanh toán');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Không thể tải phiên thanh toán',
    );
  });

  it('đưa giao dịch đã hết hạn tới kết quả và khóa các thao tác thanh toán', async () => {
    const checkout = await paymentsApi.getCheckout(9001, MEMBER_ID);
    vi.setSystemTime(Date.parse(checkout.expiresAt));
    renderAt('/payments/checkout/9001', UserRole.MEMBER);
    expect(await screen.findByText('Thanh toán chưa hoàn tất — Hết hạn')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Giả lập|Hủy thanh toán/ })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Tiếp tục thanh toán' })).toBeNull();
  });

  it('bỏ qua status và code trên URL khi giao dịch đang chờ', async () => {
    renderAt('/payments/return?paymentId=9001&status=PAID&code=00', UserRole.MEMBER);
    expect(await screen.findByText('Đang chờ hệ thống xác nhận')).toBeInTheDocument();
    expect(screen.queryByText('Thanh toán thành công')).toBeNull();
  });

  it('từ chối thanh toán tiền mặt trong luồng kết quả VietQR', async () => {
    renderAt('/payments/return?paymentId=9007', UserRole.MEMBER);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Giao dịch này không thanh toán qua VietQR',
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Không thể kiểm tra thanh toán',
    );
  });

  it('từ chối mã thanh toán ngoài định dạng thập phân', () => {
    const checkout = vi.spyOn(paymentsApi, 'getCheckout');
    renderAt('/payments/checkout/0x2329', UserRole.MEMBER);
    expect(screen.getByRole('alert')).toHaveTextContent('Mã thanh toán không hợp lệ');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Không thể mở phiên thanh toán',
    );
    expect(checkout).not.toHaveBeenCalled();
  });

  it('rời trang thanh toán khi chưa trả tiền: vẫn hiện trạng thái chờ do hệ thống xác nhận', async () => {
    renderAt('/payments/cancel?paymentId=9001', UserRole.MEMBER);
    expect(await screen.findByText('Bạn đã rời trang thanh toán')).toBeInTheDocument();
    expect(screen.getAllByText('Chờ thanh toán').length).toBeGreaterThan(0);
  });

  it('tương thích route /payments/subscriptions/:subscriptionId/checkout ở chế độ mock', async () => {
    renderAt('/payments/subscriptions/501/checkout', UserRole.MEMBER);
    expect(
      await screen.findByRole('heading', { name: 'Gói Quý Pro (90 ngày)' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Đang chờ thanh toán…')).toBeInTheDocument();
  });
});
