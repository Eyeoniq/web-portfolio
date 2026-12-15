import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { FilamentPicker } from '@/components/filament';
import { Floor } from '@/components/floor';
import { Tinted } from '@/components/tinted';
import { Button } from '@/components/ui/button';
import { useScrollProgress } from '@/hooks/use-scroll-progress';
import type { Filament } from '@/lib/filament';
import { EMAIL, STORE } from '@/lib/links';

const name = ['Earl', 'Valdez'];

/**
 * Cutouts floating around the name. `depth` sets how far each follows the cursor, `fly` is where
 * it exits as you scroll, and `at` is its place on screen.
 */
const floaters: {
  src: string;
  color?: Filament;
  depth: number;
  tilt: number;
  fly: [number, number];
  at: string;
}[] = [
  { src: 'thunderblitz', color: 'red', depth: 34, tilt: -14, fly: [-60, -50], at: 'top-[15%] left-[67%] w-[30vw] sm:top-[8%] sm:left-[6%] sm:w-[21vw]' },
  { src: 'trophy', depth: 52, tilt: 16, fly: [-5, -90], at: 'bottom-[26%] left-[2%] w-[17vw] sm:bottom-auto sm:top-[5%] sm:left-[39%] sm:w-[9vw]' },
  { src: 'seal', color: 'mint', depth: 70, tilt: 10, fly: [-60, 30], at: 'hidden sm:block sm:top-[45%] sm:-left-[2.5%] sm:w-[9vw]' },
  { src: 'robot', color: 'yellow', depth: 44, tilt: 8, fly: [20, 80], at: 'hidden min-[1150px]:block bottom-[3%] left-[30.5%] w-[8.5vw]' },
  { src: 'container', color: 'violet', depth: 84, tilt: 22, fly: [60, 40], at: 'right-[1%] bottom-[25%] w-[15vw] sm:right-[-1%] sm:bottom-[16%] sm:w-[8vw]' },
];

// The curtain belongs to the first load, not to coming back from a project page.
let opened = false;

export function Hero() {
  const section = useScrollProgress<HTMLElement>('pin');
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [curtain] = useState(() => !opened);

  useEffect(() => {
    opened = true;
    let stop: (() => void) | undefined;
    let gone = false;
    // Split out so the name is on screen before three.js arrives.
    import('@/lib/head-scene')
      .then(({ mountHead }) => {
        if (gone || !canvas.current) return;
        stop = mountHead(canvas.current, {
          progress: () => Number(section.current?.style.getPropertyValue('--p') || 0),
          onReady: () => setReady(true),
        });
      })
      .catch((error) => console.error('3D is unavailable', error));
    return () => {
      gone = true;
      stop?.();
    };
  }, [section]);

  // Eased cursor position for the floating cutouts.
  useEffect(() => {
    const el = section.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce), (hover: none)').matches) return;
    const target = { x: 0, y: 0 };
    const now = { x: 0, y: 0 };
    let raf = 0;
    const tick = () => {
      now.x += (target.x - now.x) * 0.07;
      now.y += (target.y - now.y) * 0.07;
      el.style.setProperty('--mx', now.x.toFixed(4));
      el.style.setProperty('--my', now.y.toFixed(4));
      const moving = Math.abs(target.x - now.x) + Math.abs(target.y - now.y) > 0.001;
      raf = moving ? requestAnimationFrame(tick) : 0;
    };
    const onMove = (e: PointerEvent) => {
      target.x = (e.clientX / innerWidth) * 2 - 1;
      target.y = (e.clientY / innerHeight) * 2 - 1;
      raf ||= requestAnimationFrame(tick);
    };
    addEventListener('pointermove', onMove, { passive: true });
    return () => {
      removeEventListener('pointermove', onMove);
      cancelAnimationFrame(raf);
    };
  }, [section]);

  return (
    <section ref={section} className="hero">
      {curtain && (
        <div aria-hidden className="curtain pointer-events-none fixed inset-0 z-50 flex">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} style={{ '--i': i } as CSSProperties} />
          ))}
        </div>
      )}

      <div className="sticky top-0 h-svh min-h-[36rem] overflow-clip">
        <Floor />
        <h1 className="display absolute inset-x-[max(5vw,1.25rem)] top-[15%] text-[clamp(3.5rem,17.5vw,19rem)] uppercase sm:top-auto sm:bottom-[19%]">
          <span className="sr-only">Earl Valdez</span>
          {name.map((word, line) => (
            <span
              key={word}
              aria-hidden
              className="hero-line whitespace-nowrap"
              style={{ '--slide': line ? '70vw' : '-70vw' } as CSSProperties}
            >
              {[...word].map((letter, i) => (
                <span key={i} className="hero-letter">
                  <span style={{ '--i': i + line * 3 } as CSSProperties}>{letter}</span>
                </span>
              ))}
            </span>
          ))}
        </h1>

        {floaters.map(({ src, color, depth, tilt, fly, at }, i) => (
          <div
            key={src}
            className={`floater pointer-events-none absolute ${at}`}
            style={
              {
                '--depth': `${depth}px`,
                '--fx': `${fly[0]}vw`,
                '--fy': `${fly[1]}svh`,
                '--tilt': `${tilt}deg`,
                '--i': i,
              } as CSSProperties
            }
          >
            <Tinted src={`/cutouts/${src}.webp`} color={color} className="w-full" />
          </div>
        ))}

        <canvas
          ref={canvas}
          role="img"
          aria-label="SCP 67, a screaming head sculpted by Earl, in live 3D"
          className={`hero-head absolute inset-0 size-full touch-pan-y cursor-grab active:cursor-grabbing ${ready ? 'is-ready' : ''}`}
        />

        <div className="hero-foot gutter pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-4 pb-8 sm:flex-row sm:items-end sm:justify-between">
          <p className="max-w-[24ch] text-xl leading-snug font-semibold sm:text-2xl">
            3D artist and mechatronics engineer
          </p>
          <FilamentPicker className="pointer-events-auto self-start sm:absolute sm:bottom-8 sm:left-1/2 sm:hidden lg:flex lg:-translate-x-1/2" />
          <div className="pointer-events-auto flex gap-3">
            <Button asChild className="h-12 px-5 text-base">
              <a href={STORE} target="_blank" rel="noreferrer">
                Get the models <ArrowUpRight />
              </a>
            </Button>
            <Button asChild variant="secondary" className="h-12 px-5 text-base">
              <a href={`mailto:${EMAIL}`}>Email me</a>
            </Button>
          </div>
        </div>

        <div aria-hidden className="hero-dark pointer-events-none absolute inset-0 bg-primary" />
      </div>
    </section>
  );
}
