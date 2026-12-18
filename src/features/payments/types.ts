import type {
  AccountStatus,
  PaymentMethod,
  PaymentStatus,
  SubscriptionStatus,
  UserRole,
} from '@/shared/constants/enums';

/**
 * BE `PaymentProvider` (commit 606dabc) chỉ còn `SEPAY`. Giao dịch PayOS/VNPAY cũ được migration
 * V5/V6 đặt `provider = NULL`, nên FE nhận diện chúng là "lịch sử" bằng `checkoutUrl`/`transactionReference`
 * (xem `detectOnlineGateway`) chứ không còn giá trị enum riêng.
 */
export type PaymentProvider = 'SEPAY';

// === BE API DTOs (dev 606dabc — SePay VietQR) ===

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
  // Phản chiếu đúng hợp đồng BE: hủy = FAILED + cancelledAt; hết hạn = FAILED + failureReason 'Payment expired'.
  cancelledAt?: string | null;
  failureReason?: string | null;
}

/**
 * BE `PaymentStatus` không có CANCELLED/EXPIRED: cả hai đều là `FAILED`.
 * FE chỉ suy ra nhãn hiển thị từ `cancelledAt` / `failureReason` mà BE thật sự trả về
 * (xem `getPaymentDisplayState`). Không dùng để gửi lên BE hoặc lọc phía server.
 */
export const PaymentOutcomeState = {
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
} as const;
export type PaymentOutcomeState = (typeof PaymentOutcomeState)[keyof typeof PaymentOutcomeState];

/** Chuỗi `failureReason` BE gán khi job đóng giao dịch quá hạn (PaymentService.expirePendingPayments). */
export const PAYMENT_EXPIRED_REASON = 'Payment expired';

// Bộ lọc màn giao dịch. Bỏ trống = không lọc.
export interface PaymentListQuery {
  date?: string; // YYYY-MM-DD theo giờ Việt Nam
  method?: PaymentMethod;
  status?: PaymentStatus | PaymentOutcomeState; // Đã hủy / Hết hạn chỉ lọc được ở mock
}

/**
 * Thông tin chuyển khoản hiển thị cho Member. BE không có DTO riêng: FE tách từ query của
 * `checkoutUrl` (`https://qr.sepay.vn/img?acc=&bank=&amount=&des=&template=`).
 * BE chưa trả tên chủ tài khoản (`app.sepay.account-name` có cấu hình nhưng không đưa vào response).
 */
export interface SePayTransferInfo {
  bankCode: string;
  accountNumber: string;
  amount: number; // VND
  transferContent: string; // `des`, dạng DH<paymentId>
  /** URL ảnh QR đã kiểm tra an toàn; `null` khi chạy mock (không tải ảnh ngoài). */
  qrImageUrl: string | null;
}

// View model minh họa checkout (chỉ mock). Dùng cùng hình dạng thông tin chuyển khoản với bản thật.
export interface PaymentCheckoutInfo {
  payment: PaymentItem;
  durationDays: number;
  startDate: string; // YYYY-MM-DD (cột DATE, không có múi giờ)
  endDate: string; // YYYY-MM-DD
  transfer: SePayTransferInfo;
  expiresAt: string; // UTC ISO-8601, phiên QR hết hạn sau 15 phút (BR16)
}

// Số liệu 3 thẻ trên màn giao dịch, tính từ danh sách đang lọc.
export interface PaymentSummary {
  totalCollected: number; // tổng tiền các giao dịch PAID
  onlinePaidCount: number; // số giao dịch online (SePay VietQR) ở trạng thái PAID
  pendingCount: number; // số giao dịch PENDING
}
