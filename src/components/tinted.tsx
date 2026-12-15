import { useEffect, useRef, type CSSProperties } from 'react';
import { paintTinted, type Filament } from '@/lib/filament';

interface Props {
  src: string;
  color?: Filament;
  className?: string;
  style?: CSSProperties;
}

/** A clay render painted in a filament colour. Painted once, so it costs nothing to animate. */
export function Tinted({ src, color, className, style }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    // Like loading="lazy": wait until it is close to the screen.
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        void paintTinted(canvas, src, color);
      },
      { rootMargin: '800px' },
    );
    near.observe(canvas);
    return () => near.disconnect();
  }, [src, color]);
  return <canvas ref={ref} aria-hidden className={className} style={style} />;
}
