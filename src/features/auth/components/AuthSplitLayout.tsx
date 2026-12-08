import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck2, CreditCard, Dumbbell, ShieldCheck } from 'lucide-react';
import { ROUTES } from '@/shared/constants/routes';
import { cn } from '@/shared/utils/cn';

interface AuthSplitLayoutProps {
  title: string;
  subtitle: string;
  activeTab?: 'login' | 'register';
  children: ReactNode;
  footer?: ReactNode;
}

const BRAND_HIGHLIGHTS = [
  {
    icon: CalendarCheck2,
    title: 'Đặt lớp & lịch tập thông minh',
    description: 'Theo dõi lịch học, sức chứa phòng tập và điểm danh theo từng buổi.',
  },
  {
    icon: ShieldCheck,
    title: 'Phân quyền chặt chẽ 4 vai trò',
    description: 'Không gian làm việc riêng cho Quản lý, Lễ tân, Huấn luyện viên và Học viên.',
  },
  {
    icon: CreditCard,
    title: 'Gói hội viên & thanh toán PayOS',
    description: 'Quản lý gia hạn gói tập, hóa đơn minh bạch và thanh toán trực tuyến.',
  },
] as const;

export function AuthSplitLayout({
  title,
  subtitle,
  activeTab,
  children,
  footer,
}: AuthSplitLayoutProps) {
  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-12">
      {/* Left Brand Panel */}
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-950 p-10 text-white lg:col-span-5 lg:flex lg:flex-col lg:justify-between xl:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-emerald-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-emerald-400/15 blur-3xl"
        />

        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30">
              <Dumbbell className="h-6 w-6" />
            </div>
            <div>
              <span className="block text-lg font-bold tracking-tight text-white">SportCore</span>
              <span className="block text-xs font-medium text-emerald-300/90">
                Hệ thống Quản lý Trung tâm Thể thao
              </span>
            </div>
          </div>

          <div className="mt-12">
            <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-200 ring-1 ring-emerald-400/25">
              SportCore · Xác thực tài khoản
            </span>
            <h2 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-white">
              Vận hành trung tâm thể thao hiện đại & đồng bộ
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-emerald-100/80">
              Một nền tảng thống nhất cho quản lý hội viên, lịch lớp, huấn luyện viên và thanh toán
              tập trung.
            </p>
          </div>

          <ul className="mt-10 space-y-5">
            {BRAND_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex items-start gap-3.5">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-emerald-300 ring-1 ring-white/15">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-emerald-100/75">
                      {item.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="relative z-10 mt-10 flex items-center justify-between border-t border-white/10 pt-5 text-xs text-emerald-100/70">
          <span>Nền tảng SportCore</span>
          <span>Bảo mật JWT · Phiên đồng bộ</span>
        </div>
      </aside>

      {/* Right Auth Form Panel */}
      <main className="flex flex-col items-center justify-center px-4 py-10 sm:px-6 lg:col-span-7 lg:px-10">
        <div className="w-full max-w-[440px]">
          {/* Mobile Brand Header */}
          <div className="mb-6 flex items-center justify-center gap-2.5 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
              <Dumbbell className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold tracking-tight text-slate-900">SportCore</p>
              <p className="text-xs text-slate-500">Hệ thống Quản lý Trung tâm Thể thao</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8">
            <p className="text-xs font-semibold tracking-wide text-emerald-600 uppercase">
              SportCore · Xác thực tài khoản
            </p>

            {activeTab && (
              <div
                role="tablist"
                aria-label="Chuyển đổi đăng nhập và đăng ký"
                className="mt-4 grid grid-cols-2 rounded-xl bg-slate-100 p-1"
              >
                <Link
                  role="tab"
                  aria-selected={activeTab === 'login'}
                  to={ROUTES.LOGIN}
                  className={cn(
                    'rounded-lg px-3 py-2 text-center text-sm font-semibold transition',
                    activeTab === 'login'
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900',
                  )}
                >
                  Đăng nhập
                </Link>
                <Link
                  role="tab"
                  aria-selected={activeTab === 'register'}
                  to={ROUTES.REGISTER}
                  className={cn(
                    'rounded-lg px-3 py-2 text-center text-sm font-semibold transition',
                    activeTab === 'register'
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900',
                  )}
                >
                  Đăng ký
                </Link>
              </div>
            )}

            <div className="mt-5">
              <h1 className="text-xl font-bold tracking-tight text-slate-900">{title}</h1>
              <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
            </div>

            <div className="mt-6">{children}</div>

            {footer && <div className="mt-5">{footer}</div>}
          </div>
        </div>
      </main>
    </div>
  );
}
