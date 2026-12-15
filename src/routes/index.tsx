import type { CSSProperties, PointerEvent } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowUpRight, Play } from 'lucide-react';
import { Fireblade } from '@/components/fireblade';
import { Hero } from '@/components/hero';
import { PlaygroundFooter } from '@/components/playground-footer';
import { Printer } from '@/components/printer';
import { SiteHeader } from '@/components/site-header';
import { Tinted } from '@/components/tinted';
import type { Filament } from '@/lib/filament';
import {
  colorOf,
  coverOf,
  galleryQuery,
  isLarge,
  ofKind,
  posterOf,
  titleOf,
  type Image,
  type Project,
} from '@/lib/gallery';
import { STORE } from '@/lib/links';

export const Route = createFileRoute('/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(galleryQuery),
  head: () => ({
    meta: [
      { title: 'Earl Valdez, 3D artist' },
      {
        name: 'description',
        content: 'Earl Valdez makes hard-surface models, cosplay props and product animation.',
      },
    ],
  }),
  component: Home,
});

function Home() {
  const { data } = useSuspenseQuery(galleryQuery);
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <Renders projects={ofKind(data, 'renders')} />
        <Models projects={ofKind(data, 'models')} />
        <Printer />
        <Fireblade />
        <About />
      </main>
      <PlaygroundFooter />
    </>
  );
}

function Models({ projects }: { projects: Project[] }) {
  return (
    <section id="models" className="graph gutter py-20 sm:py-28">
      <h2 className="display text-5xl sm:text-7xl">Models</h2>
      <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
        {projects.map((p) => (
          <li key={p.slug} className={isLarge(p) ? 'col-span-2 lg:row-span-2' : ''}>
            <ModelCard project={p} />
          </li>
        ))}
        <li>
          <a
            href={STORE}
            target="_blank"
            rel="noreferrer"
            className="display flex aspect-square flex-col justify-between rounded-lg bg-primary p-4 text-2xl text-primary-foreground transition-colors hover:bg-accent hover:text-accent-foreground sm:p-6 sm:text-4xl"
          >
            <ArrowUpRight className="size-8 self-end sm:size-12" />
            More on Cults3D
          </a>
        </li>
      </ul>
    </section>
  );
}

// Cards lean toward the cursor.
function tilt(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return;
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 26}deg`);
  e.currentTarget.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 26}deg`);
}

function untilt(e: PointerEvent<HTMLElement>) {
  e.currentTarget.style.setProperty('--rx', '0deg');
  e.currentTarget.style.setProperty('--ry', '0deg');
}

function Picture({ media, color, className }: { media: Image; color?: Filament; className: string }) {
  const layer = `absolute inset-0 size-full rounded-lg object-cover transition-opacity duration-300 ${className}`;
  return media.cut ? (
    <Tinted src={media.cut.src} color={media.cut.paint ? color : undefined} className={layer} />
  ) : (
    <img src={media.large} alt="" loading="lazy" className={layer} />
  );
}

function ModelCard({ project }: { project: Project }) {
  const { cover, hover } = coverOf(project);
  return (
    <Link to="/work/$slug" params={{ slug: project.slug }} className="group block">
      <div className="float-in">
        <div className="tilt relative aspect-square" onPointerMove={tilt} onPointerLeave={untilt}>
          {cover && (
            <Picture
              media={cover}
              color={colorOf(project)}
              className={hover ? 'group-hover:opacity-0 group-focus-visible:opacity-0' : ''}
            />
          )}
          {hover && (
            <Picture
              media={hover}
              color={colorOf(project)}
              className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
            />
          )}
        </div>
      </div>
      <h3 className="mt-3 text-lg leading-tight font-semibold underline-offset-4 group-hover:underline">
        {titleOf(project)}
      </h3>
    </Link>
  );
}

function Renders({ projects }: { projects: Project[] }) {
  return (
    <section id="renders" className="graph gutter bg-primary py-20 text-primary-foreground sm:py-28">
      <h2 className="display text-5xl sm:text-7xl">Renders</h2>
      <ul className="mt-10 grid gap-x-5 gap-y-10 sm:grid-cols-2">
        {projects.map((p, i) => {
          const image = posterOf(p) ?? coverOf(p).cover?.large;
          const first = i === 0;
          return (
            <li key={p.slug} className={first ? 'sm:col-span-2' : ''}>
              <Link
                to="/work/$slug"
                params={{ slug: p.slug }}
                className="group block focus-visible:outline-accent"
              >
                <div
                  className={`open-up relative aspect-video overflow-hidden rounded-lg bg-white/10 ${first ? 'lg:aspect-[21/9]' : ''}`}
                >
                  {image && (
                    <img
                      src={image}
                      alt=""
                      loading="lazy"
                      className="drift size-full object-cover"
                    />
                  )}
                  {p.items[0].type === 'video' && (
                    <span className="absolute bottom-4 left-4 grid size-14 place-items-center rounded-full bg-accent text-accent-foreground">
                      <Play className="size-6 fill-current" />
                    </span>
                  )}
                </div>
                <h3 className="mt-3 text-lg font-semibold underline-offset-4 group-hover:underline">
                  {titleOf(p)}
                </h3>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const background = [
  { when: '2024 to now', what: 'Freelance 3D artist', note: 'Cosplay props and product animation' },
  {
    when: 'Summer 2024',
    what: 'Baguio City Hall',
    note: 'On-the-job training: vintage sceneries in 3D, and looking after the 3D printers',
  },
  { when: 'Graduate', what: 'Saint Louis University', note: 'Mechatronics engineer' },
];

function About() {
  return (
    <section id="about" className="about relative grid overflow-x-clip bg-card lg:grid-cols-2">
      <div aria-hidden className="strips pointer-events-none absolute inset-0 z-10">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} style={{ '--i': i } as CSSProperties} />
        ))}
      </div>
      <div className="aspect-square overflow-clip lg:aspect-auto lg:min-h-svh">
        <img
          src="/avatar.webp"
          alt="Earl Valdez"
          loading="lazy"
          className="drift size-full object-cover"
        />
      </div>
      <div className="gutter flex flex-col justify-center py-16">
        <h2 className="slide-in display text-5xl sm:text-7xl">
          <span className="block">Part artist,</span> <span className="block">part engineer</span>
        </h2>
        <p className="slide-in mt-6 max-w-[46ch] text-lg">
          I model hard-surface props in Blender and get them ready to print, with a background in
          electronics, robotics and mechanical design.
        </p>
        <dl className="mt-10 border-t-2 border-border">
          {background.map((job) => (
            <div
              key={job.what}
              className="slide-in grid gap-x-6 border-b border-border/25 py-4 sm:grid-cols-[8rem_1fr]"
            >
              <dt>{job.when}</dt>
              <dd>
                <strong className="block text-lg font-semibold">{job.what}</strong>
                {job.note}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
