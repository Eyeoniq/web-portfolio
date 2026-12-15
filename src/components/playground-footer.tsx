import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Bomb, Infinity as Gauntlet, Plus } from 'lucide-react';
import { Floor } from '@/components/floor';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { EMAIL, STORE } from '@/lib/links';
import type { Settings, startToys } from '@/lib/toy-physics';

const start: Settings = { gravity: 1, bounce: 0.4, wind: 0, size: 1 };

const controls: { key: keyof Settings; label: string; min: number; max: number }[] = [
  { key: 'gravity', label: 'Gravity', min: -1, max: 2 },
  { key: 'bounce', label: 'Bounce', min: 0, max: 1 },
  { key: 'wind', label: 'Wind', min: -1, max: 1 },
  { key: 'size', label: 'Size', min: 0.5, max: 1.6 },
];

/** Contact details you can drop Earl's models on. `data-solid` marks what they collide with. */
export function PlaygroundFooter() {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const toys = useRef<ReturnType<typeof startToys>>(null);
  const [settings, setSettings] = useState(start);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let gone = false;
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        import('@/lib/toy-physics')
          .then(async ({ startToys }) => {
            await document.fonts.ready;
            if (!gone) toys.current = startToys(stage.current!, root.current!, start);
          })
          .catch((error) => console.error('The playground failed to load', error));
      },
      { threshold: 0.35 },
    );
    near.observe(root.current!);
    return () => {
      gone = true;
      near.disconnect();
      toys.current?.stop();
      toys.current = null;
    };
  }, []);

  const change = (key: keyof Settings, value: number) => {
    setSettings((s) => ({ ...s, [key]: value }));
    toys.current?.set({ [key]: value });
  };

  return (
    <footer
      ref={root}
      className="gutter relative isolate flex min-h-svh flex-col justify-between gap-[38svh] overflow-clip select-none pt-28 pb-8 sm:pt-36 lg:gap-16"
    >
      <Floor className="h-[min(44%,30rem)]" />
      <div ref={stage} aria-hidden className="pointer-events-none absolute inset-0 overflow-clip" />

      <div>
        <h2 data-solid="text" className="display max-w-[6.6em] text-[clamp(3rem,10vw,10rem)]">
          Let’s build something
        </h2>
        <div className="relative z-10 mt-8 flex w-fit flex-wrap gap-3">
          <Button asChild data-solid="box" className="h-14 px-5 text-base sm:px-7 sm:text-lg">
            <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
          </Button>
          <Button
            asChild
            data-solid="box"
            variant="secondary"
            className="h-14 px-5 text-base sm:px-7 sm:text-lg"
          >
            <a href={STORE} target="_blank" rel="noreferrer">
              Cults3D store <ArrowUpRight />
            </a>
          </Button>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-6 sm:flex-row sm:items-end sm:justify-between">
        <p data-solid="box" className="self-start leading-none sm:self-end">
          © {new Date().getFullYear()} Earl Ernesto Valdez
        </p>
        <div
          data-solid="box"
          role="group"
          aria-label="Playground controls"
          className="relative z-10 w-full rounded-xl bg-primary p-5 text-primary-foreground motion-reduce:hidden sm:w-80 [&_:focus-visible]:outline-accent"
        >
          {controls.map(({ key, label, min, max }) => (
            <div key={key} className="grid grid-cols-[4.5rem_1fr] items-center gap-3">
              <span className="font-medium">{label}</span>
              <Slider
                aria-label={label}
                min={min}
                max={max}
                step={0.05}
                value={[settings[key]]}
                onValueChange={([value]) => change(key, value)}
                className="py-3 **:data-[slot=slider-range]:bg-accent **:data-[slot=slider-thumb]:size-5 **:data-[slot=slider-thumb]:border-0 **:data-[slot=slider-thumb]:bg-accent **:data-[slot=slider-track]:bg-white/25"
              />
            </div>
          ))}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button
              className="h-11 bg-accent text-base text-accent-foreground hover:bg-accent/85"
              onClick={() => toys.current?.explode()}
            >
              <Bomb /> Explode
            </Button>
            <Button
              className="h-11 bg-[#8f63ff] text-base text-primary hover:bg-[#8f63ff]/85"
              onClick={() => toys.current?.snap()}
            >
              <Gauntlet /> Snap
            </Button>
            <Button
              variant="secondary"
              className="col-span-2 h-11 text-base"
              onClick={() => toys.current?.add()}
            >
              <Plus /> Add one
            </Button>
          </div>
        </div>
      </div>
    </footer>
  );
}
