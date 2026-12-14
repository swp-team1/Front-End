import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PHOTOS } from '@/shared/constants/photos';
import { ROUTES } from '@/shared/constants/routes';
import { buttonClass } from '@/shared/components/buttonClass';
import { ChristmasLights } from '@/shared/components/ChristmasLights';
import { useThemeStore } from '@/shared/theme/themeStore';
import { formatCurrencyVND } from '@/shared/utils/format';
import { useAuthStore } from '@/features/auth/store/authStore';
import { SnowCanvas } from '@/features/home/components/SnowCanvas';
import { usePublicMembershipPackages } from '@/features/home/hooks/usePublicHome';

const COPY = {
  normal: {
    title: 'Nâng nặng hơn hôm qua',
    text: 'Chọn gói, đặt buổi với huấn luyện viên và biết chính xác mình còn bao nhiêu buổi.',
  },
  christmas: {
    title: 'Cuối năm vẫn lên tạ',
    text: 'Chọn gói, đặt buổi và khép lại năm bằng một mức tạ mới.',
  },
} as const;

export function HomeHero({ onViewPackages }: { onViewPackages: () => void }) {
  const user = useAuthStore((s) => s.user);
  const christmas = useThemeStore((s) => s.christmas);
  const { data: packages = [] } = usePublicMembershipPackages();
  const copy = christmas ? COPY.christmas : COPY.normal;

  // Giá thấp nhất trong các gói BE trả về. Chưa tải được thì không hiện, không tự đặt số.
  const cheapest = packages.reduce<(typeof packages)[number] | null>(
    (min, pkg) => (min === null || pkg.price < min.price ? pkg : min),
    null,
  );

  return (
    <section className="relative flex min-h-[calc(100svh-64px)] items-end overflow-hidden bg-[#050505] text-shell-content md:min-h-[calc(100svh-72px)]">
      <img
        src={PHOTOS.lifter}
        alt="Vận động viên cúi người chuẩn bị nâng tạ đòn trong phòng tập tối"
        fetchPriority="high"
        className="absolute inset-0 h-full w-full mask-[linear-gradient(#000_30%,rgb(0_0_0/.2)_80%)] object-cover object-[50%_30%] md:left-[24%] md:w-[76%] md:mask-[linear-gradient(90deg,transparent,#000_34%)] md:object-[50%_40%]"
      />
      {christmas && <SnowCanvas />}
      <ChristmasLights />
      <div className="relative max-w-[860px] px-[clamp(16px,4vw,64px)] pt-12 pb-7 md:pb-[clamp(40px,6vh,72px)]">
        <h1 className="max-w-[8ch] font-display text-[clamp(56px,18vw,76px)] leading-[1.02] font-black tracking-[-0.01em] md:text-[clamp(60px,9.4vw,136px)]">
          {copy.title}
        </h1>
        <p className="mt-5 mb-7 max-w-[34ch] text-[clamp(17px,1.5vw,20px)]">{copy.text}</p>
        <div className="flex flex-wrap gap-3">
          <Link
            to={user ? ROUTES.DASHBOARD : ROUTES.REGISTER}
            className={buttonClass('primary', 'lg', 'max-md:w-full')}
          >
            {user ? 'Vào bảng điều khiển' : 'Đăng ký tập'}
            <ArrowRight className="h-5.5 w-5.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
          <a
            href="#goi-thanh-vien"
            onClick={(event) => {
              event.preventDefault();
              onViewPackages();
            }}
            className={buttonClass('ghost', 'lg', 'max-md:w-full')}
          >
            Xem gói tập
          </a>
        </div>
        {cheapest && (
          <p className="mt-5 text-base text-[#c9cfcb]">
            Gói từ{' '}
            <strong className={christmas ? 'text-brand-ink' : 'text-shell-content'}>
              {formatCurrencyVND(cheapest.price)}
            </strong>{' '}
            cho {cheapest.durationDays} ngày
          </p>
        )}
      </div>
    </section>
  );
}
