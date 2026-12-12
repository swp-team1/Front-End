import { Monitor, Moon, Sun } from 'lucide-react';
import { cn } from '@/shared/utils/cn';
import { useThemeStore, type ThemeMode } from '@/shared/theme/themeStore';

const OPTIONS: { mode: ThemeMode; label: string; icon: typeof Sun }[] = [
  { mode: 'light', label: 'Sáng', icon: Sun },
  { mode: 'dark', label: 'Tối', icon: Moon },
  { mode: 'system', label: 'Hệ thống', icon: Monitor },
];

/** Nút đổi nền của khu vực sau đăng nhập, nằm trên menu trái (luôn tối). */
export function ThemeSwitch() {
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);

  return (
    <div
      role="group"
      aria-label="Giao diện"
      className="grid grid-cols-3 gap-0.5 rounded-md border border-shell-raised p-[3px]"
    >
      {OPTIONS.map(({ mode: value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={mode === value}
          onClick={() => setMode(value)}
          className={cn(
            'grid min-h-12 content-center justify-items-center gap-0.5 rounded-[3px] text-xs transition-colors',
            mode === value
              ? 'bg-shell-raised font-semibold text-shell-content'
              : 'text-shell-muted hover:text-shell-content',
          )}
        >
          <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}
