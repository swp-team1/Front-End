import { USE_MOCK_API } from '@/shared/api/httpClient';
import {
  PaymentMethod,
  PaymentStatus,
  SubscriptionStatus,
  UserRole,
} from '@/shared/constants/enums';
import {
  PAYMENT_EXPIRED_REASON,
  PaymentOutcomeState,
  type PaymentItem,
  type PaymentSummary,
} from '@/features/payments/types';

// Trạng thái để hiển thị: trạng thái BE + 2 nhãn suy ra từ giao dịch FAILED (Đã hủy / Hết hạn).
export type PaymentDisplayState = PaymentStatus | PaymentOutcomeState;

/**
 * Quy tắc hiển thị trạng thái thanh toán (giống nhau ở mock và API thật):
 * - BE chỉ có PENDING / RECONCILIATION_REQUIRED / PAID / FAILED / REFUNDED.
 * - FAILED có `cancelledAt` → "Đã hủy" (BE đặt khi phiên PENDING bị hủy).
 * - FAILED có failureReason 'Payment expired' → "Hết hạn" (BE đặt khi job đóng phiên quá hạn).
 * - Mọi FAILED còn lại giữ nguyên "Thất bại". Không suy diễn thêm từ dữ liệu khác.
 */
export function getPaymentDisplayState(payment: {
  status: PaymentStatus;
  cancelledAt?: string | null;
  failureReason?: string | null;
}): PaymentDisplayState {
  if (payment.status !== PaymentStatus.FAILED) return payment.status;
  if (payment.cancelledAt) return PaymentOutcomeState.CANCELLED;
  if (payment.failureReason?.trim().toLowerCase() === PAYMENT_EXPIRED_REASON.toLowerCase()) {
    return PaymentOutcomeState.EXPIRED;
  }
  return payment.status;
}

export const PAYMENT_STATE_META: Record<
  PaymentDisplayState,
  { label: string; tone: 'neutral' | 'success' | 'warning' | 'danger'; clientDerived: boolean }
> = {
  [PaymentStatus.PENDING]: { label: 'Chờ thanh toán', tone: 'warning', clientDerived: false },
  [PaymentStatus.RECONCILIATION_REQUIRED]: {
    label: 'Cần đối soát',
    tone: 'warning',
    clientDerived: false,
  },
  [PaymentStatus.PAID]: { label: 'Đã thanh toán', tone: 'success', clientDerived: false },
  [PaymentStatus.FAILED]: { label: 'Thất bại', tone: 'danger', clientDerived: false },
  [PaymentStatus.REFUNDED]: { label: 'Đã hoàn tiền', tone: 'neutral', clientDerived: false },
  [PaymentOutcomeState.CANCELLED]: { label: 'Đã hủy', tone: 'danger', clientDerived: true },
  [PaymentOutcomeState.EXPIRED]: { label: 'Hết hạn', tone: 'neutral', clientDerived: true },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  [PaymentMethod.CASH]: 'Tiền mặt',
  [PaymentMethod.BANK_TRANSFER]: 'Chuyển khoản',
  [PaymentMethod.ONLINE]: 'VietQR (SePay)',
};

export const SUBSCRIPTION_STATUS_META: Record<
  SubscriptionStatus,
  { label: string; tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger' }
> = {
  [SubscriptionStatus.PENDING_PAYMENT]: { label: 'Chờ thanh toán', tone: 'warning' },
  [SubscriptionStatus.SCHEDULED]: { label: 'Chờ kích hoạt', tone: 'info' },
  [SubscriptionStatus.ACTIVE]: { label: 'Đang hoạt động', tone: 'success' },
  [SubscriptionStatus.EXPIRED]: { label: 'Đã hết hạn', tone: 'neutral' },
  [SubscriptionStatus.CANCELLED]: { label: 'Đã hủy', tone: 'danger' },
};

// Nhóm chỉ hỗ trợ tiền mặt tại quầy và VietQR (SePay) online → bộ lọc chỉ có 2 lựa chọn này.
export const SUPPORTED_PAYMENT_METHODS: PaymentMethod[] = [
  PaymentMethod.CASH,
  PaymentMethod.ONLINE,
];

// Lựa chọn trong ô lọc trạng thái: trạng thái BE, cộng thêm trạng thái mô phỏng khi chạy mock.
export const FILTERABLE_PAYMENT_STATES: PaymentDisplayState[] = [
  PaymentStatus.PENDING,
  PaymentStatus.RECONCILIATION_REQUIRED,
  PaymentStatus.PAID,
  PaymentStatus.FAILED,
  PaymentStatus.REFUNDED,
  // BE không lọc theo hủy/hết hạn (cùng là FAILED) nên hai nhãn này chỉ lọc được ở mock.
  ...(USE_MOCK_API ? [PaymentOutcomeState.CANCELLED, PaymentOutcomeState.EXPIRED] : []),
];

export function getReconciliationGuidance(role: UserRole): { title: string; body: string } {
  if (role === UserRole.MANAGER) {
    return {
      title: 'Giao dịch cần Quản lý đối soát với cổng thanh toán',
      body: 'Có khoản chuyển khoản đến muộn hoặc giao dịch cũ (PayOS) chưa khớp trạng thái nội bộ. Đối chiếu sao kê ngân hàng/SePay, hoàn tiền nếu cần rồi mới cho phép thanh toán lại.',
    };
  }
  if (role === UserRole.RECEPTIONIST) {
    return {
      title: 'Không thu tiền tại quầy — cần chuyển Quản lý đối soát',
      body: 'Giao dịch trực tuyến của gói đăng ký này đang ở trạng thái Cần đối soát. Tuyệt đối không thu thêm tiền mặt/chuyển khoản; báo Quản lý trung tâm đối chiếu sao kê ngân hàng.',
    };
  }
  return {
    title: 'Giao dịch đang chờ đối soát — không thanh toán lại',
    body: 'Trung tâm đang đối chiếu khoản chuyển khoản của bạn. Vui lòng không chuyển khoản lại hoặc nộp tiền tại quầy; kiểm tra lại trạng thái sau ít phút hoặc liên hệ quầy lễ tân kèm mã giao dịch.',
  };
}

/** Tính 3 thẻ số liệu từ danh sách đang hiển thị (không gọi thêm API). */
export function summarizePayments(payments: PaymentItem[]): PaymentSummary {
  let totalCollected = 0;
  let onlinePaidCount = 0;
  let pendingCount = 0;
  for (const payment of payments) {
    const state = getPaymentDisplayState(payment);
    if (state === PaymentStatus.PAID) {
      totalCollected += payment.amount;
      if (payment.method === PaymentMethod.ONLINE) onlinePaidCount += 1;
    }
    if (state === PaymentStatus.PENDING) pendingCount += 1;
  }
  return { totalCollected, onlinePaidCount, pendingCount };
}

/** Member chỉ được tiếp tục trả tiền khi là thanh toán VietQR online đang chờ. */
export function canContinueCheckout(payment: PaymentItem): boolean {
  return (
    payment.method === PaymentMethod.ONLINE &&
    getPaymentDisplayState(payment) === PaymentStatus.PENDING
  );
}
