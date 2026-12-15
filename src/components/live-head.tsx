import { useEffect, useRef } from 'react';

/** The SCP 67 sculpt in real time, centred. Drag to spin it. */
export function LiveHead({ label }: { label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    import('@/lib/head-scene')
      .then(({ mountHead }) => {
        if (gone || !canvas.current) return;
        stop = mountHead(canvas.current, {
          centred: true,
          progress: () => 0,
          onReady: () => canvas.current?.classList.add('is-ready'),
        });
      })
      .catch((error) => console.error('3D is unavailable', error));
    return () => {
      gone = true;
      stop?.();
    };
  }, []);

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={`${label}, live 3D`}
      className="hero-head size-full cursor-grab touch-pan-y active:cursor-grabbing"
    />
  );
}
