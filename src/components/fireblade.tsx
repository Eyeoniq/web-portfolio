import type { CSSProperties } from 'react';
import { Link } from '@tanstack/react-router';
import { Floor } from '@/components/floor';
import { Tinted } from '@/components/tinted';
import { Button } from '@/components/ui/button';
import { useScrollProgress } from '@/hooks/use-scroll-progress';

const SIZE = 1080;

/**
 * Pieces cut from Earl's exploded render. `box` is where a piece sits in that render;
 * `from` is a point on it and `to` is where the same point lands on the assembled sword.
 */
const pieces = [
  { box: [913, 33, 59, 82], from: [969, 35], to: [1048, 31] },
  { box: [850, 96, 85, 114], from: [915, 98], to: [972, 97] },
  { box: [775, 181, 108, 123], from: [840, 183], to: [879, 178] },
  { box: [682, 244, 117, 104], from: [752, 257], to: [756, 283] },
  { box: [769, 315, 96, 109], from: [862, 353], to: [860, 345] },
  { box: [606, 320, 112, 126], from: [660, 322], to: [678, 308] },
  { box: [657, 407, 66, 67], from: [691, 443], to: [655, 480] },
  { box: [689, 411, 103, 117], from: [789, 454], to: [785, 435] },
  { box: [444, 417, 212, 195], from: [632, 443], to: [624, 482] },
  { box: [615, 498, 113, 165], from: [663, 660], to: [598, 692] },
  { box: [556, 581, 96, 126], from: [634, 624], to: [571, 644] },
  { box: [408, 603, 88, 93], from: [478, 620], to: [442, 642] },
  { box: [521, 671, 51, 52], from: [535, 715], to: [455, 727] },
  { box: [331, 695, 83, 89], from: [403, 703], to: [360, 722] },
  { box: [237, 805, 80, 85], from: [254, 872], to: [215, 866] },
  { box: [141, 896, 104, 92], from: [217, 919], to: [195, 896] },
  { box: [74, 972, 87, 71], from: [77, 1040], to: [52, 989] },
];

const pct = (n: number, of = SIZE) => `${(n / of) * 100}%`;

/** Pins while the page scrolls, and the scroll pulls the sword apart. Movement lives in index.css. */
export function Fireblade() {
  const ref = useScrollProgress<HTMLElement>('pin');
  return (
    <section ref={ref} className="fireblade bg-accent">
      <div className="gutter sticky top-0 grid h-svh grid-rows-[auto_1fr] items-center gap-4 overflow-clip py-16 lg:grid-cols-[2fr_3fr] lg:grid-rows-1 lg:py-8">
        <Floor />
        <div className="relative z-10">
          <h2 className="display text-5xl sm:text-7xl">Made to be printed</h2>
          <p className="mt-4 max-w-[38ch] text-lg sm:mt-6">
            Big props, split into parts that fit a printer and go back together.
          </p>
          <Button asChild className="mt-5 h-12 px-5 text-base sm:mt-8">
            <Link to="/work/$slug" params={{ slug: 'fireblade-weapon' }}>
              See the Fireblade
            </Link>
          </Button>
        </div>
        <div
          role="img"
          aria-label="Fireblade sword, separating into its printable parts"
          className="fireblade-stage @container relative aspect-square w-[min(100%,56svh)] justify-self-center lg:w-[min(100%,88svh)]"
        >
          {pieces.map(({ box: [x, y, w, h], from, to }, i) => (
            <Tinted
              key={i}
              src={`/fireblade/${i + 1}.webp`}
              color="red"
              className="fireblade-piece absolute max-w-none"
              style={
                {
                  left: pct(x),
                  top: pct(y),
                  width: pct(w),
                  height: pct(h),
                  transformOrigin: `${pct(from[0] - x, w)} ${pct(from[1] - y, h)}`,
                  '--dx': `${((to[0] - from[0]) / SIZE) * 100}cqw`,
                  '--dy': `${((to[1] - from[1]) / SIZE) * 100}cqw`,
                } as CSSProperties
              }
            />
          ))}
          <Tinted
            src="/fireblade/assembled.webp"
            color="red"
            className="fireblade-whole absolute inset-0 size-full"
          />
        </div>
      </div>
    </section>
  );
}
