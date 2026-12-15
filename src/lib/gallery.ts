import { queryOptions } from '@tanstack/react-query';
import type { Filament } from './filament';

export type Media =
  | {
      type: 'image';
      name: string;
      small: string;
      large: string;
      /** Transparent version. `paint` means it is plain clay and can take a filament colour. */
      cut: { src: string; paint: boolean } | null;
      width: number;
      height: number;
    }
  | { type: 'video'; name: string; src: string };

export type Image = Extract<Media, { type: 'image' }>;

export interface Project {
  slug: string;
  kind: 'models' | 'renders';
  name: string;
  items: Media[];
}

export const galleryQuery = queryOptions({
  queryKey: ['gallery'],
  queryFn: async (): Promise<Project[]> => {
    const res = await fetch('/gen/gallery.json');
    if (!res.ok) throw new Error(`Gallery failed to load (${res.status})`);
    return res.json();
  },
  staleTime: Infinity,
});

interface Override {
  title?: string;
  /** File names without the extension. */
  cover?: string;
  hover?: string;
  poster?: string;
  large?: boolean;
  order?: number;
  color?: Filament;
}

/** Optional polish per project. Anything not listed here still shows up with sensible defaults. */
const overrides: Record<string, Override> = {
  'nod-krai-robots': { color: 'yellow', cover: '2', hover: '8', large: true, order: 1 },
  'thunderblitz-weapon': { color: 'red', cover: '6', hover: '8', order: 2 },
  'valorant-champions': { color: 'clay', cover: '3', hover: '6', order: 3 },
  'kuuhvaki-container': { color: 'violet', cover: '1', hover: '7', order: 4 },
  'the-conjuring-mirror': { color: 'orange', cover: '1', hover: '3', order: 5 },
  'fireblade-weapon': { color: 'red', cover: '4', hover: '6', order: 6 },
  'evermoon-frost-seal': { color: 'mint', cover: '5', hover: 'thumb', order: 7 },
  'scp-67': { cover: '3', hover: '1', order: 8 },
  'daily1-3': { title: 'Airship', order: 1 },
  'set-designs': { title: 'Set designs', order: 2 },
  cathedral: { title: 'Cathedral', order: 3 },
  river: { title: 'River', order: 4 },
  box: { title: 'Box animation', poster: '/box-poster.webp', order: 5 },
};

export const titleOf = (p: Project) => overrides[p.slug]?.title ?? p.name;
export const isLarge = (p: Project) => overrides[p.slug]?.large ?? false;
export const colorOf = (p: Project) => overrides[p.slug]?.color;
export const posterOf = (p: Project) => overrides[p.slug]?.poster;

export function coverOf(p: Project) {
  const images = p.items.filter((i) => i.type === 'image');
  const named = (name?: string) => images.find((i) => i.name === name);
  const o = overrides[p.slug];
  return {
    cover: named(o?.cover) ?? named('thumb') ?? images[0],
    hover: named(o?.hover),
  };
}

/** A project's views, starting with the one it is introduced by. */
export function viewsOf(p: Project) {
  const { cover } = coverOf(p);
  return cover ? [cover, ...p.items.filter((i) => i !== cover)] : p.items;
}

export const ofKind = (projects: Project[], kind: Project['kind']) =>
  projects
    .filter((p) => p.kind === kind)
    .sort((a, b) => (overrides[a.slug]?.order ?? 99) - (overrides[b.slug]?.order ?? 99));
