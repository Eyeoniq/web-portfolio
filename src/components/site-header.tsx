import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowUpRight } from 'lucide-react';
import { STORE } from '@/lib/links';

const sections = ['renders', 'models', 'about'] as const;

/** Earl's name as a small stacked logo, in the lettering of the hero. */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <Link to="/" aria-label="Earl Valdez, home" className={`display block text-lg uppercase ${className}`}>
      <span className="block">Earl</span>
      <span className="block">Valdez</span>
    </Link>
  );
}

/** Floats over the whole page. The logo waits until the giant name in the hero has gone. */
export function SiteHeader() {
  const [past, setPast] = useState(false);
  const [current, setCurrent] = useState('');

  useEffect(() => {
    const update = () => {
      setPast(scrollY > innerHeight * 0.7);
      const middle = innerHeight / 2;
      setCurrent(
        sections.find((id) => {
          const r = document.getElementById(id)?.getBoundingClientRect();
          return r && r.top <= middle && r.bottom > middle;
        }) ?? '',
      );
    };
    update();
    addEventListener('scroll', update, { passive: true });
    return () => removeEventListener('scroll', update);
  }, []);

  return (
    <header className="gutter pointer-events-none fixed inset-x-0 top-3 z-40 flex items-center justify-between gap-2 text-primary-foreground *:pointer-events-auto [&_:focus-visible]:outline-accent">
      <Wordmark
        className={`rounded-lg bg-primary px-3 py-2.5 text-base transition-[opacity,translate,visibility] duration-500 ease-out ${past ? '' : 'invisible -translate-x-6 opacity-0'}`}
      />
      <nav
        aria-label="Main"
        className="flex items-center gap-0.5 rounded-lg bg-primary p-1.5 font-medium sm:gap-1"
      >
        {sections.map((id) => (
          <Link
            key={id}
            to="/"
            hash={id}
            activeOptions={{ includeHash: true }}
            data-current={current === id || undefined}
            className="rounded-md px-2 py-2 capitalize max-[389px]:px-1.5 max-[389px]:text-sm transition-colors hover:bg-white/15 data-current:bg-accent data-current:text-accent-foreground sm:px-4"
          >
            {id}
          </Link>
        ))}
        <a
          href={STORE}
          target="_blank"
          rel="noreferrer"
          className="ml-1 hidden items-center gap-1 border-l border-white/25 py-2 pr-3 pl-4 underline-offset-4 hover:underline sm:flex"
        >
          Store <ArrowUpRight className="size-4" />
        </a>
      </nav>
    </header>
  );
}
