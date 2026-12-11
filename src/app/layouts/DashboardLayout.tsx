import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { USER_ROLE_LABELS, UserRole } from '@/shared/constants/enums';
import { ROUTES } from '@/shared/constants/routes';
import { USE_MOCK_API } from '@/shared/api/httpClient';
import { Logo } from '@/shared/components/Logo';
import { PageTitleSlotContext } from '@/shared/components/pageTitleSlot';
import { ThemeSwitch } from '@/shared/components/ThemeSwitch';
import { useThemeScope } from '@/shared/theme/themeStore';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { cn } from '@/shared/utils/cn';
import { useAuthStore } from '@/features/auth/store/authStore';
import { NotificationBell } from '@/features/notifications/components/NotificationBell';
import { NAV_ITEMS, type NavItem } from '@/app/navigation';

const NAV_LINK =
  'flex min-h-11 items-center gap-3 rounded-md px-3 font-medium text-shell-muted transition-colors hover:bg-shell-raised hover:text-shell-content';

export function DashboardLayout() {
  useThemeScope('app');
  const [menuOpen, setMenuOpen] = useState(false);
  const [titleSlot, setTitleSlot] = useState<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const drawerOpen = menuOpen && !isDesktop;
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const switchDemoRole = useAuthStore((s) => s.switchDemoRole);

  const closeMenu = () => {
    setMenuOpen(false);
    requestAnimationFrame(() => menuButtonRef.current?.focus());
  };

  useEffect(() => {
    if (isDesktop) setMenuOpen(false);
  }, [isDesktop]);

  useEffect(() => {
    if (!drawerOpen) return;
    const frame = requestAnimationFrame(() => closeButtonRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [drawerOpen]);

  if (!user) return null;

  const visibleItems = NAV_ITEMS.filter(
    (item) => item.roles.includes(user.role) && (USE_MOCK_API || item.to !== ROUTES.AUDIT_LOGS),
  );

  const upcomingItems = visibleItems.filter((item) => item.upcoming);

  const handleLogout = () => {
    void logout();
    navigate(ROUTES.LOGIN, { replace: true });
  };

  const renderItem = (item: NavItem) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        onClick={drawerOpen ? closeMenu : undefined}
        className={({ isActive }) =>
          cn(
            NAV_LINK,
            isActive && 'bg-brand font-bold text-on-brand hover:bg-brand hover:text-on-brand',
          )
        }
      >
        <Icon className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>{item.roleLabels?.[user.role] ?? item.label}</span>
      </NavLink>
    );
  };

  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <a
        href="#main"
        inert={drawerOpen}
        className="fixed -top-16 left-4 z-50 bg-brand px-4 py-3 font-semibold text-on-brand focus:top-4"
      >
        Tới nội dung chính
      </a>

      {drawerOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={closeMenu}
          aria-hidden="true"
        />
      )}

      {/* invisible khi đóng trên mobile: menu ẩn không nhận focus bằng phím Tab. */}
      <aside
        ref={menuRef}
        id="dashboard-navigation"
        role={drawerOpen ? 'dialog' : undefined}
        aria-modal={drawerOpen || undefined}
        aria-label="Điều hướng chính"
        onKeyDown={(event) => {
          if (!drawerOpen) return;
          if (event.key === 'Escape') {
            event.preventDefault();
            closeMenu();
          } else if (event.key === 'Tab') {
            const controls = Array.from(
              menuRef.current?.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)') ??
                [],
            ).filter((control) => control.getClientRects().length > 0);
            const first = controls[0];
            const last = controls.at(-1);
            if (event.shiftKey && event.target === first) {
              event.preventDefault();
              last?.focus();
            } else if (!event.shiftKey && event.target === last) {
              event.preventDefault();
              first?.focus();
            }
          }
        }}
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-[272px] flex-col overflow-y-auto bg-shell px-3 py-5 text-shell-content transition-transform duration-200 [--focus:var(--shell-focus)] motion-reduce:transition-none',
          'lg:visible lg:sticky lg:top-0 lg:h-screen lg:w-auto lg:translate-x-0 lg:transition-none',
          menuOpen ? 'visible translate-x-0' : 'invisible -translate-x-full',
        )}
      >
        <div className="flex items-center justify-between pb-5 pl-3">
          <Link to={ROUTES.HOME} aria-label="Về trang chủ SportCore">
            <Logo />
          </Link>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={closeMenu}
            className="icon-btn text-shell-muted hover:bg-shell-raised hover:text-shell-content lg:hidden"
            aria-label="Đóng menu"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="grid gap-0.5">
          {visibleItems.filter((item) => !item.upcoming).map(renderItem)}
          {upcomingItems.length > 0 && (
            <p className="mt-5 mb-1 px-3 text-xs text-shell-muted">Đang phát triển</p>
          )}
          {upcomingItems.map(renderItem)}
        </nav>

        <div className="mt-auto grid gap-2 pt-6">
          <ThemeSwitch />
          <button type="button" onClick={handleLogout} className={NAV_LINK}>
            <LogOut className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            Đăng xuất
          </button>
        </div>
      </aside>

      <div className="min-w-0" inert={drawerOpen}>
        <header className="flex min-h-16 items-center gap-2 border-b border-line bg-surface px-4 py-2 md:min-h-[72px] md:gap-4 md:px-6 lg:px-8">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMenuOpen(true)}
            className="icon-btn -ml-2 lg:hidden"
            aria-label="Mở menu"
            aria-expanded={drawerOpen}
            aria-controls="dashboard-navigation"
          >
            <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </button>

          {/* PageHeader của từng trang đặt <h1> vào đây. */}
          <div ref={setTitleSlot} className="flex min-w-0 flex-1" />

          {USE_MOCK_API && (
            <select
              aria-label="Chuyển vai trò demo"
              title="Chỉ có ở chế độ Mock"
              value={user.role}
              onChange={(e) => {
                switchDemoRole(e.target.value as UserRole);
                navigate(ROUTES.DASHBOARD);
              }}
              className="field field-sm max-md:max-w-28"
            >
              {Object.values(UserRole).map((role) => (
                <option key={role} value={role}>
                  {USER_ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          )}
          <NotificationBell userId={user.id} />
          <Link
            to={ROUTES.PROFILE}
            title="Mở hồ sơ cá nhân"
            className="hidden rounded-md px-2 py-1 text-right leading-tight transition-colors hover:bg-raised md:block"
          >
            <span className="block font-bold">{user.fullName}</span>
            <span className="block text-xs text-muted">{USER_ROLE_LABELS[user.role]}</span>
          </Link>
        </header>

        <main id="main" tabIndex={-1} className="p-4 pb-12 outline-none md:p-6 lg:px-8">
          <PageTitleSlotContext value={titleSlot}>
            <Outlet />
          </PageTitleSlotContext>
        </main>
      </div>
    </div>
  );
}
