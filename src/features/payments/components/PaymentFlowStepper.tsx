import { PaymentStatus, SubscriptionStatus } from '@/shared/constants/enums';
import { ProgressStepper, type ProgressStepItem } from '@/shared/components/ProgressStepper';
import type { MemberPaymentRecord } from '@/features/payments/types';

interface PaymentFlowStepperProps {
  payment?: Pick<MemberPaymentRecord, 'status' | 'checkoutUrl' | 'canRetryOnline'> | null;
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

  const step2Status: ProgressStepItem['status'] =
    isPaid || isRefunded || (isPending && hasSafeCheckoutUrl)
      ? 'completed'
      : isReconciliation || (isFailed && payment?.canRetryOnline !== true)
        ? 'error'
        : 'current';

  const step3Status: ProgressStepItem['status'] = isPaid
    ? 'completed'
    : isReconciliation || isFailed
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
      label: 'Khởi tạo PayOS',
      description: isReconciliation
        ? 'Cần đối soát với PayOS'
        : isPending && !hasSafeCheckoutUrl
          ? 'Đang chờ liên kết xác nhận'
          : 'Tạo mã thanh toán',
      status: step2Status,
    },
    {
      id: 'confirm',
      label: 'Xác nhận thanh toán',
      description: isPaid
        ? 'Đã nhận được tiền'
        : isReconciliation
          ? 'Đang đối soát, đừng trả lại'
          : isFailed
            ? payment?.canRetryOnline === true
              ? 'Liên kết cũ đã đóng, có thể thử lại'
              : 'Chưa hoàn tất thanh toán'
            : 'Chờ xác nhận từ PayOS',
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
