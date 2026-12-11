import * as T from 'three';
import type {MemoryDefinition} from '../config';

const random = T.MathUtils.randFloat;
function makeCard(memory: MemoryDefinition) {
  const geometry = new T.PlaneGeometry(1, 1);
  const material = new T.MeshBasicMaterial({color: '#eee8d9', toneMapped: false, fog: false});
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
  return {mesh, id: memory.id, depth: random(3.9, 5.3), speed: random(.45,.85), phase: random(0,2*Math.PI),
    freq: random(.45,.85), amp: random(.045,.09), lane: 0, stagger: 0, age: 0, fresh: true,
    dispose() { image.onload = null; mesh.removeFromParent(); material.map?.dispose(); material.dispose(); geometry.dispose(); },
  };
}

type Card = ReturnType<typeof makeCard>;
export function photoRain(camera: T.PerspectiveCamera) {
  const root = new T.Group();
  root.visible = false;
  camera.add(root);
  let cards: Card[] = [];
  let hover: number | undefined;
  const view = new T.Vector2();

  function stage(batch: Card[]) {
    batch.forEach((card,i) => {
      // Interleave left and right lanes so successive arrivals don't form a column.
      const lane = Math.floor(i/2) + (i%2)*Math.ceil(batch.length/2);
      card.lane = 2*(lane + random(.25,.75))/batch.length - 1;
      card.fresh = true;
      card.stagger = i*.42;
    });
  }
  function respawnLane(card: Card) {
    const neighbors = cards.filter(c => c !== card && c.mesh.position.y > 0);
    let best = random(-1,1), clearance = -1;
    for (let i=0; i<8; i++) {
      const lane = random(-1,1);
      const gap = neighbors.reduce((d,c) => Math.min(d,Math.abs(c.lane-lane)),2);
      if (gap > clearance) { best = lane; clearance = gap; }
    }
    return best;
  }
  return {
    setMemories(items: MemoryDefinition[]) {
      const previous = new Map(cards.map(card => [card.id,card]));
      const added: Card[] = [];
      cards = items.map((item,index) => {
        let card = previous.get(item.id);
        if (card) previous.delete(item.id);
        else { card = makeCard(item); root.add(card.mesh); added.push(card); }
        card.mesh.userData.index = index;
        return card;
      });
      previous.forEach(card => card.dispose());
      stage(added);
      hover = undefined;
    },
    restart() { stage(cards); },
    hover(index?: number) { hover = index; },
    update(dt: number, open: boolean, still: boolean, paused: boolean) {
      root.visible = open;
      if (!open || paused) return;
      cards.forEach((card,index) => {
        camera.getViewSize(card.depth, view);
        const width = Math.min(view.x*.14,view.y*.145);
        const half = view.y/2, bottom = -half-width*.65;
        const mesh = card.mesh;
        if (card.fresh) {
          mesh.position.y = still ? half * (.8-1.6*((index*.618)%1)) : half + card.stagger;
          card.fresh = false;
        }
        const delta = still ? 0 : dt * (hover === index ? .08 : 1);
        card.age += delta;
        mesh.position.y -= card.speed * delta;
        if (mesh.position.y < bottom) {
          mesh.position.y = half + random(.5,2.5);
          card.lane = respawnLane(card);
        }
        const angle = card.age*card.freq + card.phase;
        mesh.position.x = card.lane*Math.max(0,(view.x-width*1.25)/2-card.amp) + Math.sin(angle)*card.amp;
        mesh.position.z = -card.depth;
        mesh.rotation.set(0, .12*Math.cos(angle), .14*Math.sin(angle));
        const size = width*(hover === index ? 1.12 : 1);
        mesh.scale.set(size,size*280/256,1);
      });
    },
    getDebugPhotos(viewport: DOMRect) {
      return cards.map(({mesh},index) => {
        const pos = mesh.getWorldPosition(new T.Vector3()).project(camera);
        return {index, y: mesh.position.y, visible:root.visible && Math.abs(pos.y)<=1,
          screenX: viewport.left+(1+pos.x)*viewport.width/2, screenY:viewport.top+(1-pos.y)*viewport.height/2};
      });
    },
    pick(ray: T.Raycaster): number | undefined {
      return root.visible ? ray.intersectObjects(root.children,false)[0]?.object.userData.index : undefined;
    },
    dispose() { cards.forEach(card => card.dispose()); root.removeFromParent(); },
  };
}
