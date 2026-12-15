import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { FilamentPicker } from '@/components/filament';
import { Floor } from '@/components/floor';
import { LiveHead } from '@/components/live-head';
import { Wordmark } from '@/components/site-header';
import { Tinted } from '@/components/tinted';
import { Button } from '@/components/ui/button';
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from '@/components/ui/carousel';
import { filament, useFilament, type Filament } from '@/lib/filament';
import {
  colorOf,
  coverOf,
  galleryQuery,
  ofKind,
  posterOf,
  titleOf,
  viewsOf,
  type Media,
  type Project,
} from '@/lib/gallery';

export const Route = createFileRoute('/work/$slug')({
  loader: async ({ context, params }) => {
    const all = await context.queryClient.ensureQueryData(galleryQuery);
    const project = all.find((p) => p.slug === params.slug);
    if (!project) throw notFound();
    const siblings = ofKind(all, project.kind);
    const at = siblings.indexOf(project);
    const previous = siblings.at(at - 1)!;
    const next = siblings[(at + 1) % siblings.length];
    return { project, previous, next };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${titleOf(loaderData.project)} by Earl Valdez` : 'Earl Valdez' }],
  }),
  component: Work,
});

/** Projects that also exist as a real-time model open on it. */
const LIVE = 'scp-67';
type View = Media | { type: 'live'; name: string };

function Work() {
  const { project, previous, next } = Route.useLoaderData();
  // Keyed so everything starts over on each project.
  return <Viewer key={project.slug} project={project} previous={previous} next={next} />;
}

function lean(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return;
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 22}deg`);
  e.currentTarget.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 30}deg`);
}

function Viewer({
  project,
  previous,
  next,
}: {
  project: Project;
  previous: Project;
  next: Project;
}) {
  const [api, setApi] = useState<CarouselApi>();
  const [index, setIndex] = useState(0);
  const color = useFilament();
  const title = titleOf(project);
  const isModel = project.kind === 'models';
  const views: View[] =
    project.slug === LIVE ? [{ type: 'live', name: 'live' }, ...project.items] : viewsOf(project);
  const many = views.length > 1;
  const paintable = (v: View) => v.type === 'live' || (v.type === 'image' && !!v.cut?.paint);
  const current = views[index];
  // Opaque pictures would hide the title behind them, so it steps aside into the top bar.
  const boxed = isModel && current.type !== 'live' && !(current.type === 'image' && current.cut);
  const start = colorOf(project);
  // Sized so the longest word always fits across the screen.
  const longest = Math.max(...title.split(/\s+/).map((word) => word.length));

  // Each model arrives in its own colour.
  useEffect(() => {
    if (start) filament.set(start);
  }, [start]);

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setIndex(api.selectedScrollSnap());
    api.on('select', onSelect);
    return () => {
      api.off('select', onSelect);
    };
  }, [api]);

  return (
    <div
      className={
        isModel ? '' : 'bg-primary text-primary-foreground [&_:focus-visible]:outline-accent'
      }
    >
      <main
        onPointerMove={lean}
        className="relative isolate flex h-svh min-h-[38rem] flex-col overflow-clip"
      >
        <Floor />
        <div className="gutter relative z-20 flex items-center justify-between gap-4 pt-3">
          <Wordmark className={boxed ? 'max-sm:invisible' : ''} />
          <span
            aria-hidden
            className={`display absolute max-sm:left-[max(5vw,1.25rem)] max-sm:max-w-44 transition-opacity duration-300 sm:left-1/2 sm:-translate-x-1/2 sm:text-3xl ${boxed ? '' : 'opacity-0'}`}
          >
            {title}
          </span>
          <Button asChild variant={isModel ? 'default' : 'secondary'} className="h-12 px-5 text-base">
            <Link to="/" hash={project.kind}>
              <ArrowLeft className="size-5" /> All {project.kind}
            </Link>
          </Button>
        </div>

        <h1
          style={isModel ? { fontSize: `min(14.5vw, ${100 / longest}vw, 15rem)` } : undefined}
          className={
            isModel
              ? `display work-title transition-opacity duration-300 ${boxed ? 'opacity-0' : ''} gutter pointer-events-none absolute inset-x-0 top-24 text-center uppercase`
              : 'display gutter pt-4 text-4xl sm:text-6xl'
          }
        >
          {title}
        </h1>

        <Carousel
          setApi={setApi}
          opts={{ loop: many, watchDrag: (_, e) => many && !(e.target as Element).closest('[data-live]') }}
          className="relative z-10 min-h-0 flex-1 *:data-[slot=carousel-content]:h-full"
          aria-label={`${title} gallery`}
        >
          <CarouselContent className="h-full">
            {views.map((view, i) => (
              <CarouselItem key={i} className="grid h-full min-h-0 place-items-center py-3">
                <Slide
                  view={view}
                  active={i === index}
                  color={color}
                  label={many ? `${title}, view ${i + 1}` : title}
                  poster={posterOf(project)}
                />
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>

        {(many || paintable(current)) && (
          <div className="gutter relative z-20 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pb-6">
            <div className="order-last flex w-full gap-1.5 overflow-x-auto p-1 [scrollbar-color:currentColor_transparent] [scrollbar-width:thin] lg:order-none lg:w-auto lg:flex-1">
              {many &&
                views.map((view, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Show view ${i + 1}`}
                    aria-current={i === index}
                    onClick={() => api?.scrollTo(i)}
                    className="grid size-14 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-md transition-colors hover:bg-white/25 aria-[current=true]:bg-primary aria-[current=true]:text-primary-foreground"
                  >
                    <Thumb view={view} color={color} />
                  </button>
                ))}
            </div>
            {views.some(paintable) && (
              <FilamentPicker className={paintable(current) ? '' : 'invisible'} />
            )}
            {many && (
              <div className="flex gap-2">
                <Button
                  variant={isModel ? 'default' : 'secondary'}
                  className="size-13 rounded-full"
                  aria-label="Previous view"
                  onClick={() => api?.scrollPrev()}
                >
                  <ArrowLeft className="size-5" />
                </Button>
                <Button
                  variant={isModel ? 'default' : 'secondary'}
                  className="size-13 rounded-full"
                  aria-label="Next view"
                  onClick={() => api?.scrollNext()}
                >
                  <ArrowRight className="size-5" />
                </Button>
              </div>
            )}
          </div>
        )}
      </main>
      <nav aria-label="More projects" className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Neighbour project={next} className="bg-accent text-accent-foreground lg:order-last" next />
        <Neighbour project={previous} className="bg-card text-card-foreground" />
      </nav>
    </div>
  );
}

function Neighbour({
  project,
  className,
  next = false,
}: {
  project: Project;
  className: string;
  next?: boolean;
}) {
  const { cover } = coverOf(project);
  const image = posterOf(project) ?? cover?.large;
  const own = colorOf(project);
  // Yellow would vanish on the yellow panel, and clay on the grey one.
  const color = next && own === 'yellow' ? 'red' : !next && own === 'clay' ? 'orange' : own;
  return (
    <Link
      to="/work/$slug"
      params={{ slug: project.slug }}
      className={`gutter group flex items-center justify-between gap-5 overflow-clip py-8 outline-offset-[-6px]! lg:min-h-[46svh] ${className}`}
    >
      <span className={next ? '' : 'lg:self-end'}>
        <span className="flex items-center gap-2 text-lg font-semibold">
          {next ? (
            <>
              Next <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />
            </>
          ) : (
            <>
              <ArrowLeft className="size-5 transition-transform group-hover:-translate-x-1" /> Previous
            </>
          )}
        </span>
        <span
          className={`display mt-2 block ${next ? 'text-[clamp(2.25rem,5.6vw,6.5rem)]' : 'text-[clamp(1.75rem,2.6vw,3rem)]'}`}
        >
          {titleOf(project)}
        </span>
      </span>
      <span
        className={`shrink-0 transition-transform duration-500 ease-out group-hover:scale-110 group-hover:-rotate-6 ${next ? 'w-[min(36vw,24rem)] lg:w-[21vw]' : 'w-[24vw] lg:w-[10vw]'}`}
      >
        {cover?.cut ? (
          <Tinted
            src={cover.cut.src}
            color={cover.cut.paint ? color : undefined}
            className="w-full"
          />
        ) : (
          image && <img src={image} alt="" className="w-full rounded-lg" />
        )}
      </span>
    </Link>
  );
}

function Thumb({ view, color }: { view: View; color: Filament }) {
  if (view.type === 'live') return <span className="font-bold">3D</span>;
  if (view.type === 'video') {
    return (
      <video
        src={`${view.src}#t=0.1`}
        preload="metadata"
        muted
        playsInline
        tabIndex={-1}
        className="size-full rounded-md object-cover"
      />
    );
  }
  return view.cut ? (
    <Tinted
      src={view.cut.src}
      color={view.cut.paint ? color : undefined}
      className="size-full object-contain"
    />
  ) : (
    <img src={view.small} alt="" className="size-full rounded-md object-cover" />
  );
}

interface SlideProps {
  view: View;
  active: boolean;
  color: Filament;
  label: string;
  poster?: string;
}

function Slide({ view, active, color, label, poster }: SlideProps) {
  const pop = active ? 'pop' : '';
  if (view.type === 'live') {
    return (
      <div data-live className="size-full">
        {active && <LiveHead label={label} />}
      </div>
    );
  }
  if (view.type === 'image') {
    return view.cut ? (
      <div role="img" aria-label={label} className={`size-full min-h-0 ${pop}`}>
        <Tinted
          src={view.cut.src}
          color={view.cut.paint ? color : undefined}
          className="tilt size-full object-contain"
        />
      </div>
    ) : (
      <img
        src={view.large}
        alt={label}
        draggable={false}
        className={`max-h-full min-h-0 max-w-full rounded-lg object-contain ${pop}`}
      />
    );
  }
  // Short turntables loop on their own; a video with a poster waits for play.
  if (poster) {
    return (
      <video
        src={view.src}
        poster={poster}
        aria-label={label}
        controls
        playsInline
        preload="none"
        className="aspect-video max-h-full min-h-0 max-w-full rounded-lg"
      />
    );
  }
  return <Turntable src={view.src} active={active} label={label} className={pop} />;
}

function Turntable({
  src,
  active,
  label,
  className,
}: {
  src: string;
  active: boolean;
  label: string;
  className: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (active && !still) ref.current?.play().catch(() => {});
    else ref.current?.pause();
  }, [active]);
  return (
    <video
      ref={ref}
      src={src}
      aria-label={label}
      loop
      muted
      playsInline
      controls
      preload="metadata"
      className={`aspect-square max-h-full min-h-0 max-w-full rounded-2xl ${className}`}
    />
  );
}
