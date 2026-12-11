import * as T from 'three';

function texture(flake: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(64, 64);
  if (flake) {
    ctx.strokeStyle = ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(0, -55);
      for (const y of [-21, -37]) {
        ctx.moveTo(-11, y - 10); ctx.lineTo(0, y); ctx.lineTo(11, y - 10);
      }
      ctx.stroke(); ctx.rotate(Math.PI / 3);
    }
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
  } else {
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 63);
    gradient.addColorStop(0, '#fff'); gradient.addColorStop(.55, '#fff');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient; ctx.fillRect(-64, -64, 128, 128);
  }
  return new T.CanvasTexture(canvas);
}

// One dynamic buffer and one draw call per depth layer; no per-frame allocations.
function layer(near: boolean) {
  const count = near ? 450 : 1200;
  const positions = new Float32Array(count * 3);
  const speed = new Float32Array(count), phase = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const radius = near ? 3 + Math.random() * 6 : 8 + Math.random() * 8;
    positions.set([Math.cos(a)*radius, Math.random()*18-9, Math.sin(a)*radius], i*3);
    speed[i] = near ? .32 + Math.random()*.23 : .15 + Math.random()*.15;
    phase[i] = Math.random() * Math.PI * 2;
  }
  const initial = positions.slice();
  const geometry = new T.BufferGeometry();
  const coords = new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', coords);
  const map = texture(near);
  const points = new T.Points(geometry, new T.PointsMaterial({map, size: near ? .48 : .22,
    color: near ? '#ffffff' : '#e6f0ff', opacity: near ? .92 : .78, transparent: true,
    depthWrite: false, toneMapped: false, fog: false}));
  points.frustumCulled = false;
  function resize(mobile: boolean) { geometry.setDrawRange(0, mobile ? (near ? 220 : 600) : count); }
  function update(t: number) {
    for (let i = 0; i < geometry.drawRange.count; i++) {
      const k = i*3;
      positions[k] = initial[k] + .24 * Math.sin(t*.5 + phase[i]);
      positions[k+1] = 9 - ((9 - initial[k+1] + t * speed[i]) % 18);
    }
    coords.needsUpdate = true;
  }
  resize(false);
  return {points, resize, update, map, coords};
}

export function snowfall() {
  const far = layer(false), near = layer(true);
  return {
    far: far.points, near: near.points,
    resize(mobile: boolean) { far.resize(mobile); near.resize(mobile); },
    update(time: number) { far.update(time); near.update(time); },
    state: () => ({farCount: far.points.geometry.drawRange.count, nearCount: near.points.geometry.drawRange.count,
      farY: far.coords.getY(0), nearY: near.coords.getY(0)}),
    disposeTextures() { far.map.dispose(); near.map.dispose(); },
  };
}
