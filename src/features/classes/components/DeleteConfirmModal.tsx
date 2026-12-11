import { Loader2 } from 'lucide-react';
import { Modal } from '@/shared/components/Modal';

interface DeleteConfirmModalProps {
  open: boolean;
  title: string;
  itemName: string;
  description: string;
  confirmLabel?: string;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteConfirmModal({
  open,
  title,
  itemName,
  description,
  confirmLabel = 'Xác nhận xóa',
  isSubmitting = false,
  errorMessage = null,
  onClose,
  onConfirm,
}: DeleteConfirmModalProps) {
  if (!open) return null;

  return (
    <Modal title={title} onClose={onClose} busy={isSubmitting} className="max-w-md">
      <div className="space-y-3">
        <p className="text-sm text-muted">
          Bạn có chắc chắn muốn xóa{' '}
          <span className="font-semibold text-content">&ldquo;{itemName}&rdquo;</span>?
        </p>
        <p className="rounded-md border border-warn/40 bg-warn-soft px-3.5 py-2.5 text-xs leading-relaxed text-warn">
          {description}
        </p>
        {errorMessage && (
          <p
            role="alert"
            className="rounded-md border border-danger/40 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger"
          >
            {errorMessage}
          </p>
        )}
      </div>

      <div className="flex items-center justify-end gap-2.5 border-t border-line pt-4 mt-5">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="btn btn-secondary"
        >
          Hủy
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isSubmitting}
          className="btn btn-danger-solid"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
