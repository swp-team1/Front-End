import { useRef, useState } from 'react';
import { Modal } from '@/shared/components/Modal';
import { Notice } from '@/shared/components/Notice';
import { formatCurrencyVND } from '@/shared/utils/format';
import { useCancelPendingSubscription } from '@/features/memberships/hooks/useMemberships';
import {
  isSubscriptionCancelStateConflict,
  localizeSubscriptionCancelError,
} from '@/features/memberships/subscriptionCancel';
import type { MemberSubscription } from '@/features/memberships/types';

interface CancelPendingSubscriptionDialogProps {
  subscription: MemberSubscription;
  /** Học viên sở hữu gói (BE xác định theo token; mock cần để tìm gói). */
  memberId: number;
  /** Khóa nút khi màn cha đang bận (ví dụ đang tạo/gia hạn gói). */
  disabled?: boolean;
  /** Tên người được hủy hộ (nhân viên tại quầy); bỏ trống khi học viên tự hủy. */
  memberName?: string;
  /** Đã hủy thành công. */
  onCancelled?: (cancelled: MemberSubscription) => void;
  /**
   * Trạng thái đã đổi (404/409) nên hộp thoại tự đóng: màn cha hiện thông báo vì nút hủy có thể biến mất
   * khi dữ liệu được làm mới.
   */
  onStateChanged?: (message: string) => void;
  className?: string;
}

/**
 * Hủy gói đang chờ thanh toán. BE đóng luôn mọi mã QR/giao dịch PENDING của gói; tiền chuyển sau đó
 * sẽ vào đối soát chứ không kích hoạt gói. Vì vậy hộp thoại cảnh báo rõ trước khi xác nhận.
 */
export function CancelPendingSubscriptionDialog({
  subscription,
  memberId,
  disabled = false,
  memberName,
  onCancelled,
  onStateChanged,
  className,
}: CancelPendingSubscriptionDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const cancel = useCancelPendingSubscription();

  async function confirm() {
    if (submitting.current || disabled) return;
    submitting.current = true;
    setError('');
    try {
      const cancelled = await cancel.mutateAsync({ memberId, subscriptionId: subscription.id });
      setIsOpen(false);
      onCancelled?.(cancelled);
    } catch (failure) {
      const message = localizeSubscriptionCancelError(failure);
      if (isSubscriptionCancelStateConflict(failure)) {
        // Trạng thái đã đổi: dữ liệu đã được làm mới (onSettled), không còn gì để "thử lại".
        setIsOpen(false);
        onStateChanged?.(message);
      } else {
        setError(message);
      }
    } finally {
      submitting.current = false;
    }
  }

  return (
    <>
      <button
        type="button"
        className={className ?? 'btn btn-danger'}
        disabled={disabled}
        onClick={() => {
          setError('');
          setIsOpen(true);
        }}
      >
        Hủy gói chờ thanh toán
      </button>
      {isOpen && (
        <Modal
          title="Hủy gói đăng ký chờ thanh toán?"
          description={`${subscription.membershipPackageName} (#${subscription.id}), ${formatCurrencyVND(subscription.price)}${memberName ? `, học viên ${memberName}` : ''}`}
          onClose={() => setIsOpen(false)}
          busy={cancel.isPending}
          className="max-w-md"
        >
          <div className="space-y-4">
            <Notice tone="warning">
              Gói và mã QR VietQR đang mở (nếu có) sẽ bị đóng, sau đó có thể chọn gói khác.{' '}
              <strong>
                {memberName ? 'Nếu học viên đã chuyển khoản' : 'Nếu bạn đã chuyển khoản'}, đừng hủy
              </strong>
              : hãy quay lại và chờ hệ thống xác nhận. Tiền chuyển sau khi hủy sẽ phải đối soát và
              hoàn tiền thủ công, gói không tự kích hoạt.
            </Notice>
            {error && (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={cancel.isPending}
                className="btn btn-secondary"
                onClick={() => setIsOpen(false)}
              >
                Quay lại
              </button>
              <button
                type="button"
                disabled={disabled || cancel.isPending}
                className="btn btn-danger-solid"
                onClick={() => void confirm()}
              >
                {cancel.isPending ? 'Đang hủy…' : error ? 'Thử hủy lại' : 'Xác nhận hủy gói'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
