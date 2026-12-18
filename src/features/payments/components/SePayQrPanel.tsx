import { useState } from 'react';
import { QrCode, RefreshCw } from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import { formatCurrencyVND } from '@/shared/utils/format';
import { CopyButton } from '@/features/payments/components/CopyButton';
import type { SePayTransferInfo } from '@/features/payments/types';

interface SePayQrPanelProps {
  transfer: SePayTransferInfo;
  /** Chế độ mock: không tải ảnh QR từ bên ngoài, chỉ hiện vị trí minh họa. */
  demo?: boolean;
  /** Phiên đã quá hạn dự kiến: làm mờ QR và khóa nút sao chép để tránh chuyển tiền muộn. */
  expired?: boolean;
}

/**
 * Mã VietQR + thông tin chuyển khoản theo đúng `checkoutUrl` của BE.
 * Nền QR luôn trắng (kể cả dark mode) để app ngân hàng quét được.
 */
export function SePayQrPanel({ transfer, demo = false, expired = false }: SePayQrPanelProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [imageAttempt, setImageAttempt] = useState(0);
  const showImage = !demo && transfer.qrImageUrl !== null && !imageFailed;

  // Quá hạn: ẩn hẳn QR, thông tin chuyển khoản và lời mời quét để không ai vẫn giơ máy quét mã cũ.
  if (expired) {
    return (
      <div
        role="alert"
        className="space-y-1 rounded-lg border border-warn/40 bg-warn-soft px-4 py-3 text-sm text-warn"
      >
        <p className="font-semibold">Mã QR đã hết hạn và được ẩn</p>
        <p className="text-xs leading-relaxed">
          Đừng quét hay chuyển khoản vào mã này nữa. Hệ thống đang đồng bộ trạng thái cuối cùng.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center gap-3">
        <div
          className={cn(
            'flex h-[260px] w-[260px] max-w-full items-center justify-center rounded-lg border border-line bg-white p-2 text-black/60 transition-opacity sm:h-[280px] sm:w-[280px]',
            expired && 'opacity-30',
          )}
        >
          {showImage ? (
            <img
              key={imageAttempt}
              src={transfer.qrImageUrl ?? undefined}
              alt={`Mã VietQR thanh toán ${formatCurrencyVND(transfer.amount)}, nội dung ${transfer.transferContent}`}
              width={264}
              height={264}
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="flex flex-col items-center gap-2 px-4 text-center text-sm">
              <QrCode className="h-16 w-16" aria-hidden="true" />
              {demo ? (
                <span>Minh họa vị trí mã VietQR (chế độ mock)</span>
              ) : (
                <>
                  <span role="alert">
                    Không tải được mã QR. Hãy chuyển khoản thủ công theo thông tin bên dưới.
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setImageFailed(false);
                      setImageAttempt((n) => n + 1);
                    }}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Tải lại mã QR
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        <p className="text-center text-sm text-muted">
          {demo
            ? 'Đây là demo giao diện. Không quét mã hoặc chuyển tiền theo thông tin minh họa.'
            : 'Mở app ngân hàng bất kỳ, chọn quét mã QR. Số tiền và nội dung đã được điền sẵn.'}
        </p>
      </div>

      <dl className="divide-y divide-line rounded-lg border border-line bg-raised text-sm">
        <TransferRow
          label="Ngân hàng"
          value={transfer.bankCode}
          copyLabel="tên ngân hàng"
          disabled={expired}
        />
        <TransferRow
          label="Số tài khoản"
          value={transfer.accountNumber}
          copyLabel="số tài khoản"
          disabled={expired}
          emphasize
        />
        <TransferRow
          label="Số tiền"
          value={formatCurrencyVND(transfer.amount)}
          copyValue={String(transfer.amount)}
          copyLabel="số tiền"
          disabled={expired}
          emphasize
        />
        <TransferRow
          label="Nội dung chuyển khoản"
          value={transfer.transferContent}
          copyLabel="nội dung chuyển khoản"
          disabled={expired}
          emphasize
        />
      </dl>

      <p className="rounded-md bg-warn-soft px-3 py-2 text-sm text-warn">
        Nhập <strong>đúng số tiền</strong> và <strong>đúng nội dung</strong> để hệ thống tự xác
        nhận. Chuyển sai nội dung hoặc sai số tiền sẽ không được ghi nhận tự động.
      </p>
    </div>
  );
}

function TransferRow({
  label,
  value,
  copyValue,
  copyLabel,
  disabled,
  emphasize,
}: {
  label: string;
  value: string;
  copyValue?: string;
  copyLabel: string;
  disabled?: boolean;
  emphasize?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2.5">
      <div className="min-w-0">
        <dt className="text-xs text-muted">{label}</dt>
        <dd
          className={cn(
            'break-all tabular-nums',
            emphasize ? 'text-lg font-bold text-content' : 'font-semibold text-content',
          )}
        >
          {value}
        </dd>
      </div>
      <CopyButton value={copyValue ?? value} label={copyLabel} disabled={disabled} />
    </div>
  );
}
