import { useEffect } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, HeadContent, Link, Outlet, useRouter } from '@tanstack/react-router';
import Lenis from 'lenis';
import { Button } from '@/components/ui/button';

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: Root,
  notFoundComponent: () => <Message title="Nothing here" />,
  errorComponent: () => <Message title="That didn’t load" />,
});

function Root() {
  const router = useRouter();

  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lenis = still ? null : new Lenis({ autoRaf: true, lerp: 0.09 });

    // New pages start at the top. Leftover smooth-scroll momentum has to be dropped too, or it
    // drags the new page down to where the old one was. Back and forward keep their position.
    let action = '';
    const unlisten = router.history.subscribe((event) => {
      action = event.action.type;
    });
    const unsubscribe = router.subscribe('onRendered', ({ pathChanged, toLocation }) => {
      if (!pathChanged) return;
      lenis?.stop();
      if (action === 'PUSH') {
        // A link to a section lands just above it and glides in, instead of flying down the page.
        const section = document.getElementById(toLocation.hash);
        const top = section ? section.getBoundingClientRect().top + scrollY : 0;
        scrollTo({ top: section && !still ? top - innerHeight * 0.45 : top, behavior: 'instant' });
        section?.scrollIntoView({ behavior: still ? 'instant' : 'smooth' });
      }
      lenis?.start();
    });

    return () => {
      unlisten();
      unsubscribe();
      lenis?.destroy();
    };
  }, [router]);

  return (
    <>
      <HeadContent />
      <Outlet />
    </>
  );
}

function Message({ title }: { title: string }) {
  return (
    <main className="gutter grid min-h-svh place-content-center justify-items-center gap-6 text-center">
      <h1 className="display text-5xl">{title}</h1>
      <Button asChild className="h-11 px-5 text-base">
        <Link to="/">Back to the start</Link>
      </Button>
    </main>
  );
}
