import * as T from 'three';
import type {MemoryDefinition} from '../config';

const random = T.MathUtils.randFloat;
function makeCard(memory: MemoryDefinition) {
  const geometry = new T.PlaneGeometry(1, 1);
  const material = new T.MeshBasicMaterial({color: '#eee8d9', toneMapped: false, fog: false, transparent: true, depthWrite: false});
  const mesh = new T.Mesh(geometry, material);
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 280;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#eee8d9';
    ctx.fillRect(0, 0, 256, 280);
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    ctx.drawImage(image, (image.naturalWidth-side)/2, (image.naturalHeight-side)/2, side, side, 8, 8, 240, 240);
    material.map = new T.CanvasTexture(canvas);
    material.map.colorSpace = T.SRGBColorSpace;
    material.color.set(0xffffff);
    material.needsUpdate = true;
  };
  image.src = memory.imageUrl;
  return {
    mesh, id: memory.id, isDefault: memory.isDefault, angle: 0, radius: 0,
    angularSpeed: random(.22, .32), fallSpeed: 1, swayPhase: random(0, Math.PI * 2),
    dispose() { image.onload = null; mesh.removeFromParent(); material.map?.dispose(); material.dispose(); geometry.dispose(); },
  };
}

type Card = ReturnType<typeof makeCard>;
const treeOuterRadius = 2.05;
// A conservative bounding radius for the tilted, hovered Polaroid.
const cardExtent = .42;
const radiusFor = (i: number) => treeOuterRadius + .75 + ((i * .6180339) % 1) * 1.5;

export function photoRain(camera: T.PerspectiveCamera) {
  const root = new T.Group();
  root.visible = false;
  let cards: Card[] = [];
  let hover: number | undefined;
  let alpha = 0;

  const frustum = new T.Frustum();
  const viewProjection = new T.Matrix4();
  function refreshBounds() {
    frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  }
  // Solve the camera's top/bottom plane equation along the world vertical.
  function edgeY(plane: T.Plane, card: Card) {
    const {x, z} = card.mesh.position;
    return (-cardExtent - plane.constant - plane.normal.x*x - plane.normal.z*z) / plane.normal.y;
  }
  function orbit(card: Card) {
    const r = card.radius + .045 * Math.sin(card.swayPhase + 3*card.angle);
    card.mesh.position.x = Math.cos(card.angle) * r;
    card.mesh.position.z = Math.sin(card.angle) * r;
  }
  function launch(card: Card, i: number, batchIndex: number) {
    // Start uploads on the near arc so a portrait camera sees them quickly.
    const facing = Math.atan2(camera.position.z, camera.position.x);
    card.angle = card.isDefault
      ? i * 2.3999632
      : facing + .8 * Math.sin(i * 2.3999632);
    card.radius = radiusFor(i);
    orbit(card);
    card.fallSpeed = .85 + .5 * T.MathUtils.clamp((card.mesh.position.z / card.radius + 1) / 2, 0, 1);
    refreshBounds();
    card.mesh.position.y = edgeY(frustum.planes[3], card) + ((batchIndex * .754877) % 1) * 3.2;
  }
  return {
    root,
    setMemories(items: MemoryDefinition[]) {
      const previous = new Map(cards.map(card => [card.id, card]));
      let added = 0;
      cards = items.map((item, i) => {
        let card = previous.get(item.id);
        if (card) previous.delete(item.id);
        else {
          card = makeCard(item);
          root.add(card.mesh);
          launch(card, i, added++);
        }
        card.mesh.userData.index = i;
        return card;
      });
      previous.forEach(card => card.dispose());
      hover = undefined;
    },
    restart() { if (!root.visible) cards.forEach((c, i) => launch(c, i, i)); },
    hover(index?: number) { hover = index; },
    update(dt: number, active: boolean, still: boolean, paused: boolean) {
      if (!active && !root.visible) return;
      alpha = active ? 1 : Math.max(0, alpha - dt / .6);
      root.visible = alpha > 0;
      refreshBounds();
      cards.forEach((card, i) => {
        const mesh = card.mesh;
        const step = paused || still ? 0 : dt * (hover === i ? .08 : 1);
        card.angle += card.angularSpeed * step;
        mesh.position.y -= card.fallSpeed * step;
        orbit(card);
        if (mesh.position.y < edgeY(frustum.planes[2], card)) {
          card.angle += random(.6, Math.PI);
          orbit(card);
          mesh.position.y = edgeY(frustum.planes[3], card) + random(.4, 2);
        }
        if (still && !paused && mesh.position.y >= edgeY(frustum.planes[3], card) - .01) {
          mesh.position.y = 1.9 - ((i * .754877) % 1) * 3.8;
        }
        mesh.lookAt(camera.position);
        mesh.rotateZ(.08 * Math.sin(2 * card.angle));
        const size = .46 * (hover === i ? 1.12 : 1);
        mesh.scale.set(size, size * 280/256, 1);
        mesh.material.opacity = alpha * (.6 + .4 * T.MathUtils.smoothstep(mesh.position.z, -.15, .15));
      });
    },
    getDebugPhotos(viewport: DOMRect) {
      return cards.map(({mesh, angle}, index) => {
        const pos = mesh.getWorldPosition(new T.Vector3()).project(camera);
        const {x, y, z} = mesh.position;
        const opacity = mesh.material.opacity;
        return {index, x, y, z, angle, opacity, visible: root.visible && opacity > .01 && Math.abs(pos.x) <= 1 && Math.abs(pos.y) <= 1,
          screenX: viewport.left+(1+pos.x)*viewport.width/2, screenY: viewport.top+(1-pos.y)*viewport.height/2};
      });
    },
    pick(ray: T.Raycaster): number | undefined {
      if (!root.visible) return;
      return ray.intersectObjects(cards.map(card => card.mesh), false)
        .find(hit => (hit.object as T.Mesh).material instanceof T.MeshBasicMaterial
          && (hit.object as T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>).material.opacity > .05)
        ?.object.userData.index;
    },
    dispose() { cards.forEach(card => card.dispose()); root.removeFromParent(); },
  };
}
