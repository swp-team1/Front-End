import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/shared/constants/routes';
import { PHOTOS } from '@/shared/constants/photos';
import { ChristmasLights } from '@/shared/components/ChristmasLights';
import { Logo } from '@/shared/components/Logo';
import { useThemeScope } from '@/shared/theme/themeStore';

interface AuthSplitLayoutProps {
  title: string;
  subtitle: string;
  photo?: 'backSquat' | 'curl';
  children: ReactNode;
  footer?: ReactNode;
}

const PHOTO_INFO = {
  backSquat: {
    alt: 'Nữ vận động viên gánh tạ đòn, nhìn từ phía sau',
    position: 'object-[50%_25%]',
  },
  curl: { alt: 'Nam vận động viên cuốn tạ đòn trong phòng tập', position: 'object-[62%_30%]' },
} as const;

/** Khung chung cho 4 trang đăng nhập, đăng ký, quên và đặt lại mật khẩu: form bên trái, ảnh bên phải. */
export function AuthSplitLayout({
  title,
  subtitle,
  photo = 'backSquat',
  children,
  footer,
}: AuthSplitLayoutProps) {
  useThemeScope('public');
  const { alt, position } = PHOTO_INFO[photo];

  return (
    <div className="grid min-h-screen bg-canvas max-md:grid-rows-[180px_auto] md:grid-cols-2 xl:grid-cols-[minmax(440px,5fr)_7fr]">
      <div className="flex flex-col px-[clamp(16px,4vw,64px)] pt-2 pb-8 md:pt-7">
        <Link
          to={ROUTES.HOME}
          aria-label="Về trang chủ SportCore"
          className="inline-flex min-h-11 items-center self-start"
        >
          <Logo />
        </Link>
        <main className="w-full max-w-[440px] pt-2 md:my-auto md:py-8">
          <h1 className="font-display text-[clamp(52px,5.4vw,84px)] leading-none font-black tracking-[-0.01em]">
            {title}
          </h1>
          <p className="mt-3 mb-7 max-w-[36ch] text-[17px] text-muted">{subtitle}</p>
          {children}
          {footer && <div className="mt-3 text-muted">{footer}</div>}
        </main>
      </div>

      <div className="relative overflow-hidden bg-[#060708] max-md:order-first">
        <img
          src={PHOTOS[photo]}
          alt={alt}
          className={`absolute inset-0 h-full w-full object-cover ${position}`}
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-canvas to-transparent md:inset-y-0 md:right-auto md:h-auto md:w-[22%] md:bg-linear-to-r"
        />
        <ChristmasLights />
      </div>
    </div>
  );
}
