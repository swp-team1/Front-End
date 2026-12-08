import type { PaymentMethod, PaymentStatus, SubscriptionStatus } from '@/shared/constants/enums';

// === Phase 1 BE API DTOs (khớp chính xác record BE tại commit f51b1a3) ===

export interface PaymentResponseDto {
  id: number;
  subscriptionId: number;
  amount: number; // BigDecimal serialized as JSON number (VND)
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  transactionReference: string | null;
  checkoutUrl: string | null;
  paidAt: string | null; // Instant (UTC ISO-8601)
  createdAt: string; // Instant (UTC ISO-8601)
}

export interface SubscriptionResponseDto {
  id: number;
  membershipPackageId: number;
  membershipPackageName: string;
  status: SubscriptionStatus;
  price: number; // BigDecimal serialized as JSON number (VND)
  startDate: string; // LocalDate YYYY-MM-DD (không múi giờ)
  endDate: string; // LocalDate YYYY-MM-DD (không múi giờ)
  remainingSessions: number | null;
}

export interface InvoiceResponseDto {
  id: number;
  paymentId: number;
  subscriptionId: number;
  invoiceNumber: string;
  totalAmount: number; // BigDecimal serialized as JSON number (VND)
  issuedAt: string; // Instant (UTC ISO-8601)
}

// View model chuẩn hóa từ PaymentResponseDto (chỉ chứa trường BE thực sự trả về, không tự suy diễn).
export interface MemberPaymentRecord {
  id: number;
  subscriptionId: number;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  transactionReference: string | null;
  checkoutUrl: string | null;
  paidAt: string | null;
  createdAt: string;
}

export function mapPaymentResponseDto(dto: PaymentResponseDto): MemberPaymentRecord {
  return {
    id: dto.id,
    subscriptionId: dto.subscriptionId,
    amount: dto.amount,
    method: dto.paymentMethod,
    status: dto.status,
    transactionReference: dto.transactionReference,
    checkoutUrl: dto.checkoutUrl,
    paidAt: dto.paidAt,
    createdAt: dto.createdAt,
  };
}

// === Mock View Models (chỉ dùng khi VITE_USE_MOCK=true) ===

// View model của UI và fixture mock. Không trộn với dữ liệu API thật.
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
