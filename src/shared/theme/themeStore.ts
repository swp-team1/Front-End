import { useLayoutEffect } from 'react';
import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';

/** Trang công khai luôn tối và có thể có Giáng sinh; khu vực sau đăng nhập theo lựa chọn của người dùng. */
export type ThemeScope = 'public' | 'app';

export const THEME_MODE_STORAGE_KEY = 'sportcore_theme_mode';
export const CHRISTMAS_THEME_STORAGE_KEY = 'sportcore_christmas_theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // Trình duyệt chặn storage thì dùng giá trị mặc định.
  }
}

function save(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Không lưu được thì lựa chọn chỉ giữ trong phiên này.
  }
}

export function isDecemberMonth(now: Date = new Date()): boolean {
  return now.getMonth() === 11;
}

export function readThemeMode(): ThemeMode {
  const raw = read(THEME_MODE_STORAGE_KEY);
  return raw === 'light' || raw === 'dark' ? raw : 'system';
}

export function readChristmasEnabled(): boolean {
  const raw = read(CHRISTMAS_THEME_STORAGE_KEY);
  return raw === 'on' || (raw !== 'off' && isDecemberMonth());
}

interface ThemeState {
  mode: ThemeMode;
  christmas: boolean;
  setMode: (mode: ThemeMode) => void;
  toggleChristmas: () => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: readThemeMode(),
  christmas: readChristmasEnabled(),
  setMode: (mode) => {
    save(THEME_MODE_STORAGE_KEY, mode);
    set({ mode });
  },
  toggleChristmas: () => {
    const christmas = !get().christmas;
    save(CHRISTMAS_THEME_STORAGE_KEY, christmas ? 'on' : 'off');
    set({ christmas });
  },
}));

function prefersDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches;
}

export function applyTheme(scope: ThemeScope, mode: ThemeMode, christmas: boolean) {
  const isDark = scope === 'public' || mode === 'dark' || (mode === 'system' && prefersDark());
  const root = document.documentElement;
  root.dataset.theme = isDark ? 'dark' : 'light';
  root.dataset.holiday = scope === 'public' && christmas ? 'christmas' : 'none';
}

/** Mỗi khung trang (layout) gọi một lần để báo mình thuộc vùng nào. */
export function useThemeScope(scope: ThemeScope) {
  const mode = useThemeStore((s) => s.mode);
  const christmas = useThemeStore((s) => s.christmas);

  useLayoutEffect(() => {
    applyTheme(scope, mode, christmas);
    if (scope === 'public' || mode !== 'system' || typeof window.matchMedia !== 'function') return;

    // "Hệ thống": máy đổi sáng/tối thì trang đổi theo ngay, không cần F5.
    const media = window.matchMedia(DARK_QUERY);
    const onChange = () => applyTheme(scope, mode, christmas);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [scope, mode, christmas]);
}
