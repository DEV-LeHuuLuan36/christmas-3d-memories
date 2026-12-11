import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import type {MemoryDefinition} from '../config';
import {photoDisplay, type PhotoEffectMode} from '../gallery/sheet';
import {winterLights} from './lights';

type IntroPhase = 'build' | 'glow' | 'reset' | 'paused';
type DebugState = {
  phase: IntroPhase;
  buildProgress: number;
  cycleCount: number;
  isPhotosVisible: boolean;
  treeVisible: boolean; treeId: string; treeReveal: number;
  photoCount: number; photoEffectMode: PhotoEffectMode;
  treeShape: {height:number; width:number; attributes:string[]; uniforms:string[]};
  cameraPosition: {x:number; y:number; z:number};
  butterflies: ReturnType<ReturnType<typeof winterLights>['butterflyPositions']>;
  fallingPhotos: ReturnType<ReturnType<typeof photoDisplay>['getDebugPhotos']>;
};

declare global {
  interface Window {
    __CHRISTMAS_DEBUG__?: DebugState;
  }
}

export interface SceneExperience {
  replay(): void;
  setPhotosVisible(active: boolean): void;
  togglePhotoMode(): void;
  setMemories(items: MemoryDefinition[]): void;
  pauseRain(paused: boolean): void;
  dispose(): void;
}

export function mountExperience(
  canvas: HTMLCanvasElement,
  initial: MemoryDefinition[],
  onPick: (index: number) => void,
  onPhotosChange: (active: boolean, mode: PhotoEffectMode) => void,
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
  const sheet = photoDisplay(camera);
  scene.add(sheet.root);
  let photoEffectMode: PhotoEffectMode = 'orbit';
  sheet.setMemories(initial, photoEffectMode);
  let rainPaused = false;

  const ray = new T.Raycaster();
  const pointer = new T.Vector2();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const buildDuration = 4000;
  const glowDuration = 4000;
  const resetDuration = 1000;
  const cycleDuration = buildDuration + glowDuration + resetDuration;
  let cycleStart = performance.now();
  let currentCycle = 0;
  let isPhotosVisible = false;
  let memoryCount = initial.length;
  let currentPhase: IntroPhase = reduced ? 'paused' : 'build';
  let currentProgress = reduced ? 1 : 0;
  let disposed = false;
  let down: {x: number; y: number} | undefined;
  const activePointers = new Set<number>();

  const updateDebug = () => {
    window.__CHRISTMAS_DEBUG__ = {
      phase: currentPhase,
      buildProgress: currentProgress,
      cycleCount: currentCycle,
      isPhotosVisible,
      treeId: lights.tree.uuid,
      treeVisible: lights.tree.visible && lights.root.parent === scene,
      treeReveal: lights.tree.material.uniforms.uIntro.value,
      photoCount: memoryCount,
      photoEffectMode,
      get treeShape() {
        const {geometry, material} = lights.tree;
        geometry.computeBoundingBox();
        const size = geometry.boundingBox!.getSize(new T.Vector3());
        return {height:size.y, width:size.x, attributes:Object.keys(geometry.attributes), uniforms:Object.keys(material.uniforms)};
      },
      get cameraPosition() { const {x,y,z} = camera.position; return {x,y,z}; },
      get butterflies() { return lights.butterflyPositions(camera); },
      get fallingPhotos() { return sheet.getDebugPhotos(canvas.getBoundingClientRect()); },
    };
  };

  function setPhotosVisible(active: boolean) {
    if (active === isPhotosVisible) return;
    isPhotosVisible = active;
    if (active && !sheet.root.visible) sheet.start(photoEffectMode);
    sheet.hover();
    onPhotosChange(active, photoEffectMode);
    updateDebug();
  }
  const aim = (event: PointerEvent) => {
    const bounds = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
    );
    ray.setFromCamera(pointer, camera);
  };
  const clearHover = () => sheet.hover();
  const onPointerMove = (event: PointerEvent) => {
    if (isPhotosVisible && !rainPaused && event.pointerType === "mouse") { aim(event); sheet.hover(sheet.pick(ray)); }
    if (down && Math.hypot(event.clientX - down.x, event.clientY - down.y) > 8) down = undefined;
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
    aim(event);
    const index = isPhotosVisible ? sheet.pick(ray) : undefined;
    if (index !== undefined) {
      onPick(index);
    } else if (ray.intersectObject(lights.hitbox, false).length) {
      setPhotosVisible(!isPhotosVisible);
    }
    down = undefined;
  };
  canvas.addEventListener('pointerleave', clearHover);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);

  let lastFit = 0;
  const offset = new T.Vector3();
  const resize = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.fov = camera.aspect < .85 ? 48 : 38;
    const tanV = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
    const tanH = camera.aspect * tanV;
    // Tangent to the outer flight ring horizontally; allow for near-side wings vertically.
    const fit = Math.max(6.6 * Math.hypot(1, 1 / tanH), 6.6 + 3.65 / tanV);
    offset.copy(camera.position).sub(controls.target);
    const zoom = lastFit ? offset.length() / lastFit : 1;
    controls.minDistance = fit * .68;
    controls.maxDistance = fit * 1.6;
    camera.position.copy(controls.target).add(offset.setLength(fit * zoom));
    lastFit = fit;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    lights.resize(renderer.getPixelRatio() * height, width < 600);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  window.addEventListener('orientationchange', resize);
  resize();

  let last = performance.now();
  const frame = (now: number) => {
    if (disposed) return;
    const time = now / 1000;
    let glow = 0;
    let intro = 1;

    if (reduced) {
      currentPhase = 'paused';
      currentProgress = 1;
      intro = 1;
    } else {
      while (now - cycleStart >= cycleDuration) {
        cycleStart += cycleDuration;
        currentCycle++;
        onCycle(currentCycle);
      }
      const elapsed = now - cycleStart;
      if (elapsed < buildDuration) {
        currentPhase = 'build';
        currentProgress = T.MathUtils.clamp(elapsed / buildDuration, 0, 1);
        intro = currentProgress;
      } else if (elapsed < buildDuration + glowDuration) {
        currentPhase = 'glow';
        currentProgress = 1;
        intro = 1;
        const glowTime = (elapsed - buildDuration) / glowDuration;
        glow = .5 + .5 * Math.sin(glowTime * Math.PI * 2);
      } else {
        currentPhase = 'reset';
        const resetProgress = (elapsed - buildDuration - glowDuration) / resetDuration;
        currentProgress = 1 - T.MathUtils.clamp(resetProgress, 0, 1);
        intro = currentProgress;
      }
    }
    onProgress(currentProgress);

    const dt = Math.min(.15,Math.max(0,(now-last)/1000));
    last = now;
    controls.update();
    camera.updateMatrixWorld();
    lights.update(time, intro, camera, glow, currentPhase !== 'glow');
    sheet.update(dt, isPhotosVisible, photoEffectMode, reduced, rainPaused);
    updateDebug();
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  return {
    setMemories(items) {
      memoryCount = items.length;
      sheet.setMemories(items, photoEffectMode);
      updateDebug();
    },
    pauseRain(paused) { rainPaused = paused; clearHover(); },
    replay() {
      cycleStart = performance.now();
      currentCycle = 0;
      currentPhase = reduced ? 'paused' : 'build';
      currentProgress = reduced ? 1 : 0;
      onProgress(currentProgress);
      updateDebug();
    },
    togglePhotoMode() {
      photoEffectMode = photoEffectMode === 'orbit' ? 'fall' : 'orbit';
      sheet.start(photoEffectMode);
      isPhotosVisible = true;
      clearHover();
      onPhotosChange(true, photoEffectMode);
      updateDebug();
    },
    setPhotosVisible,
    dispose() {
      disposed = true;
      delete window.__CHRISTMAS_DEBUG__;
      observer.disconnect();
      window.removeEventListener('orientationchange', resize);
      canvas.removeEventListener('pointerleave', clearHover);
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
