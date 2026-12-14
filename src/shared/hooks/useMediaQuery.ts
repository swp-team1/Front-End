import { useSyncExternalStore } from 'react';

/** true khi màn hình khớp media query. Môi trường không có matchMedia (test) dùng `fallback`. */
export function useMediaQuery(query: string, fallback = true): boolean {
  const supported = typeof window.matchMedia === 'function';
  return useSyncExternalStore(
    (onChange) => {
      if (!supported) return () => undefined;
      const media = window.matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    () => (supported ? window.matchMedia(query).matches : fallback),
  );
}
