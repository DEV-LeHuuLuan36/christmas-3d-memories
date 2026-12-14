import * as T from 'three';
import {snowfall} from './snow';
import {THEME_COLORS, type Theme} from '../config';

// One draw call per particle layer. Animation lives on the GPU, not in per-frame buffers.
export function winterLights() {
  let seed = 192412;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  const root = new T.Group();
  const treeGroup = new T.Group();
  root.add(treeGroup);
  const uniforms = {
    uTime: {value: 0},
    uReveal: {value: -0.12},
    uGlobalAlpha: {value: 1},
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
        uniform float uTime, uReveal, uGlobalAlpha, uGlow, uPixels;
        uniform vec3 uThemeTint;
        varying vec3 tint;
        varying float opacity;
        void main() {
          vec3 p = position;
          float s;
          tint = color * uThemeTint;
          float alpha = smoothstep(factor.x - .08, factor.x + .06, uReveal);
          opacity = alpha * uGlobalAlpha * (.47 + .52 * factor.z) * (.93 + .07 * sin(factor.x * 82. + uTime))
            * (1. + uGlow * .12);
          s = (.025 + .044 * pow(factor.y, 3.)) * (1. + uGlow * .06);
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
    treeGroup.add(points);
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
    const guideUniforms = {
      uTime: {value: 0},
      uReveal: {value: -0.12},
      uGlobalAlpha: {value: 1},
      uPixels: {value: 700},
    };
    const material = new T.ShaderMaterial({
      uniforms: guideUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        attribute vec3 factor;
        uniform float uTime, uReveal, uGlobalAlpha, uPixels;
        varying vec3 tint;
        varying float opacity;
        void main() {
          tint = color;
          float reveal = smoothstep(factor.x - .08, factor.x + .06, uReveal);
          float sparkAlpha = smoothstep(-.08, .08, uReveal)
            * (1. - smoothstep(.88, 1.08, uReveal));
          float leadingY = clamp(uReveal, 0.0, 1.0);
          float leadingSpark = (1. - smoothstep(.01, .09, abs(factor.x - leadingY))) * sparkAlpha;
          float pulse = .76 + .24 * sin(uTime * 4. + factor.y * 18.);
          opacity = (reveal + leadingSpark * .35) * uGlobalAlpha * (.58 + .35 * pulse);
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
    treeGroup.add(points);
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
  treeGroup.add(hitbox);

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
  treeGroup.add(star);
  star.visible = true;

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

  const fireworkCount = 240;
  const fireworkPositions = new Float32Array(fireworkCount * 3);
  const fireworkOrigins = new Float32Array(fireworkCount * 3);
  const fireworkVelocity = Array.from({length: fireworkCount}, () => new T.Vector3());
  const fireworkLife = new Float32Array(fireworkCount);
  const fireworkGeometry = new T.BufferGeometry();
  fireworkGeometry.setAttribute('position', new T.BufferAttribute(fireworkPositions, 3));
  const fireworkColors = new Float32Array(fireworkCount * 3);
  fireworkGeometry.setAttribute('color', new T.BufferAttribute(fireworkColors, 3));
  const fireworkMaterial = new T.PointsMaterial({
    size: .13, vertexColors: true, transparent: true, opacity: 0,
    depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
  });
  const fireworks = new T.Points(fireworkGeometry, fireworkMaterial);
  fireworks.frustumCulled = false;
  root.add(fireworks);
  let celebrationStart = -Infinity;
  let celebrationRunning = false;
  let activeThemeColor = THEME_COLORS.champagne;
  let activeThemeSamples = {root: '#f3d59b', top: '#fff1d0'};
  let currentGlow = 0;
  let currentTreeOpacity = 1;
  let currentStarOpacity = 0;
  let currentStarScale = 0;
  let currentRotSpeed = .04;
  const smoothTo = (current: number, target: number, dt: number) =>
    current + (target - current) * (1 - Math.exp(-5.5 * dt));
  const smoothstep = (edge0: number, edge1: number, value: number) =>
    T.MathUtils.smoothstep(value, edge0, edge1);
  const startCelebration = (time: number) => {
    celebrationStart = time;
    celebrationRunning = true;
    const left = new T.Color('#f3d59b');
    const right = new T.Color('#fff1d0');
    for (let i = 0; i < fireworkCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const origin = new T.Vector3(side * (3.0 + rand() * .45), .15 + rand() * 1.65, -.2 + rand() * .5);
      fireworkOrigins[i * 3] = origin.x;
      fireworkOrigins[i * 3 + 1] = origin.y;
      fireworkOrigins[i * 3 + 2] = origin.z;
      fireworkPositions[i * 3] = origin.x;
      fireworkPositions[i * 3 + 1] = origin.y;
      fireworkPositions[i * 3 + 2] = origin.z;
      const angle = rand() * Math.PI * 2;
      const speed = .55 + rand() * 1.25;
      fireworkVelocity[i].set(Math.cos(angle) * speed, Math.sin(angle) * speed, (rand() - .5) * .45);
      fireworkLife[i] = .9 + rand() * 1.55;
      (i % 2 ? right : left).toArray(fireworkColors, i * 3);
    }
    fireworkGeometry.attributes.position.needsUpdate = true;
    fireworkGeometry.attributes.color.needsUpdate = true;
  };

  return {
    root,
    tree,
    hitbox,
    star,
    emitDust,
    startCelebration,
    fireworksActive: () => celebrationRunning,
    treeColor: () => activeThemeColor,
    treeColorSamples: () => activeThemeSamples,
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
      // Keep the complete tree and spiral on every viewport. The mobile
      // distinction only belongs to snow density, not to the hero artwork.
      snow.resize(mobile);
    },
    update(t: number, reveal: number, globalAlpha: number, camera: T.Camera, glow = 0, dt = 1 / 60) {
      const clampedDt = Math.min(Math.max(dt, 0), .05);
      currentGlow = smoothTo(currentGlow, Math.max(0, glow), clampedDt);
      currentTreeOpacity = globalAlpha;
      const starFactor = smoothstep(.88, 1.14, reveal);
      currentStarOpacity = starFactor * globalAlpha;
      currentStarScale = starFactor;
      currentRotSpeed = smoothTo(currentRotSpeed, .04 + currentGlow * .012, clampedDt);
      treeGroup.rotation.y += currentRotSpeed * clampedDt;
      snow.update(t);
      uniforms.uTime.value = t;
      uniforms.uReveal.value = reveal;
      uniforms.uGlow.value = currentGlow;
      uniforms.uGlobalAlpha.value = globalAlpha;
      guide.uniforms.uTime.value = t;
      guide.uniforms.uReveal.value = reveal;
      guide.uniforms.uGlobalAlpha.value = globalAlpha;
      guide.points.visible = true;
      star.quaternion.copy(camera.quaternion);
      star.material.opacity = currentStarOpacity;
      star.scale.setScalar(currentStarScale);
      butterflies.forEach(butterfly => butterfly.fly(t, 1));
      for (let i=0; i<dustCount; i++) {
        if (dustLife[i] <= 0) continue;
        dustLife[i] -= .016;
        dustPositions[i*3] += dustVelocity[i].x * .016;
        dustPositions[i*3+1] += dustVelocity[i].y * .016;
        dustPositions[i*3+2] += dustVelocity[i].z * .016;
      }
      dustGeometry.attributes.position.needsUpdate = true;
      dustMaterial.opacity = .8;
      if (celebrationRunning) {
        const age = t - celebrationStart;
        if (age > 3.2) {
          celebrationRunning = false;
          fireworkMaterial.opacity = 0;
        } else {
          let visible = false;
          for (let i = 0; i < fireworkCount; i++) {
            const life = fireworkLife[i];
            const particleAge = age - (i % 2) * .04;
            if (particleAge < 0 || particleAge > life) {
              fireworkPositions[i * 3 + 1] = -100;
              continue;
            }
            visible = true;
            const velocity = fireworkVelocity[i];
            fireworkPositions[i * 3] = fireworkOrigins[i * 3] + velocity.x * particleAge;
            fireworkPositions[i * 3 + 1] = fireworkOrigins[i * 3 + 1] + velocity.y * particleAge - particleAge * particleAge * .36;
            fireworkPositions[i * 3 + 2] = fireworkOrigins[i * 3 + 2] + velocity.z * particleAge;
          }
          fireworkMaterial.opacity = visible ? .92 : 0;
          fireworkGeometry.attributes.position.needsUpdate = true;
        }
      }
    },
    setTheme(theme: Theme) {
      const baseColor = theme === 'champagne' || theme === 'rose' || theme === 'arctic' || theme === 'evergreen'
        ? THEME_COLORS[theme]
        : THEME_COLORS.champagne;
      const palette = theme === 'aurora'
        ? {root: '#38b2ac', middle: '#b794f4', top: '#fff4d2', guide: '#fff1d0'}
        : theme.startsWith('custom:')
          ? (() => {
            const primary = new T.Color(theme.slice('custom:'.length));
            const hsl = {h: 0, s: 0, l: 0};
            primary.getHSL(hsl);
            const shade = (lightness: number) => new T.Color().setHSL(hsl.h, hsl.s, T.MathUtils.clamp(lightness, 0, 1));
            return {root: shade(hsl.l - .12).getStyle(), middle: primary.getStyle(), top: shade(hsl.l + .18).getStyle(), guide: '#fff1d0'};
          })()
          : {root: baseColor, middle: baseColor, top: theme === 'champagne' ? '#fff1d0' : baseColor, guide: theme === 'champagne' ? '#f3d59b' : baseColor};
      activeThemeColor = palette.middle;
      activeThemeSamples = {root: palette.root, top: palette.top};
      const primary = new T.Color(palette.middle);
      const rootColor = new T.Color(palette.root);
      const topColor = new T.Color(palette.top);
      const treeColors = tree.geometry.getAttribute('color') as T.BufferAttribute;
      for (let i = 0; i < treeColors.count; i++) {
        const y = treeColors.getX(i);
        const factor = (tree.geometry.getAttribute('factor') as T.BufferAttribute).getX(i);
        const color = factor < .32 ? rootColor : factor > .66 ? topColor : primary;
        treeColors.setXYZ(i, color.r, color.g, color.b);
      }
      treeColors.needsUpdate = true;
      const guideColors = guide.points.geometry.getAttribute('color') as T.BufferAttribute;
      for (let i = 0; i < guideColors.count; i++) {
        const color = new T.Color(palette.guide);
        guideColors.setXYZ(i, color.r, color.g, color.b);
      }
      guideColors.needsUpdate = true;
      uniforms.uThemeTint.value.set('#ffffff');
      (star.material as T.MeshBasicMaterial).color.set(palette.top);
    },
    animationState: () => ({
      starScale: currentStarScale,
      treeOpacity: currentTreeOpacity,
      bloomStrength: currentGlow,
      glowBoost: currentGlow,
      treeRotationY: treeGroup.rotation.y,
      reveal: uniforms.uReveal.value,
      globalAlpha: uniforms.uGlobalAlpha.value,
      starOpacity: currentStarOpacity,
    }),
  };
}
