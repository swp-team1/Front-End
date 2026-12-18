import type {
  AccountStatus,
  PaymentMethod,
  PaymentStatus,
  SubscriptionStatus,
  UserRole,
} from '@/shared/constants/enums';

export type PaymentProvider = 'PAYOS' | 'SEPAY' | 'VNPAY';

// === BE API DTOs (dev 9dbbe9a / 2885b04) ===

export interface PaymentResponseDto {
  id: number;
  subscriptionId: number;
  memberId: number | null;
  memberName: string | null;
  amount: number; // BigDecimal serialized as JSON number (VND)
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  provider?: PaymentProvider | null;
  transactionReference: string | null;
  checkoutUrl: string | null;
  paidAt: string | null; // Instant (UTC ISO-8601)
  createdAt: string; // Instant (UTC ISO-8601)
  expiresAt: string | null; // Instant (UTC ISO-8601)
  cancelledAt: string | null; // Instant (UTC ISO-8601)
  failureReason: string | null;
  canRetryOnline?: boolean;
  canPayOffline?: boolean;
}

export interface CancelPaymentRequestDto {
  reason?: string;
}

export type OfflinePaymentMethod = typeof PaymentMethod.CASH | typeof PaymentMethod.BANK_TRANSFER;

export interface OfflinePaymentRequestDto {
  subscriptionId: number;
  paymentMethod: OfflinePaymentMethod;
  idempotencyKey: string;
}

export interface CounterMember {
  id: number;
  fullName: string;
  email: string;
  accountStatus: AccountStatus;
}

export interface CounterUserDto extends CounterMember {
  role: UserRole;
}

export interface CounterPaymentInput {
  viewerId: number;
  member: CounterMember;
  subscription: SubscriptionResponseDto;
  paymentMethod: OfflinePaymentMethod;
  confirmedAmount: number;
}

export interface DownloadedInvoicePdf {
  blob: Blob;
  filename: string;
}

export interface StaffPaymentFilters {
  memberId?: number;
  status?: PaymentStatus;
  method?: PaymentMethod;
  date?: string;
  fromDate?: string;
  toDate?: string;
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

export interface CreateOnlineCheckoutRequestDto {
  subscriptionId: number;
  idempotencyKey: string;
}

/**
 * Contract tùy chọn truyền qua React Router `location.state` khi Membership điều hướng sang
 * `/payments/subscriptions/:subscriptionId/checkout`. Không bắt buộc vì Payment tự tải lại
 * từ `GET /api/v1/subscriptions/me` khi người dùng F5 hoặc mở link trực tiếp.
 */
export interface PaymentCheckoutNavigationState {
  from?: 'memberships' | 'payments';
  subscription?: SubscriptionResponseDto;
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
  memberId: number | null;
  memberName: string | null;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  provider?: PaymentProvider | null;
  transactionReference: string | null;
  checkoutUrl: string | null;
  paidAt: string | null;
  createdAt: string;
  expiresAt: string | null;
  cancelledAt: string | null;
  failureReason: string | null;
  canRetryOnline?: boolean;
  canPayOffline?: boolean;
}

export function mapPaymentResponseDto(dto: PaymentResponseDto): MemberPaymentRecord {
  const mapped: MemberPaymentRecord = {
    id: dto.id,
    subscriptionId: dto.subscriptionId,
    memberId: dto.memberId ?? null,
    memberName: dto.memberName ?? null,
    amount: dto.amount,
    method: dto.paymentMethod,
    status: dto.status,
    provider: dto.provider ?? null,
    transactionReference: dto.transactionReference ?? null,
    checkoutUrl: dto.checkoutUrl ?? null,
    paidAt: dto.paidAt ?? null,
    createdAt: dto.createdAt,
    expiresAt: dto.expiresAt ?? null,
    cancelledAt: dto.cancelledAt ?? null,
    failureReason: dto.failureReason ?? null,
  };
  if (typeof dto.canRetryOnline === 'boolean') mapped.canRetryOnline = dto.canRetryOnline;
  if (typeof dto.canPayOffline === 'boolean') mapped.canPayOffline = dto.canPayOffline;
  return mapped;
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
