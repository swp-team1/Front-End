import { PaymentStatus, SubscriptionStatus } from '@/shared/constants/enums';
import { ProgressStepper, type ProgressStepItem } from '@/shared/components/ProgressStepper';
import { isSubscriptionCancelledPayment } from '@/features/payments/sepayCheckout';
import type { MemberPaymentRecord } from '@/features/payments/types';

interface PaymentFlowStepperProps {
  payment?:
    | (Pick<MemberPaymentRecord, 'status' | 'checkoutUrl' | 'canRetryOnline'> &
        Partial<Pick<MemberPaymentRecord, 'failureReason'>>)
    | null;
  subscriptionStatus?: SubscriptionStatus | null;
  hasSafeCheckoutUrl?: boolean;
  hasReconciliationBlock?: boolean;
  hasBlockingFailure?: boolean;
}

function buildPaymentFlowSteps({
  payment,
  subscriptionStatus,
  hasSafeCheckoutUrl = false,
  hasReconciliationBlock = false,
  hasBlockingFailure = false,
}: PaymentFlowStepperProps): ProgressStepItem[] {
  const status = payment?.status;
  const isPaid = status === PaymentStatus.PAID;
  const isReconciliation =
    status === PaymentStatus.RECONCILIATION_REQUIRED || hasReconciliationBlock;
  const isFailed = status === PaymentStatus.FAILED || hasBlockingFailure;
  const isRefunded = status === PaymentStatus.REFUNDED;
  const isPending = status === PaymentStatus.PENDING;
  const isSubActivated =
    subscriptionStatus === SubscriptionStatus.ACTIVE ||
    subscriptionStatus === SubscriptionStatus.SCHEDULED;
  const isSubCancelled =
    subscriptionStatus === SubscriptionStatus.CANCELLED ||
    (payment
      ? isSubscriptionCancelledPayment({
          status: payment.status,
          failureReason: payment.failureReason ?? null,
        })
      : false);
  const isSubClosed =
    subscriptionStatus !== undefined &&
    subscriptionStatus !== null &&
    subscriptionStatus !== SubscriptionStatus.PENDING_PAYMENT;
  const canRetry = payment?.canRetryOnline === true && !isSubCancelled && !isSubClosed;

  const step2Status: ProgressStepItem['status'] =
    isPaid || isRefunded || (isPending && hasSafeCheckoutUrl)
      ? 'completed'
      : isReconciliation || isSubCancelled || (isFailed && !canRetry)
        ? 'error'
        : 'current';

  const step3Status: ProgressStepItem['status'] = isPaid
    ? 'completed'
    : isReconciliation || isFailed || isSubCancelled
      ? 'error'
      : isPending && hasSafeCheckoutUrl
        ? 'current'
        : 'upcoming';

  const step4Status: ProgressStepItem['status'] =
    isPaid && (isSubActivated || subscriptionStatus === undefined || subscriptionStatus === null)
      ? 'completed'
      : isPaid
        ? 'current'
        : 'upcoming';

  return [
    {
      id: 'subscription',
      label: 'Tạo đăng ký',
      description: 'Đã chốt giá và thời hạn gói',
      status: 'completed',
    },
    {
      id: 'checkout',
      label: 'Tạo mã QR',
      description: isReconciliation
        ? 'Cần đối soát khoản chuyển khoản'
        : isSubCancelled
          ? 'Mã QR đã đóng do gói bị hủy'
          : isPending && !hasSafeCheckoutUrl
            ? 'Đang chờ mã QR từ hệ thống'
            : 'Tạo mã VietQR',
      status: step2Status,
    },
    {
      id: 'confirm',
      label: 'Chuyển khoản & xác nhận',
      description: isPaid
        ? 'Đã nhận được tiền'
        : isReconciliation
          ? 'Đang đối soát, đừng trả lại'
          : isSubCancelled
            ? 'Gói đăng ký đã hủy, phiên thanh toán đã đóng'
            : isFailed
              ? canRetry
                ? 'Phiên cũ đã đóng, có thể tạo mã mới'
                : 'Chưa hoàn tất thanh toán'
              : 'Chờ hệ thống nhận tiền',
      status: step3Status,
    },
    {
      id: 'activate',
      label: 'Kích hoạt & hóa đơn',
      description: isPaid ? 'Hóa đơn đã sẵn sàng' : 'Tự động sau khi trả tiền',
      status: step4Status,
    },
  ];
}

export function PaymentFlowStepper(props: PaymentFlowStepperProps) {
  // Chỉ bước đang làm hoặc bước lỗi mới cần mô tả, để thanh này gọn trên điện thoại.
  const steps = buildPaymentFlowSteps(props).map((step) => ({
    ...step,
    description:
      step.status === 'current' || step.status === 'error' ? step.description : undefined,
  }));
  return (
    <div className="border-b border-line pb-5">
      <ProgressStepper
        ariaLabel="Tiến trình thanh toán gói tập"
        steps={steps}
        orientation="horizontal"
        size="sm"
      />
    </div>
  );
}
