import { describe, expect, it } from 'vitest';
import { SubscriptionStatus } from '@/shared/constants/enums';
import { ApiClientError } from '@/shared/types/api';
import {
  canCancelPendingSubscription,
  isSubscriptionCancelStateConflict,
  localizeSubscriptionCancelError,
  SUBSCRIPTION_CANCEL_GENERIC_ERROR,
  SUBSCRIPTION_CANCEL_NETWORK_ERROR,
} from '@/features/memberships/subscriptionCancel';

describe('subscriptionCancel — hợp đồng POST /subscriptions/{id}/cancel (BE b32d263)', () => {
  it('chỉ gói PENDING_PAYMENT mới có nút hủy', () => {
    for (const status of Object.values(SubscriptionStatus)) {
      expect(canCancelPendingSubscription({ status })).toBe(
        status === SubscriptionStatus.PENDING_PAYMENT,
      );
    }
  });

  it('việt hóa đủ 3 lỗi 409 và 404 của BE, không để lộ chuỗi tiếng Anh', () => {
    const cases: [number, string, RegExp][] = [
      [
        409,
        'Only pending-payment subscriptions can be cancelled',
        /không còn ở trạng thái chờ thanh toán/,
      ],
      [409, 'Subscription already has a paid payment', /đã có khoản thanh toán thành công/],
      [
        409,
        'A payment for this subscription requires gateway reconciliation',
        /đối soát.*Đừng thanh toán lại/,
      ],
      [404, 'Subscription not found with identifier: 99', /Không tìm thấy gói đăng ký/],
    ];
    for (const [code, message, expected] of cases) {
      const text = localizeSubscriptionCancelError(new ApiClientError(code, message));
      expect(text).toMatch(expected);
      expect(text).not.toMatch(/subscription|payment|gateway|pending/i);
    }
  });

  it('403 / 409 lạ / mất mạng / lỗi không rõ đều có thông báo tiếng Việt', () => {
    expect(localizeSubscriptionCancelError(new ApiClientError(403, 'Access Denied'))).toMatch(
      /không có quyền hủy/,
    );
    expect(localizeSubscriptionCancelError(new ApiClientError(409, 'Something odd'))).toMatch(
      /Trạng thái gói đã thay đổi/,
    );
    expect(localizeSubscriptionCancelError(new ApiClientError(0, 'Network Error'))).toBe(
      SUBSCRIPTION_CANCEL_NETWORK_ERROR,
    );
    expect(localizeSubscriptionCancelError(new ApiClientError(500, 'Boom'))).toBe(
      SUBSCRIPTION_CANCEL_GENERIC_ERROR,
    );
    expect(localizeSubscriptionCancelError('x')).toBe(SUBSCRIPTION_CANCEL_GENERIC_ERROR);
  });

  it('chỉ 404/409 là xung đột trạng thái (không thể thử lại cùng thao tác)', () => {
    expect(isSubscriptionCancelStateConflict(new ApiClientError(409, 'x'))).toBe(true);
    expect(isSubscriptionCancelStateConflict(new ApiClientError(404, 'x'))).toBe(true);
    expect(isSubscriptionCancelStateConflict(new ApiClientError(403, 'x'))).toBe(false);
    expect(isSubscriptionCancelStateConflict(new ApiClientError(0, 'Network Error'))).toBe(false);
  });
});
