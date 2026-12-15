import { useEffect, useRef } from 'react';

/**
 * Writes scroll progress through an element to its `--p` CSS variable (0 to 1), so movement is
 * plain CSS and nothing re-renders. "leave" runs as the element scrolls away from the top of the
 * screen; "pin" runs while a taller-than-screen element holds its sticky child.
 * With reduced motion, `--p` keeps whatever value the CSS gives it.
 */
export function useScrollProgress<T extends HTMLElement>(mode: 'leave' | 'pin') {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const update = () => {
      const { top, height } = el.getBoundingClientRect();
      const distance = mode === 'leave' ? height : height - innerHeight;
      const p = Math.min(Math.max(-top / distance, 0), 1);
      el.style.setProperty('--p', p.toFixed(4));
    };

    update();
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    return () => {
      removeEventListener('scroll', update);
      removeEventListener('resize', update);
    };
  }, [mode]);

  return ref;
}
