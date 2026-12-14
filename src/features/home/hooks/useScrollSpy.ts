import { useCallback, useEffect, useState } from 'react';

export function useScrollSpy(sectionIds: readonly string[], headerOffset = 92) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const computeActiveSection = useCallback(() => {
    if (typeof window === 'undefined' || sectionIds.length === 0) return;

    const docEl = document.documentElement;
    const isNearBottom =
      window.scrollY > 40 && window.innerHeight + window.scrollY >= docEl.scrollHeight - 28;
    if (isNearBottom) {
      setActiveId(sectionIds[sectionIds.length - 1]);
      return;
    }

    let matched: string | null = null;
    for (const id of sectionIds) {
      const el = document.getElementById(id);
      if (!el) continue;
      const top = el.getBoundingClientRect().top;
      if (top <= headerOffset + 36) {
        matched = id;
      }
    }
    setActiveId(matched);
  }, [sectionIds, headerOffset]);

  useEffect(() => {
    computeActiveSection();
    window.addEventListener('scroll', computeActiveSection, { passive: true });
    window.addEventListener('resize', computeActiveSection, { passive: true });
    return () => {
      window.removeEventListener('scroll', computeActiveSection);
      window.removeEventListener('resize', computeActiveSection);
    };
  }, [computeActiveSection]);

  const scrollToSection = useCallback(
    (id: string) => {
      const el = document.getElementById(id);
      if (!el) return;
      const prefersReducedMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const targetTop = Math.max(0, el.getBoundingClientRect().top + window.scrollY - headerOffset);
      setActiveId(id);
      window.scrollTo({
        top: targetTop,
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
      if (typeof window.history?.replaceState === 'function') {
        window.history.replaceState(null, '', `#${id}`);
      }
    },
    [headerOffset],
  );

  return { activeId, scrollToSection };
}
