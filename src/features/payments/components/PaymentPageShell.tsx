import type { ReactNode } from 'react';
import { Activity } from 'lucide-react';

// Khung riêng cho trang checkout / kết quả PayOS (không có sidebar, giống Figma)
export function PaymentPageShell({
  action,
  children,
}: {
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <Activity className="h-4 w-4" />
            </div>
            <span className="text-lg font-semibold text-slate-900">SportCore</span>
          </div>
          {action}
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-6">{children}</main>
    </div>
  );
}
