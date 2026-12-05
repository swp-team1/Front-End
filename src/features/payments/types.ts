import type { PaymentMethod, PaymentStatus } from '@/shared/constants/enums';

// View model của UI và fixture mock. Hợp đồng HTTP sẽ được xác nhận khi tích hợp BE.
export interface PaymentItem {
  id: number;
  subscriptionId: number;
  memberId: number;
  memberName: string;
  memberEmail: string;
  packageName: string;
  amount: number; // VND
  method: PaymentMethod;
  status: PaymentStatus;
  orderCode: string | null;
  transactionReference: string | null;
  receivedByName: string | null;
  createdAt: string; // UTC ISO-8601
  paidAt: string | null; // UTC ISO-8601
  // Trạng thái giao diện CHỈ có trong mock. BE dev chưa thống nhất "đã hủy" / "hết hạn"
  // nên FE không tự suy ra từ status; khi chạy API thật trường này luôn bị bỏ qua.
  mockUiState?: MockPaymentUiState;
}

export const MockPaymentUiState = {
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
} as const;
export type MockPaymentUiState = (typeof MockPaymentUiState)[keyof typeof MockPaymentUiState];

// Bộ lọc màn giao dịch. Bỏ trống = không lọc.
export interface PaymentListQuery {
  date?: string; // YYYY-MM-DD theo giờ Việt Nam
  method?: PaymentMethod;
  status?: PaymentStatus | MockPaymentUiState; // trạng thái mock chỉ xuất hiện khi chạy mock
}

// View model minh họa checkout. Các trường ngân hàng chỉ dùng trong fixture.
export interface PaymentCheckoutInfo {
  payment: PaymentItem;
  durationDays: number;
  startDate: string; // YYYY-MM-DD (cột DATE, không có múi giờ)
  endDate: string; // YYYY-MM-DD
  bankName: string;
  accountNumber: string;
  accountName: string;
  transferContent: string;
  expiresAt: string; // UTC ISO-8601, link hết hạn sau 15 phút (BR16)
}

// Số liệu 3 thẻ trên màn giao dịch, tính từ danh sách đang lọc.
export interface PaymentSummary {
  totalCollected: number; // tổng tiền các giao dịch PAID
  onlinePaidCount: number; // số giao dịch PayOS ở trạng thái PAID
  pendingCount: number; // số giao dịch PENDING
}
