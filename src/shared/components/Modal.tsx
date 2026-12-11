import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/shared/utils/cn';

interface ModalProps {
  title: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  /** Đang gửi dữ liệu: khóa nút đóng và phím Esc để không mất kết quả giữa chừng. */
  busy?: boolean;
  closeLabel?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Hộp thoại chung, dùng thẻ <dialog> của trình duyệt: showModal() tự giữ focus bên trong,
 * close() tự trả focus về nút đã mở. Muốn đóng thì component cha ngừng render <Modal>.
 */
export function Modal({
  title,
  description,
  onClose,
  busy = false,
  closeLabel = 'Đóng hộp thoại',
  className,
  children,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    // jsdom (môi trường test) chưa có showModal nên đặt thuộc tính open thay thế.
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    return () => dialog.close?.();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-modal="true"
      className={cn('modal max-h-[92dvh] w-[calc(100vw-32px)] max-w-lg p-5 sm:p-6', className)}
      onCancel={(event) => {
        // Hộp thoại con (ví dụ xác nhận hủy) đóng thì không được kéo theo hộp thoại này.
        if (event.target !== event.currentTarget) return;
        event.preventDefault(); // Esc: để component cha quyết định
        if (!busy) onClose();
      }}
    >
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={titleId} className="text-xl leading-tight font-bold">
            {title}
          </h2>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label={closeLabel}
          className="icon-btn -mt-2 -mr-2"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
