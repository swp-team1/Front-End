import type { ReactNode } from 'react';
import { Logo } from '@/shared/components/Logo';
import { useThemeScope } from '@/shared/theme/themeStore';

/** Khung riêng cho trang thanh toán mở trực tiếp và trang kết quả thanh toán: không có sidebar. */
export function PaymentPageShell({
  action,
  children,
}: {
  action?: ReactNode;
  children: ReactNode;
}) {
  useThemeScope('app');
  return (
    <div className="min-h-screen bg-canvas text-content">
      <header className="bg-shell">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-4">
          <Logo />
          {action}
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}
