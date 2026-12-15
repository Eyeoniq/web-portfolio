import {
  ACESFilmicToneMapping,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  GridHelper,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PointLight,
  Scene,
  Vector3,
  WebGLRenderer,
  type Material,
} from 'three';
import { filament, filaments } from './filament';
import { headModel } from './head-model';

const { clamp, damp, lerp, smoothstep } = MathUtils;

/** Printed height of the head. The bed is at y = 0. */
const TALL = 2.6;

interface Options {
  /** 0 is an empty bed, 1 is finished. */
  progress: () => number;
  onReady: () => void;
}

/** A small printer that lays the SCP 67 head down layer by layer. Returns a cleanup function. */
export function mountPrinter(canvas: HTMLCanvasElement, { progress, onReady }: Options) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.localClippingEnabled = true;

  const scene = new Scene();
  const camera = new PerspectiveCamera(28, 1, 0.1, 60);

  scene.add(new HemisphereLight('#ffffff', '#8d9aa1', 1.9));
  const key = new DirectionalLight('#fff7ea', 3);
  key.position.set(-4, 7, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -3, near: 1, far: 20 });
  scene.add(key);

  const rig = new Group();
  scene.add(rig);

  // Frame
  const dark = new MeshStandardMaterial({ color: '#18242b', roughness: 0.55, metalness: 0.2 });
  const steel = new MeshStandardMaterial({ color: '#a9b4b9', roughness: 0.3, metalness: 0.8 });
  const brass = new MeshStandardMaterial({ color: '#e0a83a', roughness: 0.3, metalness: 0.7 });
  const spool = new MeshStandardMaterial({ roughness: 0.5 });
  const part = (geometry: BoxGeometry | CylinderGeometry, material: Material, x: number, y: number, z: number, parent = rig) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  part(new BoxGeometry(4.4, 0.36, 3.6), dark, 0, -0.38, 0);
  part(new BoxGeometry(3.4, 0.1, 3.2), dark, 0, -0.05, 0);
  const grid = new GridHelper(3.1, 16, '#4c626e', '#33464f');
  grid.position.y = 0.004;
  rig.add(grid);
  for (const x of [-2, 2]) part(new BoxGeometry(0.2, 4.5, 0.26), dark, x, 1.9, -1.1);
  part(new BoxGeometry(4.2, 0.2, 0.26), dark, 0, 4.15, -1.1);
  const roll = part(new CylinderGeometry(0.5, 0.5, 0.3, 48), spool, 0, 4.78, -1.1);
  roll.rotation.x = Math.PI / 2;
  for (const z of [-0.18, 0.18]) {
    const side = part(new CylinderGeometry(0.2, 0.2, 0.04, 48), dark, 0, 4.78, -1.1 + z);
    side.rotation.x = Math.PI / 2;
  }

  // Gantry rides up with the print; the hot end moves along it.
  const gantry = new Group();
  rig.add(gantry);
  const rail = part(new CylinderGeometry(0.05, 0.05, 4, 16), steel, 0, 0.62, -1.1, gantry);
  rail.rotation.z = Math.PI / 2;
  const arm = part(new BoxGeometry(0.16, 0.12, 1), dark, 0, 0.62, -0.5, gantry);
  const hotend = new Group();
  gantry.add(hotend);
  part(new BoxGeometry(0.46, 0.46, 0.4), dark, 0, 0.6, 0, hotend);
  part(new CylinderGeometry(0.09, 0.09, 0.2, 24), steel, 0, 0.29, 0, hotend);
  part(new CylinderGeometry(0.1, 0.02, 0.18, 24), brass, 0, 0.1, 0, hotend);
  const heat = new PointLight('#ffb347', 0, 1.6, 1.4);
  heat.position.y = 0.02;
  hotend.add(heat);

  // Print: one clipped copy of the model, with layer lines and a hot top edge added in the shader.
  const cut = new Plane(new Vector3(0, -1, 0), 0);
  const uniforms = { uTop: { value: 0 }, uHot: { value: 1 } };
  const plastic = new MeshStandardMaterial({ roughness: 0.42, side: DoubleSide, clippingPlanes: [cut], clipShadows: true });
  plastic.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vPrintY;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvPrintY = (modelMatrix * vec4(transformed, 1.0)).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vPrintY;\nuniform float uTop;\nuniform float uHot;')
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nnormal = normalize(normal + vec3(0.0, sin(vPrintY * 190.0) * 0.22, 0.0));',
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.45, 0.08) * smoothstep(0.09, 0.0, uTop - vPrintY) * uHot * 1.6;',
      );
  };
  const table = new Group();
  rig.add(table);

  const colour = new Color(filaments[filament.get()]);
  plastic.color.copy(colour);
  spool.color.copy(colour);
  const unsubscribe = filament.subscribe(() => colour.set(filaments[filament.get()]));

  let disposed = false;
  let loaded = false;
  let visible = false;
  let raf = 0;
  let last = 0;
  let time = 0;
  let shown = still ? 1 : 0;
  let yaw = -0.35;
  const pointer = { x: 0 };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;

    shown = still ? 1 : damp(shown, clamp(progress(), 0, 1), 9, dt);
    const print = clamp(shown / 0.82, 0, 1);
    const done = smoothstep(shown, 0.84, 1);
    const top = print * TALL;

    cut.constant = top + (print >= 1 ? 0.05 : 0);
    uniforms.uTop.value = top;
    uniforms.uHot.value = 1 - done;

    // Sweeps back and forth over the current layer, then parks out of the way.
    const x = Math.sin(time * 5.2) * 0.75;
    const z = Math.sin(time * 1.9) * 0.55;
    gantry.position.y = lerp(top, TALL + 0.35, done);
    hotend.position.set(lerp(x, 1.5, done), 0, lerp(z, -0.5, done));
    arm.position.x = hotend.position.x;
    arm.position.z = (hotend.position.z - 1.1) / 2;
    arm.scale.z = Math.max(hotend.position.z + 1.1, 0.05);
    heat.intensity = (1 - done) * 5;
    roll.rotation.y = shown * 14;

    yaw = damp(yaw, -0.35 + pointer.x * 0.35 + shown * 0.5, 4, dt);
    rig.rotation.y = yaw;
    table.rotation.y = done * Math.PI * 2;

    const ease = 1 - Math.exp(-8 * dt);
    plastic.color.lerp(colour, ease);
    spool.color.lerp(colour, ease);
    renderer.render(scene, camera);
  };

  const start = () => {
    cancelAnimationFrame(raf);
    if (!visible || !loaded || disposed) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const resize = new ResizeObserver(() => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Back off on narrow screens so the whole printer fits.
    const distance = 14.2 * Math.max(1, 0.94 / camera.aspect);
    camera.position.set(0, 2.2 + distance * 0.2, distance);
    camera.lookAt(0, 2.15, 0);
    camera.updateProjectionMatrix();
  });
  resize.observe(canvas);

  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    start();
  });
  seen.observe(canvas);

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') pointer.x = (e.clientX / innerWidth) * 2 - 1;
  };
  addEventListener('pointermove', onMove, { passive: true });

  headModel(plastic)
    .then(async ({ pivot }) => {
      if (disposed) return;
      pivot.scale.multiplyScalar(TALL);
      pivot.position.y = TALL / 2;
      table.add(pivot);
      await renderer.compileAsync(scene, camera);
      if (disposed) return;
      loaded = true;
      start();
      onReady();
    })
    .catch((error) => console.error('The printer failed to load', error));

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    unsubscribe();
    resize.disconnect();
    seen.disconnect();
    removeEventListener('pointermove', onMove);
    rig.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
    grid.dispose();
    [dark, steel, brass, spool, plastic].forEach((m) => m.dispose());
    renderer.dispose();
  };
}
