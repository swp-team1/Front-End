import { describe, expect, it } from 'vitest';
import { ApiClientError } from '@/shared/types/api';
import {
  GENERIC_PAYMENT_ERROR,
  isNetworkFailure,
  localizeFailureReason,
  localizePaymentError,
  NETWORK_ERROR_MESSAGE,
} from '@/features/payments/paymentErrors';

describe('localizeFailureReason', () => {
  it('dịch lý do BE đã biết, nối nhiều đoạn, giữ nguyên đoạn lạ', () => {
    expect(localizeFailureReason('Cancelled')).toBe('Đã hủy phiên thanh toán');
    expect(localizeFailureReason('Payment expired')).toBe('Phiên thanh toán đã hết hạn');
    expect(
      localizeFailureReason('Cancelled | Late SePay confirmation received; refund required'),
    ).toBe('Đã hủy phiên thanh toán; Tiền chuyển khoản đến sau khi phiên đã đóng — cần hoàn tiền');
    expect(localizeFailureReason('Subscription cancelled')).toBe(
      'Gói đăng ký đã bị hủy nên phiên thanh toán được đóng',
    );
    expect(
      localizeFailureReason('Subscription has another payment requiring reconciliation'),
    ).toBe('Gói đăng ký đang có giao dịch khác chờ đối soát');
    expect(
      localizeFailureReason(
        'Subscription has another payment requiring reconciliation | Late SePay confirmation received; refund required',
      ),
    ).toBe(
      'Gói đăng ký đang có giao dịch khác chờ đối soát; Tiền chuyển khoản đến sau khi phiên đã đóng — cần hoàn tiền',
    );
    expect(localizeFailureReason('Cancelled on PayOS')).toBe('Đã hủy trên PayOS (cũ)');
    expect(localizeFailureReason('Mã lỗi lạ 42')).toBe('Mã lỗi lạ 42');
  });
});

describe('localizePaymentError', () => {
  it.each([
    [503, 'SePay is not fully configured', /chưa được cấu hình/],
    [
      409,
      'A pending payment already exists for this subscription',
      /đã có một phiên thanh toán đang chờ/,
    ],
    [409, 'Subscription 5 requires gateway reconciliation', /chờ đối soát/],
    [409, 'Subscription 5 already has a paid payment', /đã được thanh toán/],
    [409, 'Subscription 5 is not awaiting payment', /không còn ở trạng thái chờ thanh toán/],
    [
      409,
      'Idempotency key was already used for another request',
      /đã được dùng cho một giao dịch khác/,
    ],
    [409, 'Only pending payments can be cancelled', /Chỉ có thể hủy giao dịch đang chờ/],
    [404, 'Payment not found with identifier: 5', /Không tìm thấy giao dịch/],
    [404, 'Subscription not found with identifier: 5', /Không tìm thấy gói đăng ký/],
  ])('%i "%s" → tiếng Việt', (code, message, expected) => {
    expect(localizePaymentError(new ApiClientError(code, message))).toMatch(expected);
  });

  it('mất mạng / timeout → thông báo mất kết nối', () => {
    expect(localizePaymentError(new ApiClientError(0, 'Network Error'))).toBe(
      NETWORK_ERROR_MESSAGE,
    );
    expect(localizePaymentError(new ApiClientError(0, 'timeout of 10000ms exceeded'))).toBe(
      NETWORK_ERROR_MESSAGE,
    );
    expect(localizePaymentError(new TypeError('Failed to fetch'))).toBe(NETWORK_ERROR_MESSAGE);
    expect(isNetworkFailure(new ApiClientError(500, 'boom'))).toBe(false);
  });

  it('giữ nguyên thông báo đã là tiếng Việt, còn lại dùng mặc định theo mã HTTP', () => {
    expect(localizePaymentError(new ApiClientError(400, 'Số tiền không hợp lệ'))).toBe(
      'Số tiền không hợp lệ',
    );
    expect(localizePaymentError(new ApiClientError(502, 'Bad gateway'))).toMatch(/cùng mã yêu cầu/);
    expect(localizePaymentError(new ApiClientError(429, 'Too many'))).toMatch(/quá nhanh/);
    expect(localizePaymentError(new ApiClientError(418, 'teapot'))).toBe(GENERIC_PAYMENT_ERROR);
    expect(localizePaymentError('lỗi lạ')).toBe(GENERIC_PAYMENT_ERROR);
  });
});
