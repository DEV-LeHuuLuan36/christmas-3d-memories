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
    mesh, id: memory.id, angle: 0, radius: 0, baseY: 0,
    target: new T.Vector3(), from: new T.Vector3(), blend: 1, elapsed: 0,
    baseX: 0, baseZ: 0, windX: 1, windZ: 0,
    swayAmp: random(.07,.16), swayFreq: random(.6,1), fallSpeed: random(.9,1.4), swayPhase: random(0, Math.PI * 2),
    dispose() { image.onload = null; mesh.removeFromParent(); material.map?.dispose(); material.dispose(); geometry.dispose(); },
  };
}

type Card = ReturnType<typeof makeCard>;
export type PhotoEffectMode = 'orbit' | 'fall';
const goldenAngle = 2.3999632;
// A conservative bounding radius for the tilted, hovered Polaroid.
const cardExtent = .42;


export function photoDisplay(camera: T.PerspectiveCamera) {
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
    const {x, z} = card.target;
    return (-cardExtent - plane.constant - plane.normal.x*x - plane.normal.z*z) / plane.normal.y;
  }
  function orbitPosition(c: Card) {
    c.target.set(Math.cos(c.angle)*c.radius, c.baseY + .14*Math.sin(1.1*c.elapsed + c.swayPhase), Math.sin(c.angle)*c.radius);
  }
  // Use the camera's horizontal axes at launch, then keep each lane in world space.
  function fallLane(c: Card, lane: number, depth: number) {
    const facing = Math.atan2(camera.position.x, camera.position.z);
    c.windX = Math.cos(facing); c.windZ = -Math.sin(facing);
    const spread = Math.min(3.5, .8*(camera.position.length()-depth)*Math.tan(T.MathUtils.degToRad(camera.fov/2))*camera.aspect);
    c.baseX = c.windX * lane * spread - c.windZ * depth;
    c.baseZ = c.windZ * lane * spread + c.windX * depth;
    c.target.x = c.baseX; c.target.z = c.baseZ;
  }
  function startCard(c: Card, i: number, count: number, mode: PhotoEffectMode, batch: number, blend: boolean) {
    c.from.copy(c.mesh.position);
    c.blend = blend ? 0 : 1;
    if (mode === 'orbit') {
      const h = count === 1 ? .5 : .15 + .7*i/(count-1);
      c.baseY = 4.8*h-2.4;
      c.angle = goldenAngle*i;
      c.radius = 2.05*(1-h)**.8 + .9 + .5*((i*.618034)%1);
      orbitPosition(c);
    } else {
      const lane = (i%2 ? -1 : 1)*(.26+.72*((i*.618034)%1));
      fallLane(c, lane, .8+1.8*((i*.414214)%1));
      c.target.y = edgeY(frustum.planes[3], c) + (batch % 12)*.48;
    }
    if (!blend) c.mesh.position.copy(c.target);
  }
  function respawn(c: Card) {
    // Choose the best-separated candidate among several lanes near the entry edge.
    let best = -1, lane = 0;
    const depth = random(.8,2.6);
    for (let i=0; i<8; i++) {
      const candidate = (i%2 ? -1 : 1)*random(.24,.98);
      fallLane(c,candidate,depth);
      let nearest = Infinity;
      for (const other of cards) if (other !== c && Math.abs(other.target.y-edgeY(frustum.planes[3],other)) < 3)
        nearest = Math.min(nearest, Math.hypot(c.baseX-other.baseX,c.baseZ-other.baseZ));
      if (nearest > best) { best = nearest; lane = candidate; }
    }
    fallLane(c,lane,depth);
    c.target.y = edgeY(frustum.planes[3],c)+random(.4,2);
  }
  return {
    root,
    setMemories(items: MemoryDefinition[], mode: PhotoEffectMode) {
      const previous = new Map(cards.map(card => [card.id, card]));
      const layoutChanged = items.length !== cards.length || items.some((item,i) => item.id !== cards[i].id);
      refreshBounds();
      let added = 0;
      cards = items.map((item, i) => {
        let card = previous.get(item.id);
        if (card) {
          previous.delete(item.id);
          if (layoutChanged && mode === 'orbit') startCard(card,i,items.length,mode,0,root.visible);
        }
        else {
          card = makeCard(item);
          root.add(card.mesh);
          startCard(card,i,items.length,mode,added++,false);
        }
        card.mesh.userData.index = i;
        return card;
      });
      previous.forEach(card => card.dispose());
      hover = undefined;
    },
    start(mode: PhotoEffectMode) {
      refreshBounds();
      cards.forEach((c,i) => startCard(c,i,cards.length,mode,i,root.visible));
    },
    hover(index?: number) { hover = index; },
    update(dt: number, active: boolean, mode: PhotoEffectMode, still: boolean, paused: boolean) {
      if (paused || (!active && !root.visible)) return;
      alpha = T.MathUtils.clamp(alpha + (active ? 1 : -1)*dt/.5, 0, 1);
      root.visible = alpha > 0;
      refreshBounds();
      cards.forEach((card,i) => {
        const mesh = card.mesh;
        const step = still ? 0 : dt;
        card.elapsed += step;
        if (mode === 'orbit') {
          card.angle += .28*step;
          orbitPosition(card);
        } else {
          const sway = card.swayAmp*Math.sin(card.elapsed*card.swayFreq+card.swayPhase);
          card.target.x = card.baseX + card.windX*sway;
          card.target.z = card.baseZ + card.windZ*sway;
          card.target.y -= card.fallSpeed*step;
          if (still) card.target.y = 1.9-3.8*((i*.754877)%1);
          else if (card.target.y < edgeY(frustum.planes[2],card)) respawn(card);
        }
        card.blend = Math.min(1,card.blend+dt/.5);
        mesh.position.lerpVectors(card.from,card.target,T.MathUtils.smoothstep(card.blend,0,1));
        mesh.lookAt(camera.position);
        mesh.rotateZ(.08*Math.sin(card.elapsed+card.swayPhase));
        const size = .46*(hover === i ? 1.12 : 1);
        mesh.scale.set(size,size*280/256,1);
        mesh.material.opacity = alpha*(mode === 'orbit' && mesh.position.z < 0 ? .65 : 1);
      });
    },
    getDebugPhotos(viewport: DOMRect) {
      return cards.map(({mesh, angle, baseY}, index) => {
        const pos = mesh.getWorldPosition(new T.Vector3()).project(camera);
        const {x, y, z} = mesh.position;
        const opacity = mesh.material.opacity;
        return {index, x, y, z, angle, baseY, opacity, visible: root.visible && opacity > .01 && Math.abs(pos.x) <= 1 && Math.abs(pos.y) <= 1,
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
