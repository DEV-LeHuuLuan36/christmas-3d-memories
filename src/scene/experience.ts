import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import type {MemoryDefinition, Theme} from '../config';
import {photoDisplay, type PhotoEffectMode} from '../gallery/sheet';
import {winterLights} from './lights';

type IntroPhase = 'build' | 'glow' | 'reset';
type DebugState = {
  phase: IntroPhase;
  phaseElapsed: number;
  buildProgress: number;
  reveal: number;
  globalAlpha: number;
  starOpacity: number;
  cycleCount: number;
  starScale: number;
  treeOpacity: number;
  bloomStrength: number;
  treeRotationY: number;
  isPhotosVisible: boolean;
  treeVisible: boolean; treeId: string; treeReveal: number;
  photoCount: number; photoEffectMode: PhotoEffectMode; theme: Theme;
  treeShape: {height:number; width:number; attributes:string[]; uniforms:string[]};
  cameraPosition: {x:number; y:number; z:number};
  butterflies: ReturnType<ReturnType<typeof winterLights>['butterflyPositions']>;
  snow: ReturnType<ReturnType<typeof winterLights>['snowState']>;
  fallingPhotos: ReturnType<ReturnType<typeof photoDisplay>['getDebugPhotos']>;
  fireworksActive: boolean;
  giftMeshCount: number;
  treeColor: string;
  treeColorSamples: {root:string; top:string};
};

declare global {
  interface Window {
    __CHRISTMAS_DEBUG__?: DebugState;
  }
}

export interface SceneExperience {
  replay(): void;
  setPhotosVisible(active: boolean): void;
  isBlankAt(clientX: number, clientY: number): boolean;
  togglePhotoMode(): void;
  setMemories(items: MemoryDefinition[]): void;
  pauseRain(paused: boolean): void;
  setTheme(theme: Theme): void;
  magicStar(): void;
  celebrate(): void;
  saveCard(data: {title: string; recipient: string; greeting: string; letterTitle: string; signature: string}): void;
  dispose(): void;
}

export function mountExperience(
  canvas: HTMLCanvasElement,
  initial: MemoryDefinition[],
  onPick: (index: number) => void,
  onPhotosChange: (active: boolean, mode: PhotoEffectMode) => void,
  onProgress: (value: number) => void,
  onCycle: (cycle: number) => void,
  initialMode: PhotoEffectMode,
  onMagicStar?: () => void,
): SceneExperience | undefined {
  let renderer: T.WebGLRenderer;
  try {
    renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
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
  let photoEffectMode = initialMode;
  let currentTheme: Theme = 'champagne';
  sheet.setMemories(initial, photoEffectMode);
  let rainPaused = false;

  const ray = new T.Raycaster();
  const pointer = new T.Vector2();
  const buildDuration = 4000;
  const glowDuration = 4000;
  const resetDuration = 1500;
  const cycleDuration = buildDuration + glowDuration + resetDuration;
  let cycleStart = performance.now();
  let currentCycle = 0;
  let isPhotosVisible = false;
  let memoryCount = initial.length;
  let currentPhase: IntroPhase = 'build';
  let phaseElapsed = 0;
  let currentProgress = 0;
  let reveal = -0.12;
  let globalAlpha = 0;
  let disposed = false;
  let down: {x: number; y: number} | undefined;
  const activePointers = new Set<number>();

  const updateDebug = () => {
    const animation = lights.animationState();
    window.__CHRISTMAS_DEBUG__ = {
      phase: currentPhase,
      phaseElapsed,
      buildProgress: currentProgress,
      reveal: animation.reveal,
      globalAlpha: animation.globalAlpha,
      starOpacity: animation.starOpacity,
      cycleCount: currentCycle,
      starScale: animation.starScale,
      treeOpacity: animation.treeOpacity,
      bloomStrength: animation.bloomStrength,
      treeRotationY: animation.treeRotationY,
      isPhotosVisible,
      treeId: lights.tree.uuid,
      treeVisible: lights.tree.visible && lights.root.parent === scene,
      treeReveal: currentProgress,
      photoCount: memoryCount,
      photoEffectMode,
      theme: currentTheme,
      get treeShape() {
        const {geometry, material} = lights.tree;
        geometry.computeBoundingBox();
        const size = geometry.boundingBox!.getSize(new T.Vector3());
        return {height:size.y, width:size.x, attributes:Object.keys(geometry.attributes), uniforms:Object.keys(material.uniforms)};
      },
      get cameraPosition() { const {x,y,z} = camera.position; return {x,y,z}; },
      get butterflies() { return lights.butterflyPositions(camera); },
      get snow() { return lights.snowState(); },
      get fallingPhotos() { return sheet.getDebugPhotos(canvas.getBoundingClientRect()); },
      get fireworksActive() { return lights.fireworksActive(); },
      giftMeshCount: 0,
      get treeColor() { return lights.treeColor(); },
      get treeColorSamples() { return lights.treeColorSamples(); },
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
  const aimAt = (clientX: number, clientY: number) => {
    const bounds = canvas.getBoundingClientRect();
    pointer.set(
      ((clientX - bounds.left) / bounds.width) * 2 - 1,
      -((clientY - bounds.top) / bounds.height) * 2 + 1,
    );
    ray.setFromCamera(pointer, camera);
  };
  const aim = (event: PointerEvent) => aimAt(event.clientX, event.clientY);
  const isBlankAt = (clientX: number, clientY: number) => {
    aimAt(clientX, clientY);
    const photoHit = isPhotosVisible ? sheet.pick(ray) : undefined;
    const treeHit = ray.intersectObject(lights.hitbox, false)[0];
    const starHit = ray.intersectObject(lights.star, false)[0];
    return !photoHit && !treeHit && !starHit;
  };
  const clearHover = () => sheet.hover();
  const onPointerMove = (event: PointerEvent) => {
    if (isPhotosVisible && !rainPaused && event.pointerType === "mouse") { aim(event); sheet.hover(sheet.pick(ray)?.index); }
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
    const photoHit = isPhotosVisible ? sheet.pick(ray) : undefined;
    const treeHit = ray.intersectObject(lights.hitbox, false)[0];
    const starHit = ray.intersectObject(lights.star, false)[0];
    const nearest = [photoHit ? {kind: 'photo' as const, distance: photoHit.distance, index: photoHit.index} : undefined,
      treeHit ? {kind: 'tree' as const, distance: treeHit.distance} : undefined,
      starHit ? {kind: 'star' as const, distance: starHit.distance} : undefined]
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .sort((a, b) => a.distance - b.distance)[0];
    if (nearest?.kind === 'photo' && nearest.index !== undefined) {
      onPick(nearest.index);
    } else if (nearest?.kind === 'star') {
      onMagicStar?.();
    } else if (nearest?.kind === 'tree') {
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
    const fit = Math.max(5.95 * Math.hypot(1, 1 / tanH), 4.1 + 3.35 / tanV);
    offset.copy(camera.position).sub(controls.target);
    const zoom = lastFit ? offset.length() / lastFit : 1;
    controls.minDistance = fit * .32;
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

    while (now - cycleStart >= cycleDuration) {
      cycleStart += cycleDuration;
      currentCycle++;
      onCycle(currentCycle);
    }
    const elapsed = now - cycleStart;
    phaseElapsed = elapsed < buildDuration
      ? elapsed
      : elapsed < buildDuration + glowDuration
        ? elapsed - buildDuration
        : elapsed - buildDuration - glowDuration;
    if (elapsed < buildDuration) {
      currentPhase = 'build';
      reveal = T.MathUtils.lerp(
        -0.12,
        1.15,
        T.MathUtils.clamp(elapsed / buildDuration, 0, 1),
      );
      globalAlpha = T.MathUtils.smoothstep(
        T.MathUtils.clamp(elapsed / 250, 0, 1),
        0,
        1,
      );
      currentProgress = T.MathUtils.clamp(reveal, 0, 1);
    } else if (elapsed < buildDuration + glowDuration) {
      currentPhase = 'glow';
      reveal = 1.15;
      globalAlpha = 1;
      currentProgress = 1;
      const glowElapsed = (elapsed - buildDuration) / 1000;
      glow = (1 - Math.cos(glowElapsed * .9)) * .5;
    } else {
      currentPhase = 'reset';
      const resetProgress = (elapsed - buildDuration - glowDuration) / resetDuration;
      reveal = 1.15;
      const fadeProgress = T.MathUtils.clamp(resetProgress / .8, 0, 1);
      globalAlpha = 1 - T.MathUtils.smoothstep(fadeProgress, 0, 1);
      currentProgress = 1;
    }
    onProgress(currentProgress);

    const dt = Math.min(.15,Math.max(0,(now-last)/1000));
    last = now;
    controls.update();
    camera.updateMatrixWorld();
    lights.update(time, reveal, globalAlpha, camera, glow, dt);
    sheet.update(dt, isPhotosVisible, photoEffectMode, rainPaused);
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
      currentPhase = 'build';
      phaseElapsed = 0;
      currentProgress = 0;
      reveal = -0.12;
      globalAlpha = 0;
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
    setTheme(theme) {
      currentTheme = theme;
      lights.setTheme(theme);
      key.color.set(theme === 'rose' ? '#f2a7b8' : theme === 'arctic' ? '#8fd3ff' : theme === 'evergreen' ? '#43a378' : theme === 'aurora' ? '#fff1d0' : theme.startsWith('custom:') ? theme.slice(7) : '#f3d59b');
      updateDebug();
    },
    celebrate() {
      lights.startCelebration(performance.now() / 1000);
      updateDebug();
    },
    magicStar() {
      const position = lights.star.getWorldPosition(new T.Vector3());
      lights.emitDust(position);
    },
    saveCard(data) {
      const card = document.createElement('canvas');
      card.width = 1600;
      card.height = 1000;
      const context = card.getContext('2d');
      if (!context) return;
      context.fillStyle = '#050a14';
      context.fillRect(0, 0, card.width, card.height);
      context.drawImage(canvas, 0, 0, card.width, card.height);
      const gradient = context.createLinearGradient(0, 600, 0, card.height);
      gradient.addColorStop(0, 'rgba(5,10,20,0)');
      gradient.addColorStop(1, 'rgba(5,10,20,.92)');
      context.fillStyle = gradient;
      context.fillRect(0, 600, card.width, 400);
      context.textAlign = 'center';
      context.fillStyle = '#fff1d0';
      context.font = '400 48px Georgia, serif';
      context.fillText(data.title, card.width / 2, 770);
      context.fillStyle = '#f3d59b';
      context.font = '400 28px "Segoe UI", sans-serif';
      context.fillText(`Gửi ${data.recipient}`, card.width / 2, 820);
      context.fillStyle = 'rgba(245,241,234,.86)';
      context.font = '400 25px Georgia, serif';
      context.fillText(data.greeting, card.width / 2, 870, 1320);
      context.fillStyle = '#f3d59b';
      context.font = '400 25px "Segoe UI", sans-serif';
      context.fillText(data.letterTitle, card.width / 2, 915);
      context.fillStyle = 'rgba(245,241,234,.86)';
      context.fillText(data.signature, card.width / 2, 955);
      card.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = 'giang-sinh-vui-ve.png';
        anchor.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 0);
      }, 'image/png');
    },
    setPhotosVisible,
    isBlankAt,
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
      lights.disposeSnowTextures();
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
