import * as T from 'three';
import type {MemoryDefinition} from '../config';

const random = T.MathUtils.randFloat;
function makeCard(memory: MemoryDefinition) {
  const geometry = new T.PlaneGeometry(1, 1);
  const material = new T.MeshBasicMaterial({color: '#eee8d9', toneMapped: false, fog: false, transparent: true, depthWrite: false});
  const mesh = new T.Mesh(geometry, material);
  const image = new Image();
  image.crossOrigin = 'anonymous';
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
    mesh, id: memory.id, angle: 0, radius: 0, baseY: 0,
    target: new T.Vector3(), from: new T.Vector3(), blend: 1, elapsed: 0,
    fallLateral: 0, fallY: 0, depthBehind: 0,
    swayAmp: random(.2,.38), swayFreq: random(.4,.7), fallSpeed: random(.36,.58), swayPhase: random(0, Math.PI * 2),
    dispose() { image.onload = null; mesh.removeFromParent(); material.map?.dispose(); material.dispose(); geometry.dispose(); },
  };
}

type Card = ReturnType<typeof makeCard>;
export type PhotoEffectMode = 'orbit' | 'fall';
export type PhotoPick = {index: number; distance: number};
const goldenAngle = 2.3999632;

export function photoDisplay(camera: T.PerspectiveCamera) {
  const root = new T.Group();
  root.visible = false;
  let cards: Card[] = [];
  let hover: number | undefined;
  let alpha = 0;

  const frustum = new T.Frustum();
  const viewProjection = new T.Matrix4();
  // Tree center is the scene origin. Rebuild the horizontal basis after OrbitControls updates.
  const behind = new T.Vector3(), right = new T.Vector3();
  function refreshBounds() {
    behind.set(-camera.position.x, 0, -camera.position.z).normalize();
    right.set(-behind.z, 0, behind.x);
    frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  }
  // Solve the camera's top/bottom plane equation along the world vertical.
  function edgeY(plane: T.Plane, card: Card) {
    const {x, z} = card.target;
    return (-plane.constant - plane.normal.x*x - plane.normal.z*z) / plane.normal.y;
  }
  const topY = (card: Card) => edgeY(frustum.planes[3], card) + 1;
  const bottomY = (card: Card) => edgeY(frustum.planes[2], card) - 1.2;

  function orbitPosition(c: Card) {
    c.target.set(Math.cos(c.angle)*c.radius, c.baseY + .14*Math.sin(1.1*c.elapsed + c.swayPhase), Math.sin(c.angle)*c.radius);
  }
  function laneSpread(depth: number) {
    return Math.min(3.5, .8*(camera.position.length()+depth)*Math.tan(T.MathUtils.degToRad(camera.fov/2))*camera.aspect);
  }
  function placeFallXZ(c: Card) {
    const lateral = c.fallLateral + Math.sin(c.elapsed*c.swayFreq + c.swayPhase)*c.swayAmp;
    c.target.copy(right).multiplyScalar(lateral).addScaledVector(behind, c.depthBehind);
  }
  function startCard(c: Card, i: number, count: number, mode: PhotoEffectMode, rank: number | undefined, blend: boolean) {
    c.from.copy(c.mesh.position);
    c.blend = blend ? 0 : 1;
    // Transparent foliage has no depth writes: draw the rain layer before the canopy.
    c.mesh.renderOrder = mode === 'fall' ? -1 : 0;
    if (mode === 'orbit') {
      const h = count === 1 ? .5 : .15 + .7*i/(count-1);
      c.baseY = 4.8*h-2.4;
      c.angle = goldenAngle*i;
      c.radius = 2.05*(1-h)**.8 + .9 + .5*((i*.618034)%1);
      orbitPosition(c);
    } else {
      const lane = (i%2 ? -1 : 1)*(.26+.72*((i*.618034)%1));
      // Keep the blend origin in camera coordinates as well; never interpolate through the foreground.
      const lateral = c.from.dot(right), depth = T.MathUtils.clamp(c.from.dot(behind), 0, 3.2);
      c.from.set(lateral, c.from.y, depth);
      c.depthBehind = random(0, 3.2);
      c.fallLateral = lane * laneSpread(c.depthBehind);
      placeFallXZ(c);
      const bottom = bottomY(c), height = topY(c) - bottom;
      const slot = (height + Math.max(2.5, count * .9)) / count;
      // Uploads join the visible upper part without rearranging existing cards.
      c.fallY = rank === undefined ? bottom + height * .78 : bottom + (rank + random(-.2,.2)) * slot;
      c.target.y = c.fallY;
    }
    if (!blend) c.mesh.position.copy(c.target);
  }
  function respawn(c: Card) {
    const previous = cards.reduce<Card | undefined>((highest, item) =>
      item !== c && (!highest || item.fallY > highest.fallY) ? item : highest, undefined);
    c.depthBehind = random(0,3.2);
    c.fallLateral = (previous && previous.fallLateral > 0 ? -1 : 1) * random(.3,.95) * laneSpread(c.depthBehind);
    placeFallXZ(c);
    c.fallY = Math.max(topY(c) + .8, (previous?.fallY ?? -Infinity) + random(1.4,2));
  }
  return {
    root,
    setMemories(items: MemoryDefinition[], mode: PhotoEffectMode) {
      const previous = new Map(cards.map(card => [card.id, card]));
      const layoutChanged = items.length !== cards.length || items.some((item,i) => item.id !== cards[i].id);
      refreshBounds();
      cards = items.map((item, i) => {
        let card = previous.get(item.id);
        if (card) {
          previous.delete(item.id);
          if (layoutChanged && mode === 'orbit') startCard(card,i,items.length,mode,0,root.visible);
        }
        else {
          card = makeCard(item);
          root.add(card.mesh);
          startCard(card,i,items.length,mode,undefined,false);
        }
        card.mesh.userData.index = i;
        return card;
      });
      previous.forEach(card => card.dispose());
      hover = undefined;
    },
    start(mode: PhotoEffectMode) {
      refreshBounds();
      const ranks = cards.map((_, i) => i);
      if (mode === 'fall') for (let i = ranks.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ranks[i], ranks[j]] = [ranks[j], ranks[i]];
      }
      cards.forEach((c,i) => startCard(c,i,cards.length,mode,ranks[i],root.visible));
    },
    hover(index?: number) { hover = index; },
    update(dt: number, active: boolean, mode: PhotoEffectMode, paused: boolean) {
      if (paused || (!active && !root.visible)) return;
      alpha = T.MathUtils.clamp(alpha + (active ? 1 : -1)*dt/.5, 0, 1);
      root.visible = alpha > 0;
      refreshBounds();
      cards.forEach((card,i) => {
        const mesh = card.mesh;
        const step = mode === 'fall' ? Math.min(dt, .05) : dt;
        card.elapsed += step;
        if (mode === 'orbit') {
          card.angle += .28*step;
          orbitPosition(card);
        } else {
          placeFallXZ(card);
          card.fallY -= card.fallSpeed * step;
          if (card.fallY < bottomY(card)) respawn(card);
          card.target.y = card.fallY;
        }
        if (card.blend < 1) {
          card.blend = Math.min(1, card.blend + dt / (mode === 'fall' ? .35 : .5));
          if (mode === 'fall') {
            mesh.position.copy(right).multiplyScalar(card.from.x).addScaledVector(behind, card.from.z);
            mesh.position.y = card.from.y;
          } else mesh.position.copy(card.from);
          mesh.position.lerp(card.target, T.MathUtils.smoothstep(card.blend, 0, 1));
        } else {
          mesh.position.copy(card.target);
        }
        mesh.lookAt(camera.position);
        mesh.rotateZ(mode === 'fall' ? .08 * Math.sin(card.elapsed * card.swayFreq + card.swayPhase)
          : .08*Math.sin(card.elapsed+card.swayPhase));
        const size = .46*(hover === i ? 1.12 : 1);
        mesh.scale.set(size,size*280/256,1);
        mesh.material.opacity = alpha*(mode === 'orbit' && mesh.position.z < 0 ? .65 : 1);
      });
    },
    getDebugPhotos(viewport: DOMRect) {
      return cards.map((card, index) => {
        const {mesh, angle, baseY, fallSpeed, swayAmp, swayFreq, fallLateral} = card;
        const pos = mesh.getWorldPosition(new T.Vector3()).project(camera);
        const {x, y, z} = mesh.position;
        const opacity = mesh.material.opacity;
        return {index, x, y, z, angle, baseY, fallSpeed, swayAmp, swayFreq, fallLateral, bottom:bottomY(card), top:topY(card), opacity, visible: root.visible && opacity > .01 && Math.abs(pos.x) <= 1 && Math.abs(pos.y) <= 1,
          screenX: viewport.left+(1+pos.x)*viewport.width/2, screenY: viewport.top+(1-pos.y)*viewport.height/2};
      });
    },
    pick(ray: T.Raycaster): PhotoPick | undefined {
      if (!root.visible) return;
      const hit = ray.intersectObjects(cards.map(card => card.mesh), false)
        .find(item => (item.object as T.Mesh).material instanceof T.MeshBasicMaterial
          && (item.object as T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>).material.opacity > .05);
      return hit ? {index: hit.object.userData.index as number, distance: hit.distance} : undefined;
    },
    dispose() { cards.forEach(card => card.dispose()); root.removeFromParent(); },
  };
}
