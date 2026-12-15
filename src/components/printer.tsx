import { useEffect, useRef } from 'react';
import { FilamentPicker } from '@/components/filament';
import { Floor } from '@/components/floor';
import { useScrollProgress } from '@/hooks/use-scroll-progress';

/** Pinned section: scrolling prints Earl's SCP 67 head, in whichever filament is loaded. */
export function Printer() {
  const section = useScrollProgress<HTMLElement>('pin');
  const canvas = useRef<HTMLCanvasElement>(null);
  const percent = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    const progress = () => Number(section.current?.style.getPropertyValue('--p') || 0);

    // Set up shortly before it is needed.
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        import('@/lib/printer-scene')
          .then(({ mountPrinter }) => {
            if (gone || !canvas.current) return;
            stop = mountPrinter(canvas.current, {
              progress,
              onReady: () => canvas.current?.classList.add('is-ready'),
            });
          })
          .catch((error) => console.error('3D is unavailable', error));
      },
      { rootMargin: '100% 0px' },
    );
    near.observe(section.current!);

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const count = () => {
      if (!percent.current) return;
      const done = still ? 1 : Math.min(progress() / 0.82, 1);
      percent.current.textContent = `${Math.round(done * 100)}%`;
    };
    count();
    addEventListener('scroll', count, { passive: true });

    return () => {
      gone = true;
      near.disconnect();
      removeEventListener('scroll', count);
      stop?.();
    };
  }, [section]);

  return (
    <section ref={section} className="printer bg-card">
      <div className="gutter sticky top-0 grid h-svh grid-rows-[auto_1fr] gap-2 overflow-clip pt-20 pb-8 lg:pt-8 lg:grid-cols-[2fr_3fr] lg:grid-rows-1 lg:items-center">
        <Floor speed={0} />
        <div className="relative z-10">
          <h2 className="display text-5xl sm:text-7xl">Scroll to print</h2>
          <p className="mt-4 max-w-[34ch] text-lg sm:mt-6">
            SCP 67, one layer at a time. Pick a filament and keep scrolling.
          </p>
          <FilamentPicker className="mt-5 w-fit sm:mt-8" />
          <p className="display mt-6 hidden text-[clamp(5rem,11vw,11rem)] tabular-nums lg:block">
            <span ref={percent}>0%</span>
          </p>
        </div>
        <canvas
          ref={canvas}
          role="img"
          aria-label="A 3D printer building Earl’s SCP 67 head as you scroll"
          className="hero-head size-full min-h-0"
        />
      </div>
    </section>
  );
}
