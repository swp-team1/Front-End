import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ROUTES } from '@/shared/constants/routes';
import { buttonClass } from '@/shared/components/buttonClass';
import { ChristmasLights } from '@/shared/components/ChristmasLights';
import { Logo } from '@/shared/components/Logo';
import { useThemeStore } from '@/shared/theme/themeStore';
import { useAuthStore } from '@/features/auth/store/authStore';
import { HOME_NAV_SECTIONS } from '@/features/home/components/PublicHeader';

const LINK = 'block py-1.5 text-shell-muted transition-colors hover:text-brand-ink';

export function HomeFooter({ onNavigateSection }: { onNavigateSection: (id: string) => void }) {
  const user = useAuthStore((s) => s.user);
  const christmas = useThemeStore((s) => s.christmas);

  return (
    <footer className="relative bg-shell px-[clamp(16px,4vw,64px)] pt-[clamp(56px,7vw,96px)] pb-8 text-shell-content">
      <ChristmasLights />
      {!user && (
        <div className="flex flex-wrap items-center justify-between gap-6 border-b border-shell-raised pb-14">
          <h2 className="max-w-[16ch] font-display text-[clamp(32px,5vw,60px)] leading-[1.02] font-black">
            {christmas ? 'Tặng mình một mùa tập mới' : 'Buổi tập đầu tiên bắt đầu từ hôm nay'}
          </h2>
          <Link to={ROUTES.REGISTER} className={buttonClass('primary', 'lg', 'max-md:w-full')}>
            Tạo tài khoản
            <ArrowRight className="h-5.5 w-5.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-x-5 gap-y-8 py-14 lg:grid-cols-3 lg:gap-10 xl:grid-cols-[1.8fr_1fr_1fr_1.2fr_1.4fr]">
        <div className="col-span-full xl:col-span-1">
          <Logo />
          <p className="mt-4 max-w-[34ch] text-shell-muted">
            Sức mạnh, yoga, boxing và bơi lội trong một trung tâm. Đặt buổi theo lịch của bạn.
          </p>
        </div>
        <div>
          <h3 className="mb-3 font-bold">Tập luyện</h3>
          {HOME_NAV_SECTIONS.map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={(event) => {
                event.preventDefault();
                onNavigateSection(id);
              }}
              className={LINK}
            >
              {label}
            </a>
          ))}
        </div>
        <div>
          <h3 className="mb-3 font-bold">Thành viên</h3>
          {user ? (
            <Link to={ROUTES.DASHBOARD} className={LINK}>
              Bảng điều khiển
            </Link>
          ) : (
            <>
              <Link to={ROUTES.LOGIN} className={LINK}>
                Đăng nhập
              </Link>
              <Link to={ROUTES.REGISTER} className={LINK}>
                Đăng ký
              </Link>
            </>
          )}
        </div>
        <div className="text-shell-muted">
          <h3 className="mb-3 font-bold text-shell-content">Thanh toán</h3>
          <p className="py-1.5">PayOS, quét mã ngân hàng</p>
          <p className="py-1.5">Tại quầy lễ tân</p>
        </div>
        <div className="text-shell-muted">
          <h3 className="mb-3 font-bold text-shell-content">Trung tâm</h3>
          <p className="py-1.5">Địa chỉ, hotline và giờ mở cửa đang được cập nhật.</p>
        </div>
      </div>

      <div className="flex flex-wrap justify-between gap-2 border-t border-shell-raised pt-6 text-sm text-shell-muted">
        <span>© 2026 SportCore</span>
        <span>Đồ án SWP391</span>
      </div>
    </footer>
  );
}
