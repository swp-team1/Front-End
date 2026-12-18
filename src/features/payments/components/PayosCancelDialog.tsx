import { useId, useRef, useState, type FormEvent } from 'react';
import { Modal } from '@/shared/components/Modal';
import { Notice } from '@/shared/components/Notice';
import { ApiClientError } from '@/shared/types/api';
import { formatCurrencyVND } from '@/shared/utils/format';
import { useCancelPayos } from '@/features/payments/hooks/usePaymentWrites';
import { PAYOS_CANCEL_LOCKED, realPaymentWrites } from '@/features/payments/paymentWritePolicy';
import type { MemberPaymentRecord } from '@/features/payments/types';

export function PayosCancelDialog({
  payment,
  disabled,
  onCancelled,
}: {
  payment: MemberPaymentRecord;
  disabled: boolean;
  onCancelled?: (updated: MemberPaymentRecord) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const submitting = useRef(false);
  const reasonId = useId();
  const [error, setError] = useState('');
  const cancel = useCancelPayos();
  const locked = !realPaymentWrites.cancelPayos;

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked || disabled || submitting.current) return;
    submitting.current = true;
    setError('');
    const reason =
      String(new FormData(event.currentTarget).get('reason') ?? '').trim() || undefined;
    try {
      const updated = await cancel.mutateAsync({ id: payment.id, reason });
      setIsOpen(false);
      onCancelled?.(updated);
    } catch (failure) {
      const uncertain =
        !(failure instanceof ApiClientError) || failure.code === 409 || failure.code >= 500;
      setError(
        uncertain
          ? 'Chưa xác minh được việc hủy. Kiểm tra trạng thái giao dịch trước khi thao tác tiếp.'
          : failure.message,
      );
    } finally {
      submitting.current = false;
    }
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-danger btn-sm"
        disabled={disabled}
        onClick={() => {
          setError('');
          setIsOpen(true);
        }}
      >
        {locked
          ? 'Xem điều kiện hủy'
          : payment.provider === 'SEPAY'
            ? 'Hủy mã QR thanh toán'
            : 'Hủy phiên PayOS'}
      </button>
      {isOpen && (
        <Modal
          title={payment.provider === 'SEPAY' ? 'Hủy mã QR thanh toán' : 'Hủy phiên PayOS'}
          description={`Giao dịch #${payment.id}, ${formatCurrencyVND(payment.amount)}`}
          onClose={() => setIsOpen(false)}
          busy={cancel.isPending}
          className="max-w-md"
        >
          <form className="space-y-4" onSubmit={(event) => void confirm(event)}>
            <p className="text-sm">
              Nếu bạn đã chuyển khoản, hãy quay lại kiểm tra trạng thái để đối soát.
            </p>
            {locked && <Notice tone="warning">{PAYOS_CANCEL_LOCKED}</Notice>}
            <div>
              <label htmlFor={reasonId} className="mb-1.5 block text-sm font-semibold">
                Lý do hủy (không bắt buộc)
              </label>
              <textarea
                id={reasonId}
                name="reason"
                maxLength={500}
                rows={2}
                disabled={locked || cancel.isPending}
                className="field w-full"
              />
            </div>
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
                type="submit"
                disabled={locked || disabled || cancel.isPending}
                className="btn btn-danger-solid"
              >
                {cancel.isPending ? 'Đang xác minh…' : 'Xác nhận hủy'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
