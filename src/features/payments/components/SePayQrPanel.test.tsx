import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CopyButton } from '@/features/payments/components/CopyButton';
import { copyTextToClipboard } from '@/features/payments/copyToClipboard';
import { SePayQrPanel } from '@/features/payments/components/SePayQrPanel';
import type { SePayTransferInfo } from '@/features/payments/types';

const TRANSFER: SePayTransferInfo = {
  bankCode: 'MBBank',
  accountNumber: '0123456789',
  amount: 1_950_000,
  transferContent: 'DH801',
  qrImageUrl:
    'https://qr.sepay.vn/img?acc=0123456789&bank=MBBank&amount=1950000&des=DH801&template=compact',
};

function stubClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'clipboard');
});

describe('SePayQrPanel', () => {
  it('hiển thị QR, ngân hàng, số tài khoản, số tiền và nội dung chuyển khoản', () => {
    render(<SePayQrPanel transfer={TRANSFER} />);
    expect(screen.getByRole('img', { name: /Mã VietQR thanh toán/ })).toHaveAttribute(
      'src',
      TRANSFER.qrImageUrl,
    );
    expect(screen.getByText('MBBank')).toBeInTheDocument();
    expect(screen.getByText('0123456789')).toBeInTheDocument();
    expect(screen.getByText('DH801')).toBeInTheDocument();
    expect(screen.getByText(/1\.950\.000/)).toBeInTheDocument();
    expect(screen.getByText(/đúng số tiền/)).toBeInTheDocument();
  });

  it('sao chép số tiền dưới dạng chữ số thuần và báo đã chép', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    render(<SePayQrPanel transfer={TRANSFER} />);

    await user.click(screen.getByRole('button', { name: 'Sao chép số tiền' }));
    expect(writeText).toHaveBeenCalledExactlyOnceWith('1950000');
    expect(await screen.findByText('Đã sao chép số tiền')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Sao chép nội dung chuyển khoản' }));
    expect(writeText).toHaveBeenLastCalledWith('DH801');
  });

  it('quá hạn: ẩn hẳn QR, nút sao chép, thông tin chuyển khoản và lời mời quét', () => {
    render(<SePayQrPanel transfer={TRANSFER} expired />);
    expect(screen.getByRole('alert')).toHaveTextContent(/Mã QR đã hết hạn và được ẩn/);
    expect(screen.queryByRole('img', { name: /Mã VietQR/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Sao chép/ })).toBeNull();
    expect(screen.queryByText('0123456789')).toBeNull();
    expect(screen.queryByText(/Mở app ngân hàng/)).toBeNull();
  });

  it('ảnh QR lỗi → báo lỗi, vẫn giữ thông tin chuyển khoản thủ công và cho tải lại', async () => {
    const user = userEvent.setup();
    render(<SePayQrPanel transfer={TRANSFER} />);
    screen.getByRole('img', { name: /Mã VietQR/ }).dispatchEvent(new Event('error'));

    expect(await screen.findByText(/Không tải được mã QR/)).toBeInTheDocument();
    expect(screen.getByText('0123456789')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Tải lại mã QR/ }));
    expect(await screen.findByRole('img', { name: /Mã VietQR/ })).toBeInTheDocument();
  });

  it('chế độ demo không tải ảnh bên ngoài và nói rõ là minh họa', () => {
    render(<SePayQrPanel transfer={{ ...TRANSFER, qrImageUrl: null }} demo />);
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText(/Minh họa vị trí mã VietQR/)).toBeInTheDocument();
    expect(screen.getByText(/Không quét mã hoặc chuyển tiền/)).toBeInTheDocument();
  });
});

describe('CopyButton', () => {
  it('Clipboard API bị từ chối → rơi về execCommand', async () => {
    stubClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    const exec = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, 'execCommand', { configurable: true, value: exec });
    await expect(copyTextToClipboard('DH1')).resolves.toBe(true);
    expect(exec).toHaveBeenCalledWith('copy');
  });

  it('cả hai cách đều thất bại → nút hiện "Chép tay" và vùng aria-live báo lỗi', async () => {
    const user = userEvent.setup();
    stubClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: vi.fn().mockReturnValue(false),
    });
    render(<CopyButton value="DH1" label="nội dung" />);
    await user.click(screen.getByRole('button', { name: 'Sao chép nội dung' }));
    expect(
      await screen.findByText('Không sao chép được nội dung, hãy chép thủ công'),
    ).toBeInTheDocument();
    expect(screen.getByText('Chép tay')).toBeInTheDocument();
  });
});
