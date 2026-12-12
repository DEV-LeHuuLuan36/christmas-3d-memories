import * as T from 'three';
import {snowfall} from './snow';
import type {Theme} from '../config';

// One draw call per particle layer. Animation lives on the GPU, not in per-frame buffers.
export function winterLights() {
  let seed = 192412;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  const root = new T.Group();
  const uniforms = {
    uTime: {value: 0},
    uIntro: {value: 0},
    uGlow: {value: 0},
    uPixels: {value: 700},
    uThemeTint: {value: new T.Color('#ffffff')},
  };

  function treeCloud() {
    const n = 5200;
    const pos: number[] = [];
    const factors: number[] = [];
    const colors: number[] = [];
    const palette = ['#f3d59b', '#fff1d0', '#ddd5c4', '#aa926d']
      .map((color) => new T.Color(color));

    for (let i = 0; i < n; i++) {
      const h = rand();
      const a = rand() * 2 * Math.PI;
      const k = rand();
      const strand = i % 5 === 0;
      const angle = strand ? 8 * Math.PI * h + rand() * 0.055 : a;
      const radius = (1 - h) ** 0.8 * (strand
        ? 2.05
        : (1.25 + 0.75 * Math.sqrt(rand())) * (0.85 + 0.15 * Math.cos(2 * Math.PI * (h * 6 + 0.13 * Math.sin(a * 4)))));

      pos.push(Math.cos(angle) * radius, h * 4.8 - 2.4, Math.sin(angle) * radius);
      factors.push(h, k, rand());
      colors.push(...palette[Math.floor(rand() * palette.length)].toArray());
    }

    const geometry = new T.BufferGeometry();
    for (const [key, data] of [['position', pos], ['factor', factors], ['color', colors]] as const) {
      geometry.setAttribute(key, new T.Float32BufferAttribute(data, 3));
    }
    const material = new T.ShaderMaterial({
      uniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        attribute vec3 factor;
        uniform float uTime, uIntro, uGlow, uPixels;
        uniform vec3 uThemeTint;
        varying vec3 tint;
        varying float opacity;
        void main() {
          vec3 p = position;
          float s;
          tint = color * uThemeTint;
          float grow = smoothstep(factor.x * .84, factor.x * .84 + .16, uIntro);
          float a = (1. - grow) * 3.8 + uTime * .06;
          p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz * (1. + (1. - grow) * .55);
          p.y -= (1. - grow) * .55;
          opacity = grow * (.47 + .52 * factor.z) * (.93 + .07 * sin(factor.x * 82. + uTime))
            * (1. + uGlow * .28);
          s = (.025 + .044 * pow(factor.y, 3.)) * (1. + uGlow * .18);
          vec4 eye = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * eye;
          gl_PointSize = clamp(s * uPixels / max(1., -eye.z), 1.4, 22.);
        }`,
      fragmentShader: `
        varying vec3 tint;
        varying float opacity;
        void main() {
          float radius = length(gl_PointCoord - .5) * 2.;
          if (radius >= 1.) discard;
          gl_FragColor = vec4(tint, (exp(-4. * radius * radius) - .0183) * opacity);
          #include <colorspace_fragment>
        }`,
    });
    const points = new T.Points(geometry, material);
    points.frustumCulled = false;
    root.add(points);
    return points;
  }

  function spiralGuide() {
    const count = 420;
    const positions: number[] = [];
    const progress: number[] = [];
    const colors: number[] = [];
    const champagne = new T.Color('#f3d59b');
    const pearl = new T.Color('#fff1d0');
    for (let i = 0; i < count; i++) {
      const p = i / (count - 1);
      const angle = p * Math.PI * 12;
      const radius = 0.35 + 0.74 * (1 - p) ** 0.65;
      positions.push(Math.cos(angle) * radius, -2.34 + p * 4.86, Math.sin(angle) * radius);
      progress.push(p, rand(), 0);
      colors.push(...(i % 4 ? champagne : pearl).toArray());
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('factor', new T.Float32BufferAttribute(progress, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const guideUniforms = {uTime: {value: 0}, uProgress: {value: 0}, uPixels: {value: 700}};
    const material = new T.ShaderMaterial({
      uniforms: guideUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        attribute vec3 factor;
        uniform float uTime, uProgress, uPixels;
        varying vec3 tint;
        varying float opacity;
        void main() {
          tint = color;
          float reveal = smoothstep(factor.x - .035, factor.x + .035, uProgress);
          float pulse = .76 + .24 * sin(uTime * 4. + factor.y * 18.);
          opacity = reveal * (.58 + .35 * pulse);
          vec3 p = position;
          float a = uTime * .18;
          p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz;
          vec4 eye = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * eye;
          gl_PointSize = clamp((.034 + .025 * factor.y) * uPixels / max(1., -eye.z), 1.2, 14.);
        }`,
      fragmentShader: `
        varying vec3 tint;
        varying float opacity;
        void main() {
          float radius = length(gl_PointCoord - .5) * 2.;
          if (radius >= 1.) discard;
          gl_FragColor = vec4(tint, (exp(-4.2 * radius * radius) - .014) * opacity);
          #include <colorspace_fragment>
        }`,
    });
    const points = new T.Points(geometry, material);
    points.frustumCulled = false;
    root.add(points);
    return {points, uniforms: guideUniforms};
  }

  const tree = treeCloud();
  const snow = snowfall();
  root.add(snow.far, snow.near);
  const guide = spiralGuide();
  const hitbox = new T.Mesh(
    new T.ConeGeometry(2.45, 5.45, 28),
    new T.MeshBasicMaterial({transparent: true, opacity: 0, depthWrite: false, color: 0xffffff}),
  );
  hitbox.position.y = 0.02;
  hitbox.userData.treeHitbox = true;
  root.add(hitbox);

  const starShape = new T.Shape();
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const radius = i % 2 ? 0.035 : 0.22;
    const x = radius * Math.cos(angle);
    const y = radius * Math.sin(angle) * 1.25;
    if (i) starShape.lineTo(x, y); else starShape.moveTo(x, y);
  }
  starShape.closePath();
  const star = new T.Mesh(
    new T.ShapeGeometry(starShape),
    new T.MeshBasicMaterial({color: '#fff1d0', side: T.DoubleSide, transparent: true}),
  );
  star.position.y = 2.54;
  root.add(star);

  const giftBox = new T.Group();
  const giftBody = new T.Mesh(
    new T.BoxGeometry(.56, .42, .56),
    new T.MeshBasicMaterial({color:'#b98367', transparent:true, opacity:.96}),
  );
  const giftRibbon = new T.Mesh(
    new T.BoxGeometry(.1, .46, .62),
    new T.MeshBasicMaterial({color:'#f3d59b', transparent:true, opacity:.95}),
  );
  giftBox.add(giftBody, giftRibbon);
  giftBox.position.set(0, -2.35, .15);
  root.add(giftBox);
  const giftHitbox = new T.Mesh(
    new T.BoxGeometry(.9, .8, .9),
    new T.MeshBasicMaterial({transparent:true, opacity:0, depthWrite:false}),
  );
  giftHitbox.position.copy(giftBox.position);
  root.add(giftHitbox);

  const wing = new T.Shape();
  wing.moveTo(0, 0);
  wing.bezierCurveTo(.08, .08, .27, .22, .25, .09);
  wing.bezierCurveTo(.24, .025, .17, -.015, .12, -.02);
  wing.bezierCurveTo(.18, -.13, .07, -.16, 0, 0);
  const wingGeo = new T.ShapeGeometry(wing, 10);
  const range = (lo: number, hi: number) => lo + rand() * (hi - lo);
  const phase = () => rand() * Math.PI * 2;
  const butterflies = Array.from({length: 20}, (_, i) => {
    const body = new T.Group();
    const material = new T.MeshBasicMaterial({
      color: new T.Color().setHSL(((i * 7) % 20 + rand()) / 20, range(.58,.84), range(.68,.84), T.SRGBColorSpace),
      side: T.DoubleSide,
      transparent: true,
      opacity: .85,
    });
    const left = new T.Mesh(wingGeo, material);
    const right = left.clone();
    right.scale.x = -1;
    body.add(left, right);
    root.add(body);
    const baseY = range(-2.1, 2.8);
    const h = T.MathUtils.clamp((baseY + 2.4) / 4.8, 0, 1);
    const radius = i % 2 === 0 ? 2.05 * (1 - h) ** .8 + range(.25, 1.1) : 2.05 + range(1.4, 4.2);
    const angle0 = phase(), angularSpeed = range(.07, .15) * (rand() < .5 ? -1 : 1);
    const bobAmp = range(.18, .55), bobFreq = range(.35, .65), bobPhase = phase();
    const wingFlapFreq = range(3,4.8), wingPhase = phase(), scale = range(.75, 1.25);
    function fly(t: number, intro: number) {
      const a = angle0 + t * angularSpeed;
      body.position.set(radius * Math.cos(a), baseY + bobAmp * Math.sin(t * bobFreq + bobPhase), radius * Math.sin(a));
      body.rotation.set(.25, -a + .6, .25 * Math.sin(a));
      body.scale.setScalar(scale * Math.max(intro, .12));
      left.rotation.y = .30 + .67 * Math.sin(t * wingFlapFreq + wingPhase);
      right.rotation.y = -left.rotation.y;
    }
    fly(0, 0);
    return {body, fly, material, angularSpeed, bobFreq, wingFlapFreq};
  });

  const dustCount = 48;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustLife = new Float32Array(dustCount);
  const dustVelocity = Array.from({length:dustCount}, () => new T.Vector3());
  const dustGeometry = new T.BufferGeometry();
  dustGeometry.setAttribute('position', new T.BufferAttribute(dustPositions, 3));
  const dustMaterial = new T.PointsMaterial({color:'#fff1d0', size:.09, transparent:true, opacity:.8, depthWrite:false, toneMapped:false});
  const dust = new T.Points(dustGeometry, dustMaterial);
  dust.frustumCulled = false;
  root.add(dust);
  let dustCursor = 0;
  const emitDust = (position: T.Vector3) => {
    for (let n = 0; n < 8; n++) {
      const i = dustCursor++ % dustCount;
      dustPositions[i*3] = position.x;
      dustPositions[i*3+1] = position.y;
      dustPositions[i*3+2] = position.z;
      dustLife[i] = .5;
      dustVelocity[i].set((rand()-.5)*.55, .25+rand()*.65, (rand()-.5)*.55);
    }
    dustGeometry.attributes.position.needsUpdate = true;
  };

  const themeTint = (theme: Theme) => {
    if (theme === 'rose') return '#fff0e8';
    if (theme === 'arctic') return '#dff3ff';
    if (theme === 'evergreen') return '#dff3dc';
    return '#ffffff';
  };
  const themeAccent = (theme: Theme) => {
    if (theme === 'rose') return '#e4a9a9';
    if (theme === 'arctic') return '#ccecff';
    if (theme === 'evergreen') return '#b9d7b0';
    return '#fff1d0';
  };

  return {
    root,
    tree,
    hitbox,
    star,
    giftHitbox,
    giftBox,
    emitDust,
    snowState: snow.state,
    disposeSnowTextures: snow.disposeTextures,
    butterflyPositions: (camera: T.Camera) => butterflies.map(({body, material, angularSpeed, bobFreq, wingFlapFreq}) => {
      const {x,y,z} = body.position;
      const projected = body.position.clone().project(camera);
      return {x,y,z, ndcX: projected.x, ndcY: projected.y, color:material.color.getHexString(), angularSpeed, bobFreq, wingFlapFreq};
    }),
    resize(height: number, mobile: boolean) {
      uniforms.uPixels.value = height * 1.3;
      guide.uniforms.uPixels.value = height * 1.3;
      tree.geometry.setDrawRange(0, mobile ? 2600 : 5200);
      snow.resize(mobile);
      guide.points.geometry.setDrawRange(0, mobile ? 240 : 420);
    },
    update(t: number, intro: number, camera: T.Camera, glow = 0, guideVisible = true) {
      snow.update(t);
      uniforms.uTime.value = t;
      uniforms.uIntro.value = intro;
      uniforms.uGlow.value = glow;
      guide.uniforms.uTime.value = t;
      guide.uniforms.uProgress.value = intro;
      guide.points.visible = guideVisible && intro > 0.002 && intro < 1.02;
      star.quaternion.copy(camera.quaternion);
      star.material.opacity = T.MathUtils.smoothstep(intro, .85, 1) * (.82 + glow * .18);
      star.visible = star.material.opacity > .001;
      star.scale.setScalar(1 + glow * .08);
      butterflies.forEach(butterfly => butterfly.fly(t, intro));
      for (let i=0; i<dustCount; i++) {
        if (dustLife[i] <= 0) continue;
        dustLife[i] -= .016;
        dustPositions[i*3] += dustVelocity[i].x * .016;
        dustPositions[i*3+1] += dustVelocity[i].y * .016;
        dustPositions[i*3+2] += dustVelocity[i].z * .016;
      }
      dustGeometry.attributes.position.needsUpdate = true;
      dustMaterial.opacity = .8;
    },
    setTheme(theme: Theme) {
      uniforms.uThemeTint.value.set(themeTint(theme));
      const accent = themeAccent(theme);
      (star.material as T.MeshBasicMaterial).color.set(accent);
      (giftBody.material as T.MeshBasicMaterial).color.set(theme === 'evergreen' ? '#5d8a67' : theme === 'arctic' ? '#7aa8c2' : theme === 'rose' ? '#ad6f76' : '#b98367');
      (giftRibbon.material as T.MeshBasicMaterial).color.set(accent);
    },
  };
}
