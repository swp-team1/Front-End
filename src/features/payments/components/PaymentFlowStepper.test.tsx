import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PaymentStatus, SubscriptionStatus } from '@/shared/constants/enums';
import { PaymentFlowStepper } from '@/features/payments/components/PaymentFlowStepper';

describe('PaymentFlowStepper', () => {
  it('không hướng dẫn tạo mã QR mới khi gói đã CANCELLED dù payment báo canRetryOnline=true', () => {
    render(
      <PaymentFlowStepper
        subscriptionStatus={SubscriptionStatus.CANCELLED}
        payment={{
          status: PaymentStatus.FAILED,
          checkoutUrl: 'https://qr.sepay.vn/img?des=DH5',
          canRetryOnline: true,
          failureReason: 'Subscription cancelled',
        }}
        hasSafeCheckoutUrl
      />,
    );

    expect(screen.getByText('Mã QR đã đóng do gói bị hủy')).toBeInTheDocument();
    expect(screen.getByText('Gói đăng ký đã hủy, phiên thanh toán đã đóng')).toBeInTheDocument();
    expect(screen.queryByText(/có thể tạo mã mới/i)).toBeNull();
    expect(screen.queryByText('Tạo mã VietQR')).toBeNull();
  });

  it('vẫn không hướng dẫn tạo QR mới khi chỉ biết payment có failureReason="Subscription cancelled"', () => {
    render(
      <PaymentFlowStepper
        subscriptionStatus={null}
        payment={{
          status: PaymentStatus.FAILED,
          checkoutUrl: null,
          canRetryOnline: true,
          failureReason: 'Subscription cancelled',
        }}
      />,
    );

    expect(screen.getByText('Gói đăng ký đã hủy, phiên thanh toán đã đóng')).toBeInTheDocument();
    expect(screen.queryByText(/có thể tạo mã mới/i)).toBeNull();
  });

  it('hiển thị trạng thái gói đã hủy khi mở checkout của gói CANCELLED chưa từng tạo payment', () => {
    render(<PaymentFlowStepper subscriptionStatus={SubscriptionStatus.CANCELLED} payment={null} />);

    expect(screen.getByText('Mã QR đã đóng do gói bị hủy')).toBeInTheDocument();
    expect(screen.getByText('Gói đăng ký đã hủy, phiên thanh toán đã đóng')).toBeInTheDocument();
    expect(screen.queryByText('Tạo mã VietQR')).toBeNull();
  });

  it('ưu tiên cảnh báo đối soát nếu gói đã CANCELLED nhưng có giao dịch RECONCILIATION_REQUIRED', () => {
    render(
      <PaymentFlowStepper
        subscriptionStatus={SubscriptionStatus.CANCELLED}
        payment={{
          status: PaymentStatus.RECONCILIATION_REQUIRED,
          checkoutUrl: null,
          canRetryOnline: false,
          failureReason: 'Late SePay confirmation received; refund required',
        }}
        hasReconciliationBlock
      />,
    );

    expect(screen.getByText('Cần đối soát khoản chuyển khoản')).toBeInTheDocument();
    expect(screen.getByText('Đang đối soát, đừng trả lại')).toBeInTheDocument();
  });

  it('vẫn giữ hướng dẫn tạo mã mới khi gói đang PENDING_PAYMENT và phiên cũ bị hủy/hết hạn cho phép retry', () => {
    render(
      <PaymentFlowStepper
        subscriptionStatus={SubscriptionStatus.PENDING_PAYMENT}
        payment={{
          status: PaymentStatus.FAILED,
          checkoutUrl: null,
          canRetryOnline: true,
          failureReason: 'Cancelled',
        }}
      />,
    );

    expect(screen.getByText('Phiên cũ đã đóng, có thể tạo mã mới')).toBeInTheDocument();
  });
});
