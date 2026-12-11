import { useRef, useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Snowflake } from 'lucide-react';
import { ROUTES } from '@/shared/constants/routes';
import { buttonClass } from '@/shared/components/buttonClass';
import { Logo } from '@/shared/components/Logo';
import { useThemeStore } from '@/shared/theme/themeStore';
import { cn } from '@/shared/utils/cn';
import { useAuthStore } from '@/features/auth/store/authStore';

export const HOME_NAV_SECTIONS = [
  { id: 'lop-hoc', label: 'Bộ môn' },
  { id: 'goi-thanh-vien', label: 'Gói tập' },
  { id: 'quy-trinh', label: 'Cách bắt đầu' },
] as const;

interface PublicHeaderProps {
  activeSectionId: string | null;
  onNavigateSection: (sectionId: string) => void;
}

export function PublicHeader({ activeSectionId, onNavigateSection }: PublicHeaderProps) {
  const user = useAuthStore((s) => s.user);
  const christmas = useThemeStore((s) => s.christmas);
  const toggleChristmas = useThemeStore((s) => s.toggleChristmas);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  const handleSectionClick = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    event.preventDefault();
    setMenuOpen(false);
    onNavigateSection(id);
  };

  return (
    <header
      className="sticky top-0 z-20 flex h-16 items-center gap-2 bg-shell px-[clamp(16px,4vw,64px)] text-shell-content md:h-[72px] md:gap-8"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && menuOpen) {
          event.preventDefault();
          setMenuOpen(false);
          menuButton.current?.focus();
        }
      }}
    >
      <Link to={ROUTES.HOME} aria-label="Trang chủ SportCore">
        <Logo className="max-md:gap-1.5 max-md:text-lg max-md:[&_svg]:w-7 max-[480px]:[&_.logo-wordmark]:sr-only" />
      </Link>

      <button
        ref={menuButton}
        type="button"
        className="icon-btn shrink-0 md:hidden"
        aria-label="Điều hướng trang chủ"
        aria-expanded={menuOpen}
        aria-controls="home-sections"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>
      <nav
        id="home-sections"
        aria-label="Điều hướng trang chủ"
        className={cn(
          'gap-7 font-medium md:flex',
          menuOpen
            ? 'max-md:absolute max-md:inset-x-0 max-md:top-full max-md:grid max-md:gap-1 max-md:bg-shell max-md:px-4 max-md:py-3'
            : 'max-md:hidden',
        )}
      >
        {HOME_NAV_SECTIONS.map(({ id, label }) => {
          const active = activeSectionId === id;
          return (
            <a
              key={id}
              href={`#${id}`}
              onClick={(event) => handleSectionClick(event, id)}
              data-active={active}
              aria-current={active ? 'location' : undefined}
              className={cn(
                'transition-colors hover:text-brand-ink max-md:flex max-md:min-h-11 max-md:items-center',
                active && 'text-brand-ink',
              )}
            >
              {label}
            </a>
          );
        })}
      </nav>

      <div className="ml-auto flex items-center md:gap-2">
        <button
          type="button"
          onClick={toggleChristmas}
          aria-pressed={christmas}
          aria-label="Giao diện Giáng sinh"
          title="Giao diện Giáng sinh"
          className={cn(
            'icon-btn max-md:w-10',
            christmas ? 'bg-shell-raised text-brand-ink' : 'text-shell-muted',
          )}
        >
          <Snowflake className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </button>
        {user ? (
          <Link
            to={ROUTES.DASHBOARD}
            aria-label="Vào bảng điều khiển"
            className={buttonClass('primary', 'md', 'max-md:px-2.5')}
          >
            <span className="md:hidden">Tổng quan</span>
            <span className="hidden md:inline">Vào bảng điều khiển</span>
          </Link>
        ) : (
          <>
            <Link
              to={ROUTES.LOGIN}
              className="inline-flex min-h-11 items-center px-2 font-semibold whitespace-nowrap underline-offset-4 hover:underline"
            >
              Đăng nhập
            </Link>
            <Link
              to={ROUTES.REGISTER}
              className={buttonClass('primary', 'md', 'whitespace-nowrap max-md:px-2.5')}
            >
              Đăng ký
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
