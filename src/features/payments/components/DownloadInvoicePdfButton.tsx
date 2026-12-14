import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { paymentsApi } from '@/features/payments/api/paymentsApi';
import { ApiClientError } from '@/shared/types/api';

import { downloadPaymentFile } from '@/features/payments/downloadPaymentFile';

export function DownloadInvoicePdfButton({
  paymentId,
  invoiceNumber,
}: {
  paymentId: number;
  invoiceNumber?: string | null;
}) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const activeDownload = useRef<AbortController | null>(null);

  useEffect(() => {
    setIsDownloading(false);
    setErrorMessage(null);
    return () => {
      activeDownload.current?.abort();
      activeDownload.current = null;
    };
  }, [paymentId]);

  async function handleDownload() {
    if (activeDownload.current) return;
    const request = new AbortController();
    activeDownload.current = request;
    setIsDownloading(true);
    setErrorMessage(null);
    try {
      const fallbackName = invoiceNumber
        ? `${invoiceNumber}.pdf`
        : `invoice-payment-${paymentId}.pdf`;
      const { blob, filename } = await paymentsApi.downloadInvoicePdfByPayment(
        paymentId,
        fallbackName,
        request.signal,
      );
      if (!request.signal.aborted) downloadPaymentFile(blob, filename);
    } catch (error) {
      if (request.signal.aborted) return;
      if (error instanceof ApiClientError && error.code === 404) {
        setErrorMessage('Chưa tìm thấy tệp hóa đơn PDF cho giao dịch này.');
      } else if (error instanceof Error) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Không thể tải hóa đơn PDF. Vui lòng thử lại.');
      }
    } finally {
      if (activeDownload.current === request) activeDownload.current = null;
      if (!request.signal.aborted) setIsDownloading(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => void handleDownload()}
        disabled={isDownloading}
        className="flex w-full items-center justify-center gap-2 rounded-md border border-line bg-surface py-2.5 text-sm font-medium text-content hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        {isDownloading ? 'Đang tải hóa đơn PDF…' : 'Tải hóa đơn PDF'}
      </button>
      {errorMessage && (
        <p role="alert" className="text-xs text-danger">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
