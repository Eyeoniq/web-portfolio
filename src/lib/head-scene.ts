import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  MathUtils,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PointLight,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { filament, filaments } from './filament';
import { headModel } from './head-model';

const DISTANCE = 12;
const FOV = 30;
/** Just inside the open mouth, measured from the centre of a model scaled to height 1. */
const MOUTH = new Vector3(0.02, -0.02, 0.3);

const { clamp, damp, lerp, smoothstep } = MathUtils;

interface Options {
  /** Fill the canvas, instead of sitting beside the hero title. */
  centred?: boolean;
  /** 0 at rest, 1 when the camera is inside the mouth. */
  progress: () => number;
  onReady: () => void;
}

/** Earl's SCP 67 sculpt in real time. Returns a cleanup function. */
export function mountHead(canvas: HTMLCanvasElement, { centred = false, progress, onReady }: Options) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.05, 40);
  camera.position.z = DISTANCE;

  scene.add(new HemisphereLight('#e8f6ff', '#2d6f91', 1.5));
  const key = new DirectionalLight('#fff6e6', 3.4);
  key.position.set(-4, 5, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4, near: 1, far: 18 });
  const rim = new DirectionalLight('#ffe9b0', 4);
  rim.position.set(6, 2, -4);
  scene.add(key, rim);

  const head = new Group();
  const glow = new PointLight('#f5c921', 0, 3, 1.2);
  glow.position.copy(MOUTH);
  head.add(glow);
  scene.add(head);

  const material = new MeshStandardMaterial({ roughness: 0.5 });
  let disposed = false;
  let visible = false;
  let raf = 0;
  let last = 0;
  let time = 0;
  let loaded = false;

  const size = { w: 1, h: 1 };
  const pointer = { x: 0, y: 0 };
  const turn = { yaw: -0.35, pitch: 0, spin: still ? 0 : -5, velocity: 0 };
  let drag: { x: number; spin: number } | null = null;

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;

    const p = clamp(progress(), 0, 1);
    const dive = smoothstep(p, 0.15, 0.95);
    const wide = size.w / size.h > 1;
    const viewH = 2 * DISTANCE * Math.tan(MathUtils.degToRad(FOV / 2));
    const viewW = viewH * (size.w / size.h);

    // Thrown spins coast, then settle facing forward.
    if (!drag) {
      turn.spin += turn.velocity * dt;
      turn.velocity = damp(turn.velocity, 0, 3, dt);
      const home = Math.round(turn.spin / (Math.PI * 2)) * Math.PI * 2;
      turn.spin = damp(turn.spin, home, Math.abs(turn.velocity) > 1 ? 0 : 2.6, dt);
    }
    const sway = still ? 0 : Math.sin(time * 0.8) * 0.12;
    const follow = 1 - dive;
    turn.yaw = damp(turn.yaw, (pointer.x * 0.65 + sway - (wide && !centred ? 0.25 : 0)) * follow, 5, dt);
    turn.pitch = damp(turn.pitch, (pointer.y * 0.32 + (still ? 0 : Math.sin(time * 1.1) * 0.03)) * follow, 5, dt);
    head.rotation.set(turn.pitch, turn.yaw + turn.spin, still ? 0 : Math.sin(time * 0.6) * 0.03 * follow);

    const scale = centred ? Math.min(viewH * 0.84, viewW * 0.84) : wide ? Math.min(viewH * 0.56, viewW * 0.33) : Math.min(viewH * 0.38, viewW * 0.86);
    head.scale.setScalar(scale);
    const restX = wide && !centred ? viewW * 0.29 : 0;
    const restY = centred ? 0 : wide ? viewH * 0.17 : -viewH * 0.02;
    const centre = smoothstep(p, 0, 0.5);
    head.position.set(
      lerp(restX, -MOUTH.x * scale, centre),
      lerp(restY + (still ? 0 : Math.sin(time) * 0.06), -MOUTH.y * scale, centre),
      0,
    );
    camera.position.z = lerp(DISTANCE, MOUTH.z * scale, dive ** 1.6);
    glow.intensity = dive * 2.5;
    material.color.lerp(target, 1 - Math.exp(-8 * dt));
    renderer.render(scene, camera);
  };

  const start = () => {
    cancelAnimationFrame(raf);
    if (!visible || !loaded || disposed) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const resize = new ResizeObserver(() => {
    size.w = canvas.clientWidth || 1;
    size.h = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(size.w, size.h, false);
    camera.aspect = size.w / size.h;
    camera.updateProjectionMatrix();
  });
  resize.observe(canvas);

  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    start();
  });
  seen.observe(canvas);

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      pointer.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.y = (e.clientY / innerHeight) * 2 - 1;
    }
    if (drag) {
      const next = drag.spin + ((e.clientX - drag.x) / Math.min(size.w, 900)) * Math.PI * 2;
      turn.velocity = clamp((next - turn.spin) * 40, -14, 14);
      turn.spin = next;
    }
  };
  const onDown = (e: PointerEvent) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, spin: turn.spin };
    turn.velocity = 0;
  };
  const onUp = () => {
    drag = null;
  };
  addEventListener('pointermove', onMove, { passive: true });
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  const target = new Color(filaments[filament.get()]);
  material.color.copy(target);
  const unsubscribe = filament.subscribe(() => target.set(filaments[filament.get()]));

  let disposeModel = () => {};
  headModel(material)
    .then(async ({ pivot, dispose }) => {
      disposeModel = dispose;
      if (disposed) return dispose();
      head.add(pivot);
      await renderer.compileAsync(scene, camera);
      if (disposed) return;
      loaded = true;
      start();
      onReady();
    })
    .catch((error) => console.error('The 3D head failed to load', error));

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    resize.disconnect();
    seen.disconnect();
    removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
    unsubscribe();
    disposeModel();
    material.dispose();
    renderer.dispose();
  };
}
