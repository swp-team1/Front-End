import { useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Dumbbell,
  Gift,
  Menu,
  Monitor,
  Moon,
  Snowflake,
  Star,
  Sun,
  TreePine,
  X,
} from 'lucide-react';
import { USER_ROLE_LABELS } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { cn } from '@/shared/utils/cn';
import { useAuthStore } from '@/features/auth/store/authStore';
import type { ThemeMode } from '@/features/home/hooks/useHomePreferences';

export const HOME_NAV_SECTIONS = [
  { id: 'khong-gian', label: 'Không gian', holidayIcon: TreePine },
  { id: 'lop-hoc', label: 'Bộ môn & lớp học', holidayIcon: Snowflake },
  { id: 'goi-thanh-vien', label: 'Gói thành viên', holidayIcon: Gift },
  { id: 'quy-trinh', label: 'Quy trình', holidayIcon: Star },
] as const;

const THEME_OPTIONS: ReadonlyArray<{
  mode: ThemeMode;
  label: string;
  icon: typeof Sun;
}> = [
  { mode: 'light', label: 'Giao diện sáng', icon: Sun },
  { mode: 'dark', label: 'Giao diện tối', icon: Moon },
  { mode: 'system', label: 'Theo hệ thống', icon: Monitor },
];

/** Minimalist SVG Santa hat perched cleanly on the SportCore badge in Christmas mode. */
export function SantaHatMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 18"
      fill="none"
      aria-hidden="true"
      className={cn('pointer-events-none select-none', className)}
    >
      <path
        d="M4.5 13.5C5.2 6.8 10.6 2.8 17.5 3.6C19.6 3.8 21.1 5 21.6 6.7C19.7 5.9 17.7 6.3 16.5 7.7C17.8 9.2 18.6 11.2 18.7 13.5H4.5Z"
        fill="#B91C2E"
        stroke="#F5DDA4"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <rect x="2.6" y="12.2" width="17.2" height="3.6" rx="1.8" fill="#FFF8EB" />
      <circle cx="21.2" cy="7.2" r="2.2" fill="#FFF8EB" stroke="#E9C983" strokeWidth="0.6" />
    </svg>
  );
}

interface PublicHeaderProps {
  activeSectionId: string | null;
  onNavigateSection: (sectionId: string) => void;
  themeMode: ThemeMode;
  onThemeModeChange: (mode: ThemeMode) => void;
  christmasEnabled: boolean;
  onToggleChristmas: () => void;
}

export function PublicHeader({
  activeSectionId,
  onNavigateSection,
  themeMode,
  onThemeModeChange,
  christmasEnabled,
  onToggleChristmas,
}: PublicHeaderProps) {
  const user = useAuthStore((s) => s.user);
  const [menuOpen, setMenuOpen] = useState(false);

  const handleSectionClick = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    event.preventDefault();
    setMenuOpen(false);
    onNavigateSection(id);
  };

  const handleBrandClick = () => {
    setMenuOpen(false);
    if (typeof window !== 'undefined') {
      const reduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    }
  };

  return (
    <header className="pointer-events-none sticky top-0 z-40 -mb-[68px] px-4 pt-3 sm:px-6">
      <div className="home-glass-nav pointer-events-auto mx-auto flex h-14 max-w-[1320px] items-center justify-between gap-2 rounded-2xl border px-3 backdrop-blur-md sm:px-4">
        {/* Brand with optional seasonal Santa hat */}
        <Link
          to={ROUTES.HOME}
          onClick={handleBrandClick}
          className="inline-flex shrink-0 items-center gap-2.5 rounded-lg px-1 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
        >
          <span
            className={cn(
              'relative flex h-8 w-8 items-center justify-center rounded-lg text-white transition-colors duration-200',
              christmasEnabled
                ? 'bg-[#12513d] ring-1 ring-[#f2d798]/70'
                : 'bg-emerald-600 ring-1 ring-white/15',
            )}
          >
            {christmasEnabled && (
              <SantaHatMark className="home-holiday-pop absolute -top-2.5 -left-1.5 h-4 w-5 -rotate-12" />
            )}
            <Dumbbell className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span
            className={cn(
              'font-[family-name:var(--font-display)] text-base font-semibold tracking-[-0.02em] transition-colors duration-200 sm:text-lg',
              christmasEnabled ? 'text-[#faf0d7]' : 'text-white',
            )}
          >
            SportCore
          </span>
        </Link>

        {/* Desktop Frosted Pill Navigation with ScrollSpy + Underline + Seasonal Icons */}
        <nav
          aria-label="Điều hướng trang chủ"
          className={cn(
            'hidden shrink-0 items-center gap-0.5 rounded-full border p-1 transition-colors duration-200 lg:flex xl:gap-1',
            christmasEnabled
              ? 'border-[#f2d798]/28 bg-[#071f17]/45'
              : 'border-white/10 bg-white/[0.04]',
          )}
        >
          {HOME_NAV_SECTIONS.map((item) => {
            const isActive = activeSectionId === item.id;
            const HolidayIcon = item.holidayIcon;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                data-active={isActive ? 'true' : 'false'}
                aria-current={isActive ? 'location' : undefined}
                onClick={(e) => handleSectionClick(e, item.id)}
                className={cn(
                  'home-nav-item relative inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-transparent px-2 text-xs font-medium xl:gap-1.5 xl:px-3.5 xl:text-sm',
                  'transition-[color,background-color,border-color,transform,box-shadow] duration-200 active:scale-[0.98]',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400',
                )}
              >
                {christmasEnabled && (
                  <HolidayIcon
                    className={cn(
                      'home-holiday-pop h-3 w-3 shrink-0 transition-colors xl:h-3.5 xl:w-3.5',
                      isActive ? 'text-[#f5dda4]' : 'text-[#d9b870]/85',
                    )}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                )}
                <span>{item.label}</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'pointer-events-none absolute right-2 bottom-1 left-2 h-[2px] rounded-full transition-[opacity,transform] duration-200 xl:right-3.5 xl:left-3.5',
                    isActive ? 'scale-x-100 opacity-100' : 'scale-x-50 opacity-0',
                  )}
                  style={{ backgroundColor: 'var(--home-nav-underline)' }}
                />
              </a>
            );
          })}
        </nav>

        {/* Desktop Right Controls: Theme + Christmas + Auth */}
        <div className="hidden shrink-0 items-center gap-1.5 md:flex xl:gap-2.5">
          {/* Light / Dark / System Segmented Glass Control */}
          <div
            role="group"
            aria-label="Chế độ màu giao diện"
            className={cn(
              'inline-flex items-center rounded-full border p-0.5 transition-colors',
              christmasEnabled
                ? 'border-[#f2d798]/30 bg-[#071f17]/50'
                : 'border-white/12 bg-white/[0.05]',
            )}
          >
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon;
              const selected = themeMode === option.mode;
              return (
                <button
                  key={option.mode}
                  type="button"
                  onClick={() => onThemeModeChange(option.mode)}
                  aria-pressed={selected}
                  aria-label={option.label}
                  title={option.label}
                  className={cn(
                    'inline-flex h-7 w-7 items-center justify-center rounded-full transition-[color,background-color,transform] duration-150 active:scale-95',
                    'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-400',
                    selected
                      ? christmasEnabled
                        ? 'bg-[#e9c983]/26 text-[#fff6df] shadow-[inset_0_1px_0_rgba(245,221,164,0.35)]'
                        : 'bg-white/18 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
                      : 'text-slate-300 hover:bg-white/8 hover:text-white',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              );
            })}
          </div>

          {/* Independent Christmas Toggle */}
          <button
            type="button"
            onClick={onToggleChristmas}
            aria-pressed={christmasEnabled}
            aria-label={christmasEnabled ? 'Tắt giao diện Giáng sinh' : 'Bật giao diện Giáng sinh'}
            title={christmasEnabled ? 'Giáng sinh: Đang bật' : 'Giáng sinh: Đang tắt'}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-[color,background-color,border-color,transform] duration-200 active:scale-[0.97]',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400',
              christmasEnabled
                ? 'border-[#f2d798]/70 bg-[#9b1c2c] text-[#fff6df] shadow-[inset_0_1px_0_rgba(245,221,164,0.38)] hover:bg-[#7f1d1d]'
                : 'border-white/12 bg-white/[0.05] text-slate-300 hover:bg-white/10 hover:text-white',
            )}
          >
            <TreePine className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden xl:inline">Giáng sinh</span>
          </button>

          <span
            aria-hidden="true"
            className={cn('h-4 w-px', christmasEnabled ? 'bg-[#f2d798]/30' : 'bg-white/12')}
          />

          {user ? (
            <>
              <span className="hidden text-xs font-medium text-slate-300 xl:inline">
                {user.fullName} · {USER_ROLE_LABELS[user.role]}
              </span>
              <Link
                to={ROUTES.DASHBOARD}
                className={cn(
                  'inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-sm font-medium text-white transition-[background-color,transform] duration-200 active:scale-[0.98]',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400',
                  christmasEnabled
                    ? 'bg-[#9b1c2c] ring-1 ring-[#f2d798]/60 hover:bg-[#7f1d1d]'
                    : 'bg-emerald-600 ring-1 ring-white/15 hover:bg-emerald-500',
                )}
              >
                <span>Vào bảng điều khiển</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </>
          ) : (
            <>
              <Link
                to={ROUTES.LOGIN}
                className={cn(
                  'shrink-0 whitespace-nowrap rounded-full px-2 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 xl:px-2.5 xl:text-sm',
                  christmasEnabled
                    ? 'text-[#f7ecd3] hover:text-white'
                    : 'text-slate-200 hover:text-white',
                )}
              >
                Đăng nhập
              </Link>
              <Link
                to={ROUTES.REGISTER}
                className={cn(
                  'inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium text-white transition-[background-color,transform] duration-200 active:scale-[0.98] xl:px-4 xl:text-sm',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400',
                  christmasEnabled
                    ? 'bg-[#9b1c2c] ring-1 ring-[#f2d798]/60 hover:bg-[#7f1d1d]'
                    : 'bg-emerald-600 ring-1 ring-white/15 hover:bg-emerald-500',
                )}
              >
                Đăng ký
              </Link>
            </>
          )}
        </div>

        {/* Mobile / Tablet Compact Controls */}
        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={onToggleChristmas}
            aria-pressed={christmasEnabled}
            aria-label={christmasEnabled ? 'Tắt giao diện Giáng sinh' : 'Bật giao diện Giáng sinh'}
            className={cn(
              'inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors md:hidden',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400',
              christmasEnabled
                ? 'border-[#f2d798]/65 bg-[#9b1c2c] text-[#fff6df]'
                : 'border-white/12 bg-white/[0.05] text-slate-300 hover:bg-white/10 hover:text-white',
            )}
          >
            <TreePine className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="public-mobile-nav"
            aria-label={menuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/14 bg-white/[0.06] text-slate-100 transition-colors hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
          >
            {menuOpen ? (
              <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Synced Mobile & Tablet Drawer */}
      {menuOpen && (
        <div
          id="public-mobile-nav"
          className="home-glass-nav pointer-events-auto mx-auto mt-2 max-w-[1320px] rounded-2xl border p-4 backdrop-blur-md lg:hidden"
        >
          <nav aria-label="Điều hướng di động" className="flex flex-col gap-1">
            {HOME_NAV_SECTIONS.map((item) => {
              const isActive = activeSectionId === item.id;
              const HolidayIcon = item.holidayIcon;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  data-active={isActive ? 'true' : 'false'}
                  aria-current={isActive ? 'location' : undefined}
                  onClick={(e) => handleSectionClick(e, item.id)}
                  className={cn(
                    'home-nav-item flex items-center justify-between rounded-xl border border-transparent px-3 py-2.5 text-sm font-medium transition-colors',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400',
                  )}
                >
                  <span className="inline-flex items-center gap-2">
                    {christmasEnabled && (
                      <HolidayIcon
                        className="h-3.5 w-3.5 text-[#f2d798]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    )}
                    <span>{item.label}</span>
                  </span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-5 rounded-full"
                      style={{ backgroundColor: 'var(--home-nav-underline)' }}
                    />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Theme Controls on Mobile */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 md:hidden">
            <div
              role="group"
              aria-label="Chế độ màu giao diện di động"
              className="inline-flex items-center rounded-full border border-white/12 bg-white/[0.05] p-0.5"
            >
              {THEME_OPTIONS.map((option) => {
                const Icon = option.icon;
                const selected = themeMode === option.mode;
                return (
                  <button
                    key={option.mode}
                    type="button"
                    onClick={() => onThemeModeChange(option.mode)}
                    aria-pressed={selected}
                    aria-label={option.label}
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors',
                      selected ? 'bg-white/18 text-white' : 'text-slate-300 hover:text-white',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>
                      {option.mode === 'light'
                        ? 'Sáng'
                        : option.mode === 'dark'
                          ? 'Tối'
                          : 'Hệ thống'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-3 md:hidden">
            {user ? (
              <>
                <p className="text-xs text-slate-300">
                  Đang đăng nhập: {user.fullName} ({USER_ROLE_LABELS[user.role]})
                </p>
                <Link
                  to={ROUTES.DASHBOARD}
                  onClick={() => setMenuOpen(false)}
                  className={cn(
                    'inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium text-white transition-colors',
                    christmasEnabled
                      ? 'bg-[#9b1c2c] ring-1 ring-[#f2d798]/55 hover:bg-[#7f1d1d]'
                      : 'bg-emerald-600 hover:bg-emerald-500',
                  )}
                >
                  <span>Vào bảng điều khiển</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  to={ROUTES.REGISTER}
                  onClick={() => setMenuOpen(false)}
                  className={cn(
                    'inline-flex h-10 items-center justify-center rounded-xl px-4 text-sm font-medium text-white transition-colors',
                    christmasEnabled
                      ? 'bg-[#9b1c2c] ring-1 ring-[#f2d798]/55 hover:bg-[#7f1d1d]'
                      : 'bg-emerald-600 hover:bg-emerald-500',
                  )}
                >
                  Đăng ký thành viên
                </Link>
                <Link
                  to={ROUTES.LOGIN}
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex h-10 items-center justify-center rounded-xl border border-white/18 bg-white/[0.06] px-4 text-sm font-medium text-white transition-colors hover:bg-white/12"
                >
                  Đăng nhập
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
