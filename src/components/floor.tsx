import { useEffect, useRef } from 'react';

const CELL = 0.34;
const FAR = 15;

/**
 * The floor grid of Blender's viewport, in the surrounding text colour with its red and green axes.
 * Scrolling glides over it; `speed` 0 keeps it still. The parent needs its own stacking context.
 */
export function Floor({ speed = 1, className = 'h-[44%]' }: { speed?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const still = !speed || matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0;
    let H = 0;

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      const fade = (color: string, strength: number) => {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0.05, 'transparent');
        g.addColorStop(1, color);
        ctx.strokeStyle = g;
        ctx.globalAlpha = strength;
      };
      const ink = getComputedStyle(canvas).color;
      const line = (x1: number, y1: number, x2: number, y2: number) => {
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      };

      // A point at depth z sits at H / z, so z = 1 is the bottom edge and the top is the horizon.
      const moved = still ? 0 : (scrollY * speed) / 420;
      const first = Math.ceil(moved / CELL);
      let axis = 0;
      ctx.lineWidth = 1;
      ctx.beginPath();
      fade(ink, 0.3);
      for (let k = first; ; k++) {
        const z = 1 + k * CELL - moved;
        if (z > FAR) break;
        if (k % 14 === 5) axis ||= H / z;
        else line(0, H / z, W, H / z);
      }
      const gap = CELL * H;
      const count = Math.ceil(((W / 2) * 8) / gap);
      for (let i = 1; i <= count; i++) {
        line(W / 2, 0, W / 2 + i * gap, H);
        line(W / 2, 0, W / 2 - i * gap, H);
      }
      ctx.stroke();

      ctx.lineWidth = 2;
      ctx.beginPath();
      fade('#e8293f', 0.9);
      if (axis) line(0, axis, W, axis);
      ctx.stroke();
      ctx.beginPath();
      fade('#2fae5d', 0.9);
      line(W / 2, 0, W / 2, H);
      ctx.stroke();
    };

    const resize = new ResizeObserver(() => {
      const scale = Math.min(devicePixelRatio, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = W * scale;
      canvas.height = H * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      draw();
    });
    resize.observe(canvas);

    const seen = new IntersectionObserver(([entry]) => {
      removeEventListener('scroll', draw);
      if (!entry.isIntersecting || still) return;
      draw();
      addEventListener('scroll', draw, { passive: true });
    });
    seen.observe(canvas);

    return () => {
      resize.disconnect();
      seen.disconnect();
      removeEventListener('scroll', draw);
    };
  }, [speed]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={`pointer-events-none absolute inset-x-0 bottom-0 -z-10 w-full ${className}`}
    />
  );
}
