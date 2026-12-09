import { useState } from 'react';
import { Download } from 'lucide-react';
import { paymentsApi } from '@/features/payments/api/paymentsApi';
import { ApiClientError } from '@/shared/types/api';

function triggerBrowserPdfDownload(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function DownloadInvoicePdfButton({
  paymentId,
  invoiceNumber,
}: {
  paymentId: number;
  invoiceNumber?: string | null;
}) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleDownload() {
    if (isDownloading) return;
    setIsDownloading(true);
    setErrorMessage(null);
    try {
      const fallbackName = invoiceNumber
        ? `${invoiceNumber}.pdf`
        : `invoice-payment-${paymentId}.pdf`;
      const { blob, filename } = await paymentsApi.downloadInvoicePdfByPayment(
        paymentId,
        fallbackName,
      );
      triggerBrowserPdfDownload(blob, filename);
    } catch (error) {
      if (error instanceof ApiClientError && error.code === 404) {
        setErrorMessage('Chưa tìm thấy tệp hóa đơn PDF cho giao dịch này.');
      } else if (error instanceof Error) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Không thể tải hóa đơn PDF. Vui lòng thử lại.');
      }
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => void handleDownload()}
        disabled={isDownloading}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        {isDownloading ? 'Đang tải hóa đơn PDF…' : 'Tải hóa đơn PDF'}
      </button>
      {errorMessage && (
        <p role="alert" className="text-xs text-rose-700">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
