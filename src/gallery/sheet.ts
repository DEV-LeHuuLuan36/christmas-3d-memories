import * as T from 'three';
import type {MemoryDefinition} from '../config';

export type FallingPhotoDebug = {
  index: number;
  y: number;
  visible: boolean;
  screenX?: number;
  screenY?: number;
};

type Card = {
  group: T.Group;
  face: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  index: number;
  aspect: number;
  visibility: number;
  target: T.Vector3;
};

export function contactSheet(camera: T.PerspectiveCamera) {
  const root = new T.Group();
  camera.add(root);
  const plane = new T.PlaneGeometry(1, 1);
  const frameMaterial = new T.MeshBasicMaterial({
    color: '#eee8d9',
    toneMapped: false,
    transparent: true,
    opacity: 0.92,
  });
  let photos: MemoryDefinition[] = [];
  let page = 0;
  let born = 0;
  let generation = 0;
  let alive = true;
  let lastTime = 0;
  let lastMorph = 0;
  const cards: Card[] = [];

  function clear() {
    generation++;
    for (const card of cards) {
      card.face.material.map?.dispose();
      card.face.material.dispose();
      card.group.traverse((object) => {
        if (object instanceof T.Mesh && object !== card.face) {
          const material = object.material;
          if (Array.isArray(material)) material.forEach((item) => item.dispose());
          else material.dispose();
        }
      });
      root.remove(card.group);
    }
    cards.length = 0;
  }

  function show(nextPage: number, time: number) {
    clear();
    page = nextPage;
    born = time;
    lastTime = time;
    lastMorph = 0;
    const currentGeneration = generation;
    photos.slice(page * 8, page * 8 + 8).forEach((photo, offset) => {
      const group = new T.Group();
      const back = new T.Mesh(plane, frameMaterial.clone());
      const face = new T.Mesh(
        plane,
        new T.MeshBasicMaterial({color: '#26384a', toneMapped: false}),
      );
      back.scale.set(1, 1.18, 1);
      face.position.z = 0.012;
      group.userData.index = page * 8 + offset;
      group.add(back, face);
      root.add(group);
      const card: Card = {
        group,
        face,
        index: page * 8 + offset,
        aspect: 0.83,
        visibility: 0,
        target: new T.Vector3(),
      };
      cards.push(card);
      new T.TextureLoader().load(photo.imageUrl, (texture) => {
        if (!alive || currentGeneration !== generation) {
          texture.dispose();
          return;
        }
        texture.colorSpace = T.SRGBColorSpace;
        card.aspect = texture.image.width / texture.image.height || 0.83;
        face.material.map = texture;
        face.material.color.set(0xffffff);
        face.material.needsUpdate = true;
      });
    });
  }

  return {
    root,
    add(memory: MemoryDefinition) {
      photos.push(memory);
    },
    setMemories(items: MemoryDefinition[], nextPage: number) {
      photos = items;
      show(Math.min(nextPage, Math.max(0, Math.ceil(photos.length / 8) - 1)), performance.now() / 1000);
    },
    show,
    page: () => page,
    count: () => Math.ceil(photos.length / 8),
    update(time: number, morph: number, instant = false) {
      lastTime = time;
      lastMorph = morph;
      root.visible = morph > 0.02;
      if (!root.visible) return;

      const aspect = camera.aspect;
      const columns = aspect < 0.82 ? 2 : 4;
      const rows = Math.ceil(cards.length / columns);
      const depth = 5.9;
      const viewHeight = 2 * depth * Math.tan(camera.fov * Math.PI / 360);
      const viewWidth = viewHeight * aspect;
      const gapX = Math.min(viewWidth * 0.82 / columns, viewHeight * 0.42);
      const gapY = Math.min(viewHeight * 0.82 / Math.max(1, rows), gapX * 1.42);
      const size = Math.min(gapX * (columns === 2 ? 0.9 : 0.82), gapY * 0.76);
      const startY = viewHeight * 0.78;

      cards.forEach((card, index) => {
        const delay = index * 0.32;
        const fall = instant
          ? 1
          : T.MathUtils.smoothstep(time - born, delay, delay + 1.7);
        const visibility = instant ? morph : Math.min(fall, morph);
        card.visibility = visibility;
        const row = Math.floor(index / columns);
        const countInRow = Math.min(columns, cards.length - row * columns);
        const normalizedX = index % columns - (countInRow - 1) / 2;
        const targetY = (rows - 1) / 2 - row;
        const targetX = normalizedX * gapX;
        const targetZ = -depth - 0.12 * Math.cos(index);
        const drift = Math.sin(time * 0.55 + index * 1.7) * 0.025;
        const spiral = (1 - visibility) * (0.32 + 0.12 * Math.sin(index));
        const angle = index * 1.7 + (time - born) * 2.05;
        const width = Math.min(0.94, 1.04 * card.aspect);

        card.target.set(targetX, targetY * gapY, targetZ);
        card.face.scale.set(width, width / card.aspect, 1);
        card.group.scale.setScalar(size * (0.78 + 0.22 * visibility));
        card.group.position.set(
          targetX + Math.cos(angle) * spiral + drift,
          startY + (targetY * gapY - startY) * visibility + Math.sin(angle) * spiral * 0.3,
          targetZ + Math.sin(angle) * spiral * 0.65,
        );
        // Cards are camera children, so they stay front-facing while retaining a tiny paper tilt.
        card.group.rotation.set(
          0.018 * Math.sin(time * 0.7 + index),
          0.018 * Math.cos(time + index),
          0.035 * Math.sin(time * 0.45 + index),
        );
        card.group.visible = root.visible && visibility > 0.001;
      });
    },
    getDebugPhotos(viewport?: {left: number; top: number; width: number; height: number}): FallingPhotoDebug[] {
      return cards.map((card) => {
        const world = card.group.getWorldPosition(new T.Vector3());
        const projected = world.clone().project(camera);
        const result: FallingPhotoDebug = {
          index: card.index,
          y: world.y,
          visible: root.visible && card.group.visible,
        };
        if (viewport) {
          result.screenX = viewport.left + ((projected.x + 1) / 2) * viewport.width;
          result.screenY = viewport.top + ((1 - projected.y) / 2) * viewport.height;
        }
        return result;
      });
    },
    pick(ray: T.Raycaster) {
      if (!root.visible) return;
      const hit = ray.intersectObjects(root.children, true)[0];
      let object: T.Object3D | undefined = hit?.object;
      while (object && object !== root) {
        if (typeof object.userData.index === 'number') return object.userData.index as number;
        object = object.parent ?? undefined;
      }
      return undefined;
    },
    dispose() {
      alive = false;
      clear();
      frameMaterial.dispose();
      plane.dispose();
      camera.remove(root);
    },
  };
}
