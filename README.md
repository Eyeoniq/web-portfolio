# Earl Valdez portfolio

Vite, React, TanStack Router, TanStack Query, Tailwind and shadcn/ui.

```bash
npm install
npm run dev
```

## Adding work

- **Model:** add a folder of images and videos to `public/pics/models`.
- **Render:** add a file or a folder to `public/pics/renders`.

Restart the dev server, or push, and it appears on the site with its own page. Covers, titles and
order can be adjusted in `src/lib/gallery.ts`.

Clay renders on Blender's default blue are cut out automatically, so they can float on the page and
take a filament colour. Set that colour in the same file.

`npm run dev` and `npm run build` both run `scripts/build-gallery.mjs` first, which makes the
resized images in `public/gen` (not committed).

## Deploying

`vercel.json` sets the framework to Vite, so no dashboard changes are needed.
