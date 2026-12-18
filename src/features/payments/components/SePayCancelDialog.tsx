import { useId, useRef, useState, type FormEvent } from 'react';
import { Modal } from '@/shared/components/Modal';
import { Notice } from '@/shared/components/Notice';
import { formatCurrencyVND } from '@/shared/utils/format';
import { useCancelSePay } from '@/features/payments/hooks/usePaymentWrites';
import { localizePaymentError } from '@/features/payments/paymentErrors';
import { SEPAY_CANCEL_LOCKED, realPaymentWrites } from '@/features/payments/paymentWritePolicy';
import type { MemberPaymentRecord } from '@/features/payments/types';

export function SePayCancelDialog({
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
  const cancel = useCancelSePay();
  const locked = !realPaymentWrites.cancelSepay;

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
      setError(localizePaymentError(failure));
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
        Hủy phiên thanh toán
      </button>
      {isOpen && (
        <Modal
          title="Hủy phiên thanh toán"
          description={`Giao dịch #${payment.id}, ${formatCurrencyVND(payment.amount)}`}
          onClose={() => setIsOpen(false)}
          busy={cancel.isPending}
          className="max-w-md"
        >
          <form className="space-y-4" onSubmit={(event) => void confirm(event)}>
            <Notice tone="warning">
              Nếu bạn <strong>đã chuyển khoản</strong>, đừng hủy: hãy quay lại và chờ hệ thống xác
              nhận. Tiền chuyển sau khi hủy sẽ phải đối soát và hoàn tiền thủ công, gói tập không tự
              kích hoạt.
            </Notice>
            {locked && <Notice tone="warning">{SEPAY_CANCEL_LOCKED}</Notice>}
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
                {cancel.isPending ? 'Đang hủy…' : 'Xác nhận hủy'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
