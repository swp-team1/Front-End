import type { CSSProperties } from 'react';
import { PaymentStatus, SubscriptionStatus } from '@/shared/constants/enums';
import { ProgressStepper, type ProgressStepItem } from '@/shared/components/ProgressStepper';
import type { MemberPaymentRecord } from '@/features/payments/types';

// Khai báo cục bộ các semantic token của ProgressStepper để không sửa src/index.css (tránh xung đột với PR #22).
const PAYMENT_STEPPER_STYLE = {
  '--stepper-completed-bg': '#047857',
  '--stepper-completed-fg': '#ffffff',
  '--stepper-completed-border': '#047857',
  '--stepper-current-bg': '#ecfdf5',
  '--stepper-current-fg': '#064e3b',
  '--stepper-current-border': '#047857',
  '--stepper-upcoming-bg': '#ffffff',
  '--stepper-upcoming-fg': '#64748b',
  '--stepper-upcoming-border': '#cbd5e1',
  '--stepper-error-bg': '#fff1f2',
  '--stepper-error-fg': '#be123c',
  '--stepper-error-border': '#e11d48',
  '--stepper-connector': '#e2e8f0',
  '--stepper-connector-completed': '#059669',
  '--stepper-connector-error': '#fda4af',
  '--stepper-label': '#0f172a',
  '--stepper-label-current': '#020617',
  '--stepper-label-upcoming': '#475569',
  '--stepper-label-error': '#9f1239',
  '--stepper-desc': '#475569',
  '--stepper-hover-bg': 'rgba(15, 23, 42, 0.05)',
} as CSSProperties;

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
      description: 'Đã chốt giá & thời hạn gói',
      status: 'completed',
    },
    {
      id: 'checkout',
      label: 'Khởi tạo PayOS',
      description: isReconciliation
        ? 'Cần đối soát trạng thái cổng'
        : isPending && !hasSafeCheckoutUrl
          ? 'Đang chờ liên kết xác nhận'
          : 'Tạo liên kết chống trùng lặp',
      status: step2Status,
    },
    {
      id: 'confirm',
      label: 'Xác nhận thanh toán',
      description: isPaid
        ? 'BE đã nhận webhook hợp lệ'
        : isReconciliation
          ? 'Đang chờ đối soát — không trả lại'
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
      description: isPaid ? 'Đã kích hoạt gói & sẵn sàng PDF' : 'Tự động kích hoạt sau khi PAID',
      status: step4Status,
    },
  ];
}

export function PaymentFlowStepper(props: PaymentFlowStepperProps) {
  const steps = buildPaymentFlowSteps(props);
  return (
    <div
      style={PAYMENT_STEPPER_STYLE}
      className="rounded-xl border border-slate-200 bg-white px-4 py-4 sm:px-6"
    >
      <ProgressStepper
        ariaLabel="Tiến trình thanh toán gói tập"
        steps={steps}
        orientation="responsive"
        size="sm"
      />
    </div>
  );
}
