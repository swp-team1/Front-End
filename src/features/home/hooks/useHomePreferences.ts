import { useCallback, useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_MODE_STORAGE_KEY = 'sportcore_theme_mode';
export const CHRISTMAS_THEME_STORAGE_KEY = 'sportcore_christmas_theme';

export function isDecemberMonth(now: Date = new Date()): boolean {
  return now.getMonth() === 11;
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readStoredThemeMode(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(THEME_MODE_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'system';
}

function readStoredChristmasEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(CHRISTMAS_THEME_STORAGE_KEY);
    if (raw === 'on') return true;
    if (raw === 'off') return false;
  } catch {
    // Ignore storage errors
  }
  return isDecemberMonth();
}

function syncRootAttributes(mode: ThemeMode, resolved: ResolvedTheme, christmasEnabled: boolean) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-home-theme-mode', mode);
  root.setAttribute('data-home-theme', resolved);
  root.setAttribute('data-home-holiday', christmasEnabled ? 'christmas' : 'none');
}

export function useHomePreferences() {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => readStoredThemeMode());
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() => getSystemTheme());
  const [christmasEnabled, setChristmasEnabledState] = useState<boolean>(() =>
    readStoredChristmasEnabled(),
  );

  const resolvedTheme: ResolvedTheme = themeMode === 'system' ? systemTheme : themeMode;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'dark' : 'light');
    };
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    syncRootAttributes(themeMode, resolvedTheme, christmasEnabled);
  }, [themeMode, resolvedTheme, christmasEnabled]);

  const setThemeMode = useCallback((nextMode: ThemeMode) => {
    setThemeModeState(nextMode);
    try {
      window.localStorage.setItem(THEME_MODE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setChristmasEnabled = useCallback((enabled: boolean) => {
    setChristmasEnabledState(enabled);
    try {
      window.localStorage.setItem(CHRISTMAS_THEME_STORAGE_KEY, enabled ? 'on' : 'off');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleChristmas = useCallback(() => {
    setChristmasEnabled(!christmasEnabled);
  }, [christmasEnabled, setChristmasEnabled]);

  return {
    themeMode,
    resolvedTheme,
    setThemeMode,
    christmasEnabled,
    setChristmasEnabled,
    toggleChristmas,
  };
}
