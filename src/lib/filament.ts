import { useSyncExternalStore } from 'react';

export const filaments = {
  orange: '#ff5a2a',
  yellow: '#f5c921',
  red: '#e8293f',
  mint: '#38d6ac',
  violet: '#8f63ff',
  clay: '#dfe1e1',
} as const;

export type Filament = keyof typeof filaments;

let current: Filament = 'orange';
const listeners = new Set<() => void>();

/** The colour loaded in the live 3D models. Shared, so the hero and the printer always match. */
export const filament = {
  get: () => current,
  set(next: Filament) {
    current = next;
    listeners.forEach((fn) => fn());
  },
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};

export const useFilament = () => useSyncExternalStore(filament.subscribe, filament.get);

/** Draws a transparent clay render onto a canvas, multiplied by a filament colour. */
export async function paintTinted(
  canvas: HTMLCanvasElement,
  src: string,
  color?: Filament,
  maxWidth = Infinity,
) {
  const image = new Image();
  image.src = src;
  try {
    await image.decode();
  } catch {
    return;
  }
  const shrink = Math.min(1, maxWidth / image.naturalWidth);
  const w = Math.round(image.naturalWidth * shrink);
  const h = Math.round(image.naturalHeight * shrink);
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0, w, h);
  if (!color || color === 'clay') return;
  // The clay is mid-grey, so lift it first or every colour comes out muddy.
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.28;
  ctx.drawImage(image, 0, 0, w, h);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = filaments[color];
  ctx.fillRect(0, 0, w, h);
  // Multiply also fills the empty area; cut back to the object's outline.
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(image, 0, 0, w, h);
}
