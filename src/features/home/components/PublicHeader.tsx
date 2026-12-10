import { useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Dumbbell, Menu, Monitor, Moon, Sun, TreePine, X } from 'lucide-react';
import { USER_ROLE_LABELS } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { cn } from '@/shared/utils/cn';
import { useAuthStore } from '@/features/auth/store/authStore';
import type { ThemeMode } from '@/features/home/hooks/useHomePreferences';

export const HOME_NAV_SECTIONS = [
  { id: 'khong-gian', label: 'Không gian' },
  { id: 'lop-hoc', label: 'Bộ môn & lớp học' },
  { id: 'goi-thanh-vien', label: 'Gói thành viên' },
  { id: 'quy-trinh', label: 'Quy trình' },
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
    <header className="pointer-events-none sticky top-0 z-40 -mb-[68px] px-4 pt-3 sm:px-6 lg:px-8">
      <div className="home-glass-nav pointer-events-auto mx-auto flex h-14 max-w-[1320px] items-center justify-between gap-3 rounded-2xl border px-3.5 backdrop-blur-md sm:px-4">
        {/* Brand */}
        <Link
          to={ROUTES.HOME}
          onClick={handleBrandClick}
          className="inline-flex shrink-0 items-center gap-2.5 rounded-lg px-1 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
        >
          <span
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-lg text-white transition-colors',
              christmasEnabled
                ? 'bg-[#0f4c3a] ring-1 ring-[#e6c988]/55'
                : 'bg-emerald-600 ring-1 ring-white/15',
            )}
          >
            <Dumbbell className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="font-[family-name:var(--font-display)] text-base font-semibold tracking-[-0.02em] text-white sm:text-lg">
            SportCore
          </span>
        </Link>

        {/* Desktop Frosted Pill Navigation with ScrollSpy + Underline */}
        <nav
          aria-label="Điều hướng trang chủ"
          className="hidden shrink-0 items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.04] p-1 lg:flex xl:gap-1"
        >
          {HOME_NAV_SECTIONS.map((item) => {
            const isActive = activeSectionId === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                data-active={isActive ? 'true' : 'false'}
                aria-current={isActive ? 'location' : undefined}
                onClick={(e) => handleSectionClick(e, item.id)}
                className={cn(
                  'home-nav-item relative inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full border border-transparent px-2.5 text-[13px] font-medium xl:px-3.5 xl:text-sm',
                  'transition-[color,background-color,border-color,transform] duration-200 active:scale-[0.98]',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400',
                )}
              >
                <span>{item.label}</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'pointer-events-none absolute right-2.5 bottom-1 left-2.5 h-[2px] rounded-full transition-[opacity,transform] duration-200 xl:right-3.5 xl:left-3.5',
                    isActive ? 'scale-x-100 opacity-100' : 'scale-x-50 opacity-0',
                  )}
                  style={{ backgroundColor: 'var(--home-nav-underline)' }}
                />
              </a>
            );
          })}
        </nav>

        {/* Desktop Right Controls: Theme + Christmas + Auth */}
        <div className="hidden shrink-0 items-center gap-2 md:flex xl:gap-2.5">
          {/* Light / Dark / System Segmented Glass Control */}
          <div
            role="group"
            aria-label="Chế độ màu giao diện"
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
                  title={option.label}
                  className={cn(
                    'inline-flex h-7 w-7 items-center justify-center rounded-full transition-[color,background-color,transform] duration-150 active:scale-95',
                    'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-400',
                    selected
                      ? 'bg-white/18 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
                      : 'text-slate-400 hover:bg-white/8 hover:text-white',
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
              'inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.98]',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400',
              christmasEnabled
                ? 'border-[#e6c988]/45 bg-[#7f1d1d]/55 text-[#f7e7c1] shadow-[inset_0_1px_0_rgba(230,201,136,0.28)]'
                : 'border-white/12 bg-white/[0.05] text-slate-300 hover:bg-white/10 hover:text-white',
            )}
          >
            <TreePine className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden xl:inline">Giáng sinh</span>
          </button>

          <span aria-hidden="true" className="h-4 w-px bg-white/12" />

          {user ? (
            <>
              <span className="hidden text-xs font-medium text-slate-300 xl:inline">
                {user.fullName} · {USER_ROLE_LABELS[user.role]}
              </span>
              <Link
                to={ROUTES.DASHBOARD}
                className={cn(
                  'inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-sm font-medium text-white transition-[background-color,transform] duration-150 active:scale-[0.98]',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400',
                  christmasEnabled
                    ? 'bg-[#0f5a44] ring-1 ring-[#e6c988]/40 hover:bg-[#146f54]'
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
                className="shrink-0 whitespace-nowrap rounded-full px-2 py-1.5 text-[13px] font-medium text-slate-200 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 xl:px-2.5 xl:text-sm"
              >
                Đăng nhập
              </Link>
              <Link
                to={ROUTES.REGISTER}
                className={cn(
                  'inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium text-white transition-[background-color,transform] duration-150 active:scale-[0.98] xl:px-4 xl:text-sm',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400',
                  christmasEnabled
                    ? 'bg-[#0f5a44] ring-1 ring-[#e6c988]/40 hover:bg-[#146f54]'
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
                ? 'border-[#e6c988]/45 bg-[#7f1d1d]/55 text-[#f7e7c1]'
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
                  <span>{item.label}</span>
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

          {/* Theme & Christmas Controls on Mobile */}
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
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-medium text-white transition-colors hover:bg-emerald-500"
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
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-medium text-white transition-colors hover:bg-emerald-500"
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
