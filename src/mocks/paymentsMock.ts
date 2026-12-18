// Mock cho module payments khi VITE_USE_MOCK=true.
// Phản chiếu hợp đồng BE 606dabc (SePay VietQR): trạng thái chỉ có PENDING/RECONCILIATION_REQUIRED/PAID/FAILED/REFUNDED,
// hủy = FAILED + cancelledAt, hết hạn = FAILED + failureReason 'Payment expired', nội dung chuyển khoản = DH<paymentId>.
// Mock không gọi SePay, không tải ảnh QR ngoài và không tiếp nhận webhook.
import { PaymentMethod, PaymentStatus } from '@/shared/constants/enums';
import { ApiClientError, type ApiResponse } from '@/shared/types/api';
import { toDateKeyVN } from '@/shared/utils/format';
import { getPaymentDisplayState } from '@/features/payments/paymentStatus';
import {
  cancelMockSubscription,
  findMockSubscriptionById,
  settleCounterSubscriptionMock,
  syncMockSubscriptionOnPaymentPaid,
} from '@/mocks/membershipsMock';
import {
  type CounterMember,
  type MemberPaymentRecord,
  PAYMENT_EXPIRED_REASON,
  PaymentOutcomeState,
  type OfflinePaymentRequestDto,
  type PaymentCheckoutInfo,
  type PaymentItem,
  type PaymentListQuery,
  type SubscriptionResponseDto,
} from '@/features/payments/types';

export { mockListSubscriptionsForMember, mockSearchMembers } from '@/mocks/membershipsMock';

const MINUTE = 60 * 1000;
const CHECKOUT_TTL_MINUTES = 15; // BR16: phiên QR hết hạn sau 15 phút

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * MINUTE).toISOString();
}

function checkoutDeadline(payment: PaymentItem): number {
  return Date.parse(payment.createdAt) + CHECKOUT_TTL_MINUTES * MINUTE;
}

function currentPayments(): PaymentItem[] {
  const now = Date.now();
  mockPayments = mockPayments.map((payment) =>
    payment.method === PaymentMethod.ONLINE &&
    payment.status === PaymentStatus.PENDING &&
    now >= checkoutDeadline(payment)
      ? { ...payment, status: PaymentStatus.FAILED, failureReason: PAYMENT_EXPIRED_REASON }
      : payment,
  );
  return mockPayments;
}

function addDays(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// Thông tin gói tại thời điểm mua (member_subscriptions *_at_purchase), dùng cho trang checkout
interface MockSubscriptionInfo {
  durationDays: number;
  startDate: string;
  endDate: string;
}

let mockPayments: PaymentItem[] = [];
let mockSubscriptions = new Map<number, MockSubscriptionInfo>();
const counterReplay = new Map<string, MemberPaymentRecord>();

function seed() {
  counterReplay.clear();
  const today = toDateKeyVN();
  mockPayments = [
    {
      id: 9001,
      subscriptionId: 501,
      memberId: 4, // tài khoản demo Học viên trong authMock
      memberName: 'Phạm Văn Học Viên',
      memberEmail: 'member@sportcenter.vn',
      packageName: 'Gói Quý Pro (90 ngày)',
      amount: 1_950_000,
      method: PaymentMethod.ONLINE,
      status: PaymentStatus.PENDING,
      orderCode: 'DH9001',
      transactionReference: 'DH9001',
      receivedByName: null,
      createdAt: minutesAgo(3),
      paidAt: null,
    },
    {
      id: 9002,
      subscriptionId: 502,
      memberId: 101,
      memberName: 'Nguyễn Thảo Linh',
      memberEmail: 'thao.linh@sportcore.vn',
      packageName: 'Gói Năm VIP (365 ngày)',
      amount: 7_580_000,
      method: PaymentMethod.ONLINE,
      status: PaymentStatus.PAID,
      orderCode: 'DH9002',
      transactionReference: 'FT26339901482',
      receivedByName: null,
      createdAt: minutesAgo(70),
      paidAt: minutesAgo(68),
    },
    {
      id: 9003,
      subscriptionId: 503,
      memberId: 102,
      memberName: 'Trần Minh Khang',
      memberEmail: 'minh.khang@sportcore.vn',
      packageName: 'Gói Tháng Cơ bản (30 ngày)',
      amount: 650_000,
      method: PaymentMethod.CASH,
      status: PaymentStatus.PAID,
      orderCode: null,
      transactionReference: null,
      receivedByName: 'Lê Thị Lễ Tân', // BR29: lưu người nhận tiền tại quầy
      createdAt: minutesAgo(95),
      paidAt: minutesAgo(95),
    },
    {
      id: 9004,
      subscriptionId: 504,
      memberId: 104,
      memberName: 'Phạm Quốc Bảo',
      memberEmail: 'quoc.bao@sportcore.vn',
      packageName: 'Gói Quý Pro (90 ngày)',
      amount: 1_950_000,
      method: PaymentMethod.ONLINE,
      status: PaymentStatus.PENDING,
      orderCode: 'DH9004',
      transactionReference: 'DH9004',
      receivedByName: null,
      createdAt: minutesAgo(6),
      paidAt: null,
    },
    {
      id: 9005,
      subscriptionId: 505,
      memberId: 103,
      memberName: 'Lê Ngọc Anh',
      memberEmail: 'ngoc.anh@sportcore.vn',
      packageName: 'Gói Quý Pro (90 ngày)',
      amount: 1_950_000,
      method: PaymentMethod.ONLINE,
      // Hủy phiên = FAILED + cancelledAt (đúng như BE PaymentService.cancelPendingPayment)
      status: PaymentStatus.FAILED,
      cancelledAt: minutesAgo(118),
      failureReason: 'Cancelled',
      orderCode: 'DH9005',
      transactionReference: 'DH9005',
      receivedByName: null,
      createdAt: minutesAgo(120),
      paidAt: null,
    },
    {
      id: 9006,
      subscriptionId: 506,
      memberId: 105,
      memberName: 'Vũ Hà My',
      memberEmail: 'ha.my@sportcore.vn',
      packageName: 'Gói Tháng Cơ bản (30 ngày)',
      amount: 650_000,
      method: PaymentMethod.ONLINE,
      status: PaymentStatus.FAILED,
      failureReason: PAYMENT_EXPIRED_REASON,
      orderCode: 'DH9006',
      transactionReference: 'DH9006',
      receivedByName: null,
      createdAt: minutesAgo(150),
      paidAt: null,
    },
    {
      id: 9007,
      subscriptionId: 480,
      memberId: 4,
      memberName: 'Phạm Văn Học Viên',
      memberEmail: 'member@sportcenter.vn',
      packageName: 'Gói Tháng Cơ bản (30 ngày)',
      amount: 650_000,
      method: PaymentMethod.CASH,
      status: PaymentStatus.PAID,
      orderCode: null,
      transactionReference: null,
      receivedByName: 'Lê Thị Lễ Tân',
      createdAt: minutesAgo(40 * 24 * 60),
      paidAt: minutesAgo(40 * 24 * 60),
    },
  ];

  mockSubscriptions = new Map([
    [501, { durationDays: 90, startDate: today, endDate: addDays(today, 89) }],
    [504, { durationDays: 90, startDate: today, endDate: addDays(today, 89) }],
  ]);
}

export async function mockRecordCounterPayment(
  request: OfflinePaymentRequestDto,
  member: CounterMember,
  amount: number,
): Promise<ApiResponse<MemberPaymentRecord>> {
  await delay();
  const replay = counterReplay.get(request.idempotencyKey);
  if (replay) {
    if (
      replay.memberId !== member.id ||
      replay.subscriptionId !== request.subscriptionId ||
      replay.method !== request.paymentMethod ||
      replay.amount !== amount
    ) {
      throw new ApiClientError(409, 'Mã ghi nhận đã được dùng cho một giao dịch khác.');
    }
    return { code: 200, message: 'Đã ghi nhận', data: replay };
  }
  const all = currentPayments();
  if (
    all.some(
      (payment) =>
        payment.subscriptionId === request.subscriptionId &&
        (payment.status === PaymentStatus.PAID || payment.status === PaymentStatus.PENDING),
    )
  ) {
    throw new ApiClientError(409, 'Gói đã có giao dịch chờ thanh toán hoặc đã thanh toán.');
  }
  const subscription = settleCounterSubscriptionMock(member.id, request.subscriptionId, amount);
  const id = all.reduce((max, item) => Math.max(max, item.id), 9000) + 1;
  const now = new Date().toISOString();
  const payment: MemberPaymentRecord = {
    id,
    subscriptionId: subscription.id,
    memberId: member.id,
    memberName: member.fullName,
    amount,
    method: request.paymentMethod,
    status: PaymentStatus.PAID,
    provider: null,
    transactionReference: null,
    checkoutUrl: null,
    paidAt: now,
    createdAt: now,
    expiresAt: null,
    cancelledAt: null,
    failureReason: null,
  };
  mockPayments.unshift({
    id,
    subscriptionId: subscription.id,
    memberId: member.id,
    memberName: member.fullName,
    memberEmail: member.email,
    packageName: subscription.membershipPackageName,
    amount,
    method: request.paymentMethod,
    status: PaymentStatus.PAID,
    paidAt: now,
    createdAt: now,
    transactionReference: null,
    orderCode: null,
    receivedByName: 'Lễ tân (mock)',
  });
  counterReplay.set(request.idempotencyKey, payment);
  return { code: 201, message: 'Đã ghi nhận', data: payment };
}

seed();

/** Chỉ dùng trong test: đưa dữ liệu mock về trạng thái ban đầu. */
export function resetPaymentsMock() {
  seed();
}

function delay(ms = 120): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Member chỉ xem được thanh toán của mình; không có thì trả 404 (không lộ là có tồn tại)
function findOwnPayment(paymentId: number, memberId: number): PaymentItem {
  const payment = currentPayments().find((p) => p.id === paymentId);
  if (!payment || payment.memberId !== memberId) {
    throw new ApiClientError(404, 'Không tìm thấy thanh toán');
  }
  return payment;
}

function findOwnOnlinePayment(paymentId: number, memberId: number): PaymentItem {
  const payment = findOwnPayment(paymentId, memberId);
  if (payment.method !== PaymentMethod.ONLINE) {
    throw new ApiClientError(409, 'Giao dịch này không thanh toán qua VietQR');
  }
  return payment;
}

// Chỉ thanh toán VietQR còn đang chờ mới được hủy / giả lập kết quả.
function assertPendingOnline(payment: PaymentItem) {
  const isPending = getPaymentDisplayState(payment) === PaymentStatus.PENDING;
  if (payment.method !== PaymentMethod.ONLINE || !isPending) {
    throw new ApiClientError(409, 'Thanh toán này không còn ở trạng thái chờ thanh toán');
  }
}

function updatePayment(paymentId: number, changes: Partial<PaymentItem>): PaymentItem {
  let updated: PaymentItem | undefined;
  mockPayments = mockPayments.map((p) => {
    if (p.id !== paymentId) return p;
    updated = { ...p, ...changes };
    return updated;
  });
  if (!updated) throw new ApiClientError(404, 'Không tìm thấy thanh toán');
  return updated;
}

export async function mockFetchPayments(
  query: PaymentListQuery,
): Promise<ApiResponse<PaymentItem[]>> {
  await delay();
  const items = currentPayments()
    .filter((p) => {
      if (query.date && toDateKeyVN(p.createdAt) !== query.date) return false;
      if (query.method && p.method !== query.method) return false;
      if (query.status && getPaymentDisplayState(p) !== query.status) return false;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { code: 200, message: 'Success', data: items };
}

export async function mockFetchMyPayments(memberId: number): Promise<ApiResponse<PaymentItem[]>> {
  await delay();
  const items = currentPayments()
    .filter((p) => p.memberId === memberId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { code: 200, message: 'Success', data: items };
}

export async function mockFetchPayment(
  paymentId: number,
  memberId: number,
): Promise<ApiResponse<PaymentItem>> {
  await delay(80);
  return { code: 200, message: 'Success', data: findOwnOnlinePayment(paymentId, memberId) };
}

export async function mockFetchCheckout(
  paymentId: number,
  memberId: number,
): Promise<ApiResponse<PaymentCheckoutInfo>> {
  await delay(100);
  const payment = findOwnOnlinePayment(paymentId, memberId);
  const subscription = mockSubscriptions.get(payment.subscriptionId);
  const today = toDateKeyVN();
  const expiresAt = new Date(checkoutDeadline(payment)).toISOString();

  return {
    code: 200,
    message: 'Success',
    data: {
      payment,
      durationDays: subscription?.durationDays ?? 30,
      startDate: subscription?.startDate ?? today,
      endDate: subscription?.endDate ?? addDays(today, 29),
      transfer: {
        bankCode: 'Ngân hàng minh họa',
        accountNumber: '0000000000',
        amount: payment.amount,
        transferContent: payment.orderCode ?? `DH${payment.id}`,
        qrImageUrl: null,
      },
      expiresAt,
    },
  };
}

/**
 * Tương thích route contract `/payments/subscriptions/:subscriptionId/checkout` ở chế độ mock:
 * tìm thanh toán ONLINE của subscription thuộc member; nếu là subscription mock mới tạo từ
 * module Membership thì khởi tạo giao dịch PENDING mô phỏng để chạy trọn luồng demo.
 */
export async function mockFetchCheckoutBySubscription(
  subscriptionId: number,
  memberId: number,
  subscriptionSnapshot?: SubscriptionResponseDto,
): Promise<ApiResponse<PaymentCheckoutInfo>> {
  await delay(100);
  const all = currentPayments();
  const existing = all.find(
    (p) =>
      p.subscriptionId === subscriptionId &&
      p.memberId === memberId &&
      p.method === PaymentMethod.ONLINE,
  );
  if (existing) {
    return mockFetchCheckout(existing.id, memberId);
  }

  const resolvedSnapshot =
    subscriptionSnapshot && subscriptionSnapshot.id === subscriptionId
      ? subscriptionSnapshot
      : findMockSubscriptionById(subscriptionId, memberId);

  if (!resolvedSnapshot) {
    throw new ApiClientError(404, 'Không tìm thấy gói đăng ký chờ thanh toán');
  }

  const nextId = all.reduce((max, item) => Math.max(max, item.id), 9000) + 1;
  const startDate = resolvedSnapshot.startDate;
  const endDate = resolvedSnapshot.endDate;
  const startMs = Date.parse(`${startDate}T00:00:00Z`);
  const endMs = Date.parse(`${endDate}T00:00:00Z`);
  const durationDays =
    Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs
      ? Math.round((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1
      : 30;

  const created: PaymentItem = {
    id: nextId,
    subscriptionId,
    memberId,
    memberName: 'Phạm Văn Học Viên',
    memberEmail: 'member@sportcenter.vn',
    packageName: resolvedSnapshot.membershipPackageName,
    amount: resolvedSnapshot.price,
    method: PaymentMethod.ONLINE,
    status: PaymentStatus.PENDING,
    orderCode: `DH${nextId}`,
    transactionReference: `DH${nextId}`,
    receivedByName: null,
    createdAt: new Date().toISOString(),
    paidAt: null,
  };
  mockPayments = [created, ...mockPayments];
  mockSubscriptions.set(subscriptionId, { durationDays, startDate, endDate });
  return mockFetchCheckout(created.id, memberId);
}

export async function mockCancelPayment(
  paymentId: number,
  memberId: number,
): Promise<ApiResponse<PaymentItem>> {
  await delay(120);
  assertPendingOnline(findOwnOnlinePayment(paymentId, memberId));
  const updated = updatePayment(paymentId, {
    status: PaymentStatus.FAILED,
    cancelledAt: new Date().toISOString(),
    failureReason: 'Cancelled',
  });
  return { code: 200, message: 'Payment cancelled', data: updated };
}

/**
 * Mock của `POST /subscriptions/{id}/cancel`: cùng thứ tự kiểm tra như BE (đã PAID / cần đối soát → 409),
 * rồi đóng mọi giao dịch PENDING của gói thành FAILED + cancelledAt + "Subscription cancelled".
 */
export async function mockCancelPendingSubscription(
  memberId: number,
  subscriptionId: number,
): Promise<ApiResponse<ReturnType<typeof cancelMockSubscription>>> {
  await delay(120);
  const data = cancelMockSubscription(memberId, subscriptionId, () => {
    const own = currentPayments().filter((p) => p.subscriptionId === subscriptionId);
    if (own.some((p) => p.status === PaymentStatus.PAID)) {
      throw new ApiClientError(409, 'Subscription already has a paid payment');
    }
    if (own.some((p) => p.status === PaymentStatus.RECONCILIATION_REQUIRED)) {
      throw new ApiClientError(
        409,
        'A payment for this subscription requires gateway reconciliation',
      );
    }
    const cancelledAt = new Date().toISOString();
    mockPayments = mockPayments.map((p) =>
      p.subscriptionId === subscriptionId && p.status === PaymentStatus.PENDING
        ? {
            ...p,
            status: PaymentStatus.FAILED,
            cancelledAt,
            failureReason: 'Subscription cancelled',
          }
        : p,
    );
  });
  return { code: 200, message: 'Subscription cancelled', data };
}

export async function mockRetryCheckout(
  paymentId: number,
  memberId: number,
): Promise<ApiResponse<PaymentItem>> {
  await delay();
  const previous = findOwnOnlinePayment(paymentId, memberId);
  const previousState = getPaymentDisplayState(previous);
  if (
    previousState !== PaymentOutcomeState.EXPIRED &&
    previousState !== PaymentOutcomeState.CANCELLED
  ) {
    throw new ApiClientError(409, 'Chỉ thử lại phiên mô phỏng đã hủy hoặc hết hạn.');
  }
  const all = currentPayments();
  const related = all.filter((item) => item.subscriptionId === previous.subscriptionId);
  if (related.some((item) => item.status === PaymentStatus.PAID)) {
    throw new ApiClientError(409, 'Gói đã được thanh toán.');
  }
  const pending = related.find((item) => item.status === PaymentStatus.PENDING);
  if (pending) return { code: 200, message: 'Phiên đang chờ', data: pending };

  const id = all.reduce((max, item) => Math.max(max, item.id), 9000) + 1;
  const payment: PaymentItem = {
    ...previous,
    id,
    orderCode: `DH${id}`,
    status: PaymentStatus.PENDING,
    cancelledAt: null,
    failureReason: null,
    createdAt: new Date().toISOString(),
    paidAt: null,
    transactionReference: `DH${id}`,
  };
  mockPayments.unshift(payment);
  return { code: 201, message: 'Đã tạo phiên mô phỏng', data: payment };
}

// Giả lập SePay gọi webhook báo đã nhận tiền (ở BE thật chỉ webhook có Apikey hợp lệ mới đổi sang PAID)
export async function mockSimulatePaid(
  paymentId: number,
  memberId: number,
): Promise<ApiResponse<PaymentItem>> {
  await delay(120);
  assertPendingOnline(findOwnOnlinePayment(paymentId, memberId));
  const updated = updatePayment(paymentId, {
    status: PaymentStatus.PAID,
    paidAt: new Date().toISOString(),
    transactionReference: `FT${Date.now()}`,
  });
  syncMockSubscriptionOnPaymentPaid(updated.subscriptionId);
  return { code: 200, message: 'Payment paid', data: updated };
}

// Giả lập phiên QR quá 15 phút (ở BE thật do job định kỳ xử lý, FE không tự đổi)
export async function mockSimulateExpired(
  paymentId: number,
  memberId: number,
): Promise<ApiResponse<PaymentItem>> {
  await delay(120);
  assertPendingOnline(findOwnOnlinePayment(paymentId, memberId));
  const updated = updatePayment(paymentId, {
    status: PaymentStatus.FAILED,
    failureReason: PAYMENT_EXPIRED_REASON,
  });
  return { code: 200, message: 'Payment expired', data: updated };
}
