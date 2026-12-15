import Matter from 'matter-js';
import { filaments, paintTinted, type Filament } from './filament';

const { Bodies, Body, Composite, Constraint, Engine, Query } = Matter;

/** `size` is width relative to the stage; `body` trims the hitbox to the visible object. */
interface Toy {
  src: string;
  color?: Filament;
  ratio: number;
  size: number;
  body: 'circle' | [number, number];
}

const toys: Toy[] = [
  { src: 'thunderblitz', color: 'red', ratio: 312 / 620, size: 0.2, body: [0.94, 0.62] },
  { src: 'trophy', ratio: 872 / 420, size: 0.09, body: [0.7, 0.98] },
  { src: 'robot', color: 'yellow', ratio: 397 / 620, size: 0.17, body: [0.62, 0.9] },
  { src: 'container', color: 'violet', ratio: 728 / 380, size: 0.075, body: [0.9, 0.98] },
  { src: 'seal', color: 'mint', ratio: 411 / 360, size: 0.08, body: 'circle' },
  { src: 'fireblade', color: 'orange', ratio: 187 / 800, size: 0.28, body: [0.96, 0.45] },
  { src: 'mirror', color: 'clay', ratio: 880 / 380, size: 0.075, body: [0.92, 0.98] },
  { src: 'seal', color: 'orange', ratio: 411 / 360, size: 0.06, body: 'circle' },
];

/** Far more than fit on screen; only there so a stuck key can't freeze the tab. */
const MAX_TOYS = 200;
const STEP = 1000 / 120;
const MAX_SPEED = 44;
/** Steps the models are pulled together for before they blow. */
const FUSE = 34;

export interface Settings {
  gravity: number;
  bounce: number;
  wind: number;
  size: number;
}

/**
 * Drops Earl's models into `stage`. Anything in `root` marked `data-solid` is something to land on:
 * "box" uses the element's edges, "text" gives every letter its own hitbox.
 */
export function startToys(stage: HTMLElement, root: HTMLElement, initial: Settings) {
  const engine = Engine.create();
  const settings = { ...initial };
  let W = stage.clientWidth;
  let H = stage.clientHeight;
  const unit = Math.max(Math.min(W, 1500), 720);

  // On phones the heading spans the screen, so it would hold everything up.
  const roomy = () => W >= 768;

  interface Item {
    body: Matter.Body;
    el: HTMLCanvasElement;
    w: number;
    h: number;
    /** Set once it has dropped into view; from then on the top edge is solid too. */
    inside: boolean;
  }
  const items: Item[] = [];
  let next = 0;

  const add = (y?: number) => {
    if (items.length >= MAX_TOYS) return;
    const toy = toys[next % toys.length];
    const n = next++;
    const w = toy.size * unit;
    const h = w * toy.ratio;
    // Mostly to the right of the heading, where there is a clear way down.
    const x = W * (roomy() ? 0.64 + ((n * 0.29) % 0.3) : 0.15 + ((n * 0.37) % 0.7));
    const options = {
      restitution: settings.bounce,
      friction: 0.12,
      frictionAir: 0.008,
      angle: n % 2 ? 0.6 : -0.6,
    };
    const body =
      toy.body === 'circle'
        ? Bodies.circle(x, y ?? -h, (w + h) / 4, options)
        : Bodies.rectangle(x, y ?? -h, w * toy.body[0], h * toy.body[1], {
            ...options,
            chamfer: { radius: 8 },
          });
    if (settings.size !== 1) Body.scale(body, settings.size, settings.size);

    const el = document.createElement('canvas');
    el.className =
      'pointer-events-auto absolute top-0 left-0 max-w-none cursor-grab touch-none select-none active:cursor-grabbing';
    Object.assign(el.style, { width: `${w}px`, height: `${h}px`, willChange: 'transform', transform: 'translateY(-200vh)' });
    void paintTinted(el, `/cutouts/${toy.src}.webp`, toy.color, w * 1.6 * Math.min(devicePixelRatio, 2));
    el.addEventListener('pointerdown', down);
    stage.append(el);
    items.push({ body, el, w, h, inside: false });
    Composite.add(engine.world, body);
  };

  // Page elements and edges
  let solids: Matter.Body[] = [];
  const measure = document.createElement('canvas').getContext('2d')!;
  const build = () => {
    Composite.remove(engine.world, solids);
    const origin = stage.getBoundingClientRect();
    const fixed = { isStatic: true, friction: 0.08, restitution: 0.2 };
    const block = (left: number, top: number, width: number, height: number) =>
      Bodies.rectangle(left - origin.left + width / 2, top - origin.top + height / 2, width, height, fixed);

    solids = [
      Bodies.rectangle(W / 2, H + 150, W * 3, 300, fixed),
      Bodies.rectangle(-150, H / 2, 300, H * 12, fixed),
      Bodies.rectangle(W + 150, H / 2, 300, H * 12, fixed),
    ];
    for (const el of root.querySelectorAll<HTMLElement>('[data-solid="box"]')) {
      if (!roomy() && el.tagName === 'A') continue;
      const r = el.getBoundingClientRect();
      if (r.width && r.height) solids.push(block(r.left, r.top, r.width, r.height));
    }
    for (const el of root.querySelectorAll<HTMLElement>('[data-solid="text"]')) {
      if (!roomy()) break;
      const style = getComputedStyle(el);
      measure.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        [...node.nodeValue!].forEach((letter, i) => {
          if (!letter.trim()) return;
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          const r = range.getBoundingClientRect();
          const m = measure.measureText(letter);
          // Trim the line box down to the ink of this letter.
          const baseline = r.top + m.fontBoundingBoxAscent;
          const ink = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
          solids.push(block(r.left, baseline - m.actualBoundingBoxAscent, r.width, ink));
        });
      }
    }
    Composite.add(engine.world, solids);
  };

  // Grabbing
  let hold: Matter.Constraint | null = null;
  const at = (e: PointerEvent) => {
    const r = stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  function down(e: PointerEvent) {
    const point = at(e);
    const body = Query.point(items.map((i) => i.body), point)[0];
    if (!body) return;
    e.preventDefault();
    hold = Constraint.create({
      pointA: point,
      bodyB: body,
      pointB: { x: point.x - body.position.x, y: point.y - body.position.y },
      length: 0,
      stiffness: 0.1,
      damping: 0.1,
    });
    Composite.add(engine.world, hold);
  }
  const move = (e: PointerEvent) => {
    if (hold) hold.pointA = at(e);
  };
  const up = () => {
    if (hold) Composite.remove(engine.world, hold);
    hold = null;
  };

  // Exploding
  let fuse = 0;
  const heart = () => ({
    x: items.reduce((sum, { body }) => sum + body.position.x, 0) / items.length,
    y: H * 0.72,
  });
  const burst = (className: string, size: number, at: { x: number; y: number }, background = '') => {
    const el = document.createElement('div');
    el.className = `absolute ${className}`;
    Object.assign(el.style, {
      width: `${size}px`,
      height: `${size}px`,
      left: `${at.x - size / 2}px`,
      top: `${at.y - size / 2}px`,
      background,
    });
    stage.prepend(el);
    return (frames: Keyframe[], duration: number) => {
      el.animate(frames, { duration, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)', fill: 'forwards' }).onfinish =
        () => el.remove();
    };
  };
  const blast = (centre: { x: number; y: number }) => {
    up();
    for (const { body } of items) {
      // Mostly up and out, never the same twice.
      const side = body.position.x - centre.x || Math.random() - 0.5;
      const angle = -Math.PI / 2 + Math.sign(side) * (0.15 + Math.random() * 1.1);
      const speed = 28 + Math.random() * 16;
      Body.setVelocity(body, { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed });
      Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.9);
    }

    const reach = Math.max(W, H);
    burst('rounded-full bg-accent', reach * 0.7, centre)(
      [{ transform: 'scale(0.1)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }],
      450,
    );
    burst('rounded-full border-[3vw] border-white', reach * 1.5, centre)(
      [{ transform: 'scale(0)', opacity: 0.9 }, { transform: 'scale(1)', opacity: 0 }],
      900,
    );
    const colors = Object.values(filaments);
    for (let i = 0; i < 36; i++) {
      const angle = Math.random() * Math.PI * 2;
      const far = reach * (0.15 + Math.random() * 0.4);
      const x = Math.cos(angle) * far;
      const y = Math.sin(angle) * far;
      burst('rounded-sm', 8 + Math.random() * 18, centre, colors[i % colors.length])(
        [
          { transform: 'none', opacity: 1 },
          { transform: `translate(${x}px, ${y}px) rotate(${angle * 200}deg)`, opacity: 1, offset: 0.6 },
          { transform: `translate(${x * 1.1}px, ${y + 160}px) rotate(${angle * 260}deg) scale(0)`, opacity: 1 },
        ],
        900 + Math.random() * 600,
      );
    }
    // Sideways and up only, so the page never grows taller mid-shake.
    root.animate(
      [0, 18, -15, 11, -8, 5, -2, 0].map((x, i) => ({
        transform: `translate(${x}px, ${i % 2 ? -Math.abs(x) * 0.7 : 0}px)`,
      })),
      { duration: 480, easing: 'ease-out' },
    );
  };

  /** Crumbles models into dust that blows away, from their left side to their right. */
  const dust = (gone: Item[]) => {
    const air = document.createElement('canvas');
    air.className = 'absolute inset-0 z-10';
    air.width = W;
    air.height = H;
    stage.append(air);
    const ctx = air.getContext('2d')!;

    // Coarser and closer together for a crowd, so a big snap stays smooth and quick.
    const grain = Math.min(5 * Math.max(1, Math.sqrt(gone.length / 12)), 11);
    const stagger = Math.min(0.15, 1.2 / gone.length);
    const grains: {
      x: number; y: number; vx: number; vy: number; at: number; color: string; erase: () => void; loose: boolean;
    }[] = [];
    gone.forEach(({ body, el, w, h }, n) => {
      const scale = settings.size;
      const cols = Math.ceil((w * scale) / grain);
      const rows = Math.ceil((h * scale) / grain);
      const sample = document.createElement('canvas');
      sample.width = cols;
      sample.height = rows;
      const small = sample.getContext('2d')!;
      small.drawImage(el, 0, 0, cols, rows);
      const { data } = small.getImageData(0, 0, cols, rows);
      const paint = el.getContext('2d')!;
      const cw = el.width / cols;
      const ch = el.height / rows;
      const cos = Math.cos(body.angle);
      const sin = Math.sin(body.angle);
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const i = (row * cols + col) * 4;
          const lx = (col + 0.5) * grain - (w * scale) / 2;
          const ly = (row + 0.5) * grain - (h * scale) / 2;
          const x = lx * cos - ly * sin;
          const y = lx * sin + ly * cos;
          grains.push({
            x: body.position.x + x,
            y: body.position.y + y,
            vx: 40 + Math.random() * 190,
            vy: -30 - Math.random() * 130,
            at: n * stagger + (x / (Math.max(w, h) * scale) + 0.5) * 0.9 + Math.random() * 0.35,
            // Nearly empty cells make no dust, but still hold slivers of the edge to erase.
            color: data[i + 3] < 40 ? '' : `rgb(${data[i]} ${data[i + 1]} ${data[i + 2]})`,
            erase: () => paint.clearRect(col * cw - 0.5, row * ch - 0.5, cw + 1, ch + 1),
            loose: false,
          });
        }
      }
    });

    const life = 1.2;
    const began = performance.now();
    const end = Math.max(0, ...grains.map((g) => g.at)) + life;
    const blow = (now: number) => {
      const time = (now - began) / 1000;
      if (time > end || !air.isConnected) {
        air.remove();
        gone.forEach(({ el }) => el.remove());
        return;
      }
      requestAnimationFrame(blow);
      ctx.clearRect(0, 0, air.width, air.height);
      for (const g of grains) {
        const age = time - g.at;
        if (age < 0 || age > life) continue;
        if (!g.loose) {
          g.loose = true;
          g.erase();
        }
        if (!g.color) continue;
        const size = grain * (1 - age / life);
        ctx.fillStyle = g.color;
        ctx.fillRect(
          g.x + g.vx * age * (0.4 + age) - size / 2,
          g.y + g.vy * age + Math.sin(age * 6 + g.x * 0.05) * 6 * age - size / 2,
          size,
          size,
        );
      }
    };
    requestAnimationFrame(blow);
  };

  let raf = 0;
  let last = 0;
  let debt = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    debt = Math.min(debt + now - last, 50);
    last = now;
    for (; debt >= STEP; debt -= STEP) {
      for (const { body } of items) {
        // A cap on speed keeps fast throws from passing through letters.
        if (body.speed > MAX_SPEED) Body.setSpeed(body, MAX_SPEED);
        if (settings.wind) {
          Body.applyForce(body, body.position, { x: settings.wind * body.mass * 0.0012, y: 0 });
        }
      }
      if (!items.length) fuse = 0;
      if (fuse) {
        const centre = heart();
        for (const { body } of items) {
          Body.setVelocity(body, {
            x: (centre.x - body.position.x) * 0.07,
            y: (centre.y - body.position.y) * 0.07,
          });
        }
        if (--fuse === 0) blast(centre);
      }
      Engine.update(engine, STEP);

      for (const item of items) {
        const { body } = item;
        const top = body.bounds.min.y;
        if (item.inside && top < 0) {
          Body.translate(body, { x: 0, y: -top });
          if (body.velocity.y < 0) {
            Body.setVelocity(body, { x: body.velocity.x, y: -body.velocity.y * settings.bounce });
          }
        } else if (!item.inside) {
          item.inside = top >= 0;
          // Still comes in when gravity is off or reversed. Otherwise it waits on top of a full pile.
          if (settings.gravity <= 0.1 && body.velocity.y < 4) Body.setVelocity(body, { x: body.velocity.x, y: 4 });
        }
      }
    }
    for (const { body, el, w, h } of items) {
      if (body.position.y > H + 250 || Math.abs(body.position.x - W / 2) > W / 2 + 250) {
        Body.setPosition(body, { x: W / 2, y: h });
        Body.setVelocity(body, { x: 0, y: 0 });
      }
      el.style.transform = `translate(${body.position.x - w / 2}px, ${body.position.y - h / 2}px) rotate(${body.angle}rad) scale(${settings.size})`;
    }
  };

  const seen = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(raf);
    if (!entry.isIntersecting) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  });
  seen.observe(stage);

  const resize = new ResizeObserver(() => {
    W = stage.clientWidth;
    H = stage.clientHeight;
    build();
  });
  resize.observe(stage);

  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  build();
  toys.forEach((_, i) => add(-150 - i * 190));

  return {
    set(change: Partial<Settings>) {
      if (change.size !== undefined) {
        const factor = change.size / settings.size;
        items.forEach(({ body }) => Body.scale(body, factor, factor));
      }
      Object.assign(settings, change);
      engine.gravity.y = settings.gravity;
      items.forEach(({ body }) => {
        body.restitution = settings.bounce;
      });
    },
    explode() {
      if (!fuse && items.length) fuse = FUSE;
    },
    /** Half of them, picked at random. Perfectly balanced. */
    snap() {
      const gone: Item[] = [];
      for (let left = Math.ceil(items.length / 2); left > 0; left--) {
        gone.push(...items.splice(Math.floor(Math.random() * items.length), 1));
      }
      if (!gone.length) return;
      for (const { body, el } of gone) {
        if (hold?.bodyB === body) up();
        Composite.remove(engine.world, body);
        el.style.pointerEvents = 'none';
      }
      dust(gone);
    },
    add() {
      add();
    },
    stop() {
      cancelAnimationFrame(raf);
      seen.disconnect();
      resize.disconnect();
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      items.forEach(({ el }) => el.remove());
      Engine.clear(engine);
    },
  };
}
