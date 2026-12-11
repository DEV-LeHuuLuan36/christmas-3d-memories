import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import type {MemoryDefinition} from '../config';
import {contactSheet} from '../gallery/sheet';
import {winterLights} from './lights';

export interface SceneExperience {
  replay(): void;
  setGallery(open: boolean): void;
  setEffects(enabled: boolean): void;
  setMemories(items: MemoryDefinition[], page: number): void;
  dispose(): void;
}

export function mountExperience(
  canvas: HTMLCanvasElement,
  initial: MemoryDefinition[],
  onPick: (index: number) => void,
  onMode: (gallery: boolean) => void,
  onProgress: (value: number) => void,
  onCycle: (cycle: number) => void,
): SceneExperience | undefined {
  let renderer: T.WebGLRenderer;
  try {
    renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return;
  }

  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0x050a14, 0.035);
  const camera = new T.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0.1, 8.7);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 6;
  controls.maxDistance = 12;
  controls.minPolarAngle = 1.05;
  controls.maxPolarAngle = 2.05;
  controls.target.set(0, 0.1, 0);

  const ambient = new T.HemisphereLight(0x7c8ea4, 0x050a14, 0.72);
  const key = new T.PointLight(0xffe6b6, 3.2, 12);
  key.position.set(-2, 4, 3);
  scene.add(ambient, key);

  const lights = winterLights();
  scene.add(lights.root);
  scene.add(camera);
  const sheet = contactSheet(camera);
  initial.forEach((memory) => sheet.add(memory));

  const ray = new T.Raycaster();
  const pointer = new T.Vector2();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cycleDuration = 8000;
  const growthDuration = 4000;
  let introStart = performance.now();
  let currentCycle = 0;
  let introDone = false;
  let motionEnabled = true;
  let morph = 0;
  let targetMorph = 0;
  let down: {x: number; y: number} | undefined;
  let disposed = false;
  const activePointers = new Set<number>();

  const onPointerMove = (event: PointerEvent) => {
    if (down && Math.hypot(event.clientX - down.x, event.clientY - down.y) > 8) {
      down = undefined;
    }
  };
  const onCancel = (event: PointerEvent) => {
    activePointers.delete(event.pointerId);
    down = undefined;
  };
  const onPointerDown = (event: PointerEvent) => {
    activePointers.add(event.pointerId);
    down = activePointers.size === 1 && event.button === 0
      ? {x: event.clientX, y: event.clientY}
      : undefined;
  };
  const onPointerUp = (event: PointerEvent) => {
    activePointers.delete(event.pointerId);
    if (!down || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 12) {
      down = undefined;
      return;
    }
    const bounds = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
    );
    ray.setFromCamera(pointer, camera);
    const index = targetMorph > 0.5 ? sheet.pick(ray) : undefined;
    ray.params.Points.threshold = 0.15;
    if (index !== undefined) {
      onPick(index);
    } else if (targetMorph < 0.5 && ray.intersectObject(lights.tree).length) {
      targetMorph = 1;
      onMode(true);
      sheet.show(sheet.page(), performance.now() / 1000);
    }
    down = undefined;
  };
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);

  const resize = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.fov = T.MathUtils.radToDeg(
      2 * Math.atan(
        Math.tan(T.MathUtils.degToRad(38) / 2) / Math.min(1, camera.aspect),
      ),
    );
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    lights.resize(renderer.getPixelRatio() * height, width < 600);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  let last = performance.now();
  const frame = (now: number) => {
    if (disposed) return;
    const time = now / 1000;
    let intro = 1;
    let glow = 0;
    if (motionEnabled && !reduced) {
      const elapsed = now - introStart;
      const cycle = Math.floor(elapsed / cycleDuration) + 1;
      const phase = elapsed % cycleDuration;
      if (cycle !== currentCycle) {
        currentCycle = cycle;
        introDone = false;
        onCycle(cycle);
        onProgress(0);
      }
      intro = Math.min(1, phase / growthDuration);
      if (phase >= growthDuration) {
        glow = 0.5 + 0.5 * Math.sin(((phase - growthDuration) / 1000) * Math.PI * 2);
      }
      if (intro >= 1 && !introDone) {
        introDone = true;
        onProgress(1);
      } else if (!introDone) {
        onProgress(intro);
      }
    }
    morph = T.MathUtils.damp(
      morph,
      targetMorph,
      reduced ? 1000 : 4,
      Math.min(0.15, (now - last) / 1000),
    );
    last = now;
    lights.update(time, intro, morph, camera, glow);
    sheet.update(time, morph, reduced || !motionEnabled);
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  return {
    setMemories(items, page) {
      sheet.setMemories(items, page);
    },
    replay() {
      introStart = performance.now();
      currentCycle = 0;
      introDone = false;
      targetMorph = 0;
      onMode(false);
      onProgress(0);
    },
    setEffects(enabled) {
      motionEnabled = enabled;
      if (!enabled) {
        introDone = true;
        onProgress(1);
      } else {
        introStart = performance.now();
        currentCycle = 0;
        introDone = false;
        onProgress(0);
      }
    },
    setGallery(open) {
      targetMorph = open ? 1 : 0;
      if (open) sheet.show(sheet.page(), performance.now() / 1000);
      onMode(open);
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      sheet.dispose();
      lights.root.traverse((object) => {
        if (!(object instanceof T.Mesh) && !(object instanceof T.Points)) return;
        object.geometry.dispose();
        const material = object.material;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material.dispose();
      });
      renderer.renderLists.dispose();
      renderer.dispose();
    },
  };
}
