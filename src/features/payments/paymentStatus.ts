import { USE_MOCK_API } from '@/shared/api/httpClient';
import {
  PaymentMethod,
  PaymentStatus,
  SubscriptionStatus,
  UserRole,
} from '@/shared/constants/enums';
import {
  MockPaymentUiState,
  type PaymentItem,
  type PaymentSummary,
} from '@/features/payments/types';

// Trạng thái để hiển thị: trạng thái BE + 2 trạng thái giao diện chỉ có trong mock.
export type PaymentDisplayState = PaymentStatus | MockPaymentUiState;

/**
 * Quy tắc hiển thị trạng thái thanh toán:
 * - Chạy API thật: chỉ dùng đúng `status` BE trả về (không tự đổi FAILED thành "đã hủy"/"hết hạn").
 * - Chạy mock: nếu mock gắn `mockUiState` thì hiện trạng thái mô phỏng đó.
 */
export function getPaymentDisplayState(payment: {
  status: PaymentStatus;
  mockUiState?: MockPaymentUiState;
}): PaymentDisplayState {
  if (USE_MOCK_API && payment.mockUiState) return payment.mockUiState;
  return payment.status;
}

export const PAYMENT_STATE_META: Record<
  PaymentDisplayState,
  { label: string; tone: 'neutral' | 'success' | 'warning' | 'danger'; mockOnly: boolean }
> = {
  [PaymentStatus.PENDING]: { label: 'Chờ thanh toán', tone: 'warning', mockOnly: false },
  [PaymentStatus.RECONCILIATION_REQUIRED]: {
    label: 'Cần đối soát',
    tone: 'warning',
    mockOnly: false,
  },
  [PaymentStatus.PAID]: { label: 'Đã thanh toán', tone: 'success', mockOnly: false },
  [PaymentStatus.FAILED]: { label: 'Thất bại', tone: 'danger', mockOnly: false },
  [PaymentStatus.REFUNDED]: { label: 'Đã hoàn tiền', tone: 'neutral', mockOnly: false },
  [MockPaymentUiState.CANCELLED]: { label: 'Đã hủy (mock)', tone: 'danger', mockOnly: true },
  [MockPaymentUiState.EXPIRED]: { label: 'Hết hạn (mock)', tone: 'neutral', mockOnly: true },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  [PaymentMethod.CASH]: 'Tiền mặt',
  [PaymentMethod.BANK_TRANSFER]: 'Chuyển khoản',
  [PaymentMethod.ONLINE]: 'PayOS',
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

// Nhóm chỉ hỗ trợ tiền mặt tại quầy và PayOS online → bộ lọc chỉ có 2 lựa chọn này.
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
  ...(USE_MOCK_API ? [MockPaymentUiState.CANCELLED, MockPaymentUiState.EXPIRED] : []),
];

export function getReconciliationGuidance(role: UserRole): { title: string; body: string } {
  if (role === UserRole.MANAGER) {
    return {
      title: 'Giao dịch cần Quản lý đối soát với cổng thanh toán',
      body: 'Cổng thanh toán báo có phát sinh hoặc webhook đến muộn chưa khớp trạng thái nội bộ. Kiểm tra đối soát trên PayOS/VNPAY và xử lý hoàn tiền (nếu cần) trước khi cho phép thanh toán lại.',
    };
  }
  if (role === UserRole.RECEPTIONIST) {
    return {
      title: 'Không thu tiền tại quầy — cần chuyển Quản lý đối soát',
      body: 'Giao dịch trực tuyến của gói đăng ký này đang ở trạng thái Cần đối soát. Tuyệt đối không thu thêm tiền mặt/chuyển khoản; báo Quản lý trung tâm kiểm tra với cổng thanh toán.',
    };
  }
  return {
    title: 'Giao dịch đang chờ đối soát — không thanh toán lại',
    body: 'Hệ thống đang xác minh trạng thái thực tế với cổng thanh toán. Vui lòng không chuyển khoản lại hoặc nộp tiền tại quầy; kiểm tra lại trạng thái sau ít phút hoặc liên hệ quầy lễ tân kèm mã giao dịch.',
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

/** Member chỉ được tiếp tục trả tiền khi là thanh toán PayOS đang chờ. */
export function canContinueCheckout(payment: PaymentItem): boolean {
  return (
    payment.method === PaymentMethod.ONLINE &&
    getPaymentDisplayState(payment) === PaymentStatus.PENDING
  );
}
