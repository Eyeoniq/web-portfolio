// Scans public/pics and writes public/gen: resized WebP images plus gallery.json.
// To add work, drop a folder into public/pics/models (or a file/folder into
// public/pics/renders) and restart the dev server or redeploy.
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const PICS = 'public/pics';
const GEN = 'public/gen';
const SIZES = [640, 1600];
const BLUE = [102, 169, 201];
const IMAGE = /\.(png|jpe?g|webp|gif)$/i;
const VIDEO = /\.(mp4|webm|mov)$/i;

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const byName = (a, b) => a.name.localeCompare(b.name, 'en', { numeric: true });
const urlOf = (file) => '/' + path.relative('public', file).split(path.sep).map(encodeURIComponent).join('/');
const exists = (file) => fs.access(file).then(() => true, () => false);

/**
 * Makes a transparent version of renders on a plain backdrop, so they can float on the page.
 *
 * - Clay renders sit on Blender's flat blue. Grey over a known blue means coverage can be read
 *   straight from (blue - red), and the result can be painted in a filament colour.
 * - Finished renders on one flat colour are cut by flooding in from the edges.
 *
 * Anything else (studio lighting, a reference photo in the corner) returns null and stays as it is.
 */
async function cutout(buffer, hash) {
  const { data, info } = await sharp(buffer)
    .resize({ width: 1000, withoutEnlargement: true })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const at = (p) => [data[p * 3], data[p * 3 + 1], data[p * 3 + 2]];
  const near = (p, color, limit) => color.every((v, c) => Math.abs(data[p * 3 + c] - v) < limit);
  const corners = [0, w - 1, (h - 1) * w, h * w - 1];
  const backdrop = at(0);
  const clay = corners.every((p) => near(p, BLUE, 5));
  const flat = !clay && w === h && Math.min(...backdrop) > 60 && corners.every((p) => near(p, backdrop, 5));
  if (!clay && !flat) return null;

  const file = path.join(GEN, `${hash}-cut.webp`);
  const result = { src: urlOf(file), paint: clay };
  if (await exists(file)) return result;

  const out = Buffer.alloc(w * h * 4);
  if (clay) {
    for (let i = 0; i < w * h; i++) {
      const red = data[i * 3];
      const raw = 1 - (data[i * 3 + 2] - red) / (BLUE[2] - BLUE[0]);
      const alpha = Math.min(Math.max((raw - 0.06) / 0.88, 0), 1);
      const grey = alpha > 0.02 ? Math.min(Math.max((red - (1 - alpha) * BLUE[0]) / alpha, 0), 255) : 0;
      out.fill(grey, i * 4, i * 4 + 3);
      out[i * 4 + 3] = alpha * 255;
    }
  } else {
    const empty = new Uint8Array(w * h);
    const queue = [];
    const visit = (p) => {
      if (empty[p] || !near(p, backdrop, 9)) return;
      empty[p] = 1;
      queue.push(p);
    };
    for (let x = 0; x < w; x++) [x, (h - 1) * w + x].forEach(visit);
    for (let y = 0; y < h; y++) [y * w, y * w + w - 1].forEach(visit);
    while (queue.length) {
      const p = queue.pop();
      if (p % w > 0) visit(p - 1);
      if (p % w < w - 1) visit(p + 1);
      if (p >= w) visit(p - w);
      if (p < w * (h - 1)) visit(p + w);
    }
    for (let i = 0; i < w * h; i++) {
      // Soften the edge by how many neighbours are empty.
      let gaps = 0;
      for (const step of [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]) gaps += empty[i + step] ?? 0;
      data.copy(out, i * 4, i * 3, i * 3 + 3);
      out[i * 4 + 3] = empty[i] ? 0 : 255 * (1 - gaps / 9);
    }
  }
  await sharp(out, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 86 }).toFile(file);
  return result;
}

async function media(file) {
  const name = path.parse(file).name;
  if (VIDEO.test(file)) return { type: 'video', name, src: urlOf(file) };

  const buffer = await fs.readFile(file);
  const hash = createHash('sha1').update(buffer).digest('hex').slice(0, 12);
  const { width, height } = await sharp(buffer).metadata();
  const [small, large] = await Promise.all(
    SIZES.map(async (size) => {
      const out = path.join(GEN, `${hash}-${size}.webp`);
      if (!(await exists(out))) {
        await sharp(buffer)
          .resize({ width: size, withoutEnlargement: true })
          .webp({ quality: 88 })
          .toFile(out);
      }
      return urlOf(out);
    }),
  );
  return { type: 'image', name, small, large, cut: await cutout(buffer, hash), width, height };
}

async function project(kind, name, files) {
  const items = [];
  for (const file of files) items.push(await media(file));
  return { slug: slugify(name), kind, name, items };
}

async function scan(kind) {
  const root = path.join(PICS, kind);
  const projects = [];
  for (const entry of (await fs.readdir(root, { withFileTypes: true })).sort(byName)) {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) {
      const files = (await fs.readdir(full, { withFileTypes: true }))
        .filter((f) => f.isFile() && (IMAGE.test(f.name) || VIDEO.test(f.name)))
        .sort(byName)
        .map((f) => path.join(full, f.name));
      if (files.length) projects.push(await project(kind, entry.name, files));
    } else if (IMAGE.test(entry.name) || VIDEO.test(entry.name)) {
      projects.push(await project(kind, path.parse(entry.name).name, [full]));
    }
  }
  return projects;
}

await fs.mkdir(GEN, { recursive: true });
const gallery = [...(await scan('models')), ...(await scan('renders'))];
await fs.writeFile(path.join(GEN, 'gallery.json'), JSON.stringify(gallery));
console.log(`gallery: ${gallery.length} projects`);
