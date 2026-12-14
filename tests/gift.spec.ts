import {test, expect, type Page} from '@playwright/test';
import {readdirSync, readFileSync} from 'node:fs';

type FallingPhoto = {
  index: number; baseY:number; fallSpeed:number; swayAmp:number; swayFreq:number; bottom:number; top:number; fallLateral:number;
  x: number; z: number; angle: number; opacity: number;
  y: number;
  visible: boolean;
  screenX?: number;
  screenY?: number;
};

type ButterflyDebug = {
  x: number; y: number; z: number;
  color:string; angularSpeed:number; ndcX:number; ndcY:number; bobFreq:number; wingFlapFreq:number;
};

type DebugSnapshot = {
  phase: 'build' | 'glow' | 'reset';
  phaseElapsed?: number;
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
  photoEffectMode: 'orbit' | 'fall';
  treeShape: {height:number; width:number; attributes:string[]; uniforms:string[]};
  treeId: string; treeVisible: boolean; treeReveal: number;
  photoCount: number;
  fallingPhotos: FallingPhoto[];
  butterflies?: ButterflyDebug[];
  cameraPosition?: {x:number; y:number; z:number};
  snow?: {farCount:number; nearCount:number; farY:number; nearY:number};
};

async function readDebug(page: Page): Promise<DebugSnapshot> {
  return page.evaluate(() => {
    const debug = (window as Window & {__CHRISTMAS_DEBUG__: DebugSnapshot}).__CHRISTMAS_DEBUG__;
    return {
      phase: debug.phase,
      phaseElapsed: debug.phaseElapsed,
      buildProgress: debug.buildProgress,
      reveal: debug.reveal,
      globalAlpha: debug.globalAlpha,
      starOpacity: debug.starOpacity,
      cycleCount: debug.cycleCount,
      starScale: debug.starScale,
      treeOpacity: debug.treeOpacity,
      bloomStrength: debug.bloomStrength,
      treeRotationY: debug.treeRotationY,
      isPhotosVisible: debug.isPhotosVisible,
      photoEffectMode: debug.photoEffectMode, treeShape: debug.treeShape,
      treeId: debug.treeId, treeVisible: debug.treeVisible, treeReveal: debug.treeReveal,
      photoCount: debug.photoCount,
      fallingPhotos: debug.fallingPhotos.map((photo) => ({...photo})),
      butterflies: debug.butterflies?.map((butterfly) => ({...butterfly})),
      cameraPosition: debug.cameraPosition ? {...debug.cameraPosition} : undefined,
      snow: debug.snow ? {...debug.snow} : undefined,
    };
  });
}

test('reduced motion keeps the tree, snow and rain animated', async ({page}, info) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('./');
  await expect.poll(async () => (await readDebug(page)).phase, {timeout:2000}).toBe('build');
  const start = await readDebug(page);
  expect(start.snow?.farCount).toBe(info.project.name === 'mobile' ? 600 : 1200);
  expect(start.snow?.nearCount).toBe(info.project.name === 'mobile' ? 220 : 450);

  await page.waitForTimeout(700);
  const progressed = await readDebug(page);
  expect(progressed.buildProgress).toBeGreaterThan(start.buildProgress + .08);
  expect(progressed.snow!.farY).not.toBe(start.snow!.farY);
  expect(progressed.snow!.nearY).not.toBe(start.snow!.nearY);
  await expect.poll(async () => (await readDebug(page)).buildProgress, {timeout:6000}).toBe(1);
  await page.locator('[data-effect]').click();
  // Measure after the mode transition, away from the wrap boundary.
  await page.waitForTimeout(550);
  const rain = (await readDebug(page)).fallingPhotos.reduce((a, b) => a.y - a.bottom > b.y - b.bottom ? a : b);
  await expect.poll(async () => (await readDebug(page)).fallingPhotos[rain.index].y).toBeLessThan(rain.y - .8);
});

test('tree loop exposes build, glow and reset phases', async ({page}) => {
  await page.goto('./');

  await expect.poll(async () => (await readDebug(page)).phase, {timeout: 2000}).toBe('build');
  const start = await readDebug(page);
  // The first animation frame can already be a few hundred milliseconds into
  // build on a busy CI worker; assert that we are still near the beginning
  // without making the test depend on one exact frame boundary.
  expect(start.buildProgress).toBeLessThan(0.35);

  await page.waitForTimeout(700);
  const progressed = await readDebug(page);
  expect(progressed.phase).toBe('build');
  expect(progressed.buildProgress).toBeGreaterThan(start.buildProgress + 0.08);

  await expect.poll(async () => (await readDebug(page)).phase, {timeout: 5000}).toBe('glow');
  const glow = await readDebug(page);
  expect(glow.buildProgress).toBe(1);

  const glowStartedAt = Date.now();
  await expect.poll(async () => (await readDebug(page)).cycleCount, {
    timeout: 6000,
    intervals: [100, 250, 500],
  }).toBeGreaterThanOrEqual(1);
  expect(Date.now() - glowStartedAt).toBeGreaterThanOrEqual(3500);
  expect((await readDebug(page)).phase).toBe('build');
});

test('progress stays visible without shifting the hint or bottom controls', async ({page}) => {
  await page.goto('./');
  const progress = page.locator('progress');
  const hint = page.locator('.scene-hint');
  const actions = page.locator('.gift-actions').first();

  await expect.poll(async () => (await readDebug(page)).phase, {timeout: 2000}).toBe('build');
  await expect(progress).toBeVisible();
  const buildHintBox = await hint.boundingBox();
  const buildActionsBox = await actions.boundingBox();
  expect(buildHintBox).not.toBeNull();
  expect(buildActionsBox).not.toBeNull();

  await expect.poll(async () => (await readDebug(page)).phase, {timeout: 6000}).toBe('glow');
  await expect(progress).toBeVisible();
  const glowHintBox = await hint.boundingBox();
  const glowActionsBox = await actions.boundingBox();
  expect(glowHintBox).not.toBeNull();
  expect(glowActionsBox).not.toBeNull();
  expect(Math.abs(glowHintBox!.y - buildHintBox!.y)).toBeLessThan(0.5);
  expect(Math.abs(glowActionsBox!.y - buildActionsBox!.y)).toBeLessThan(0.5);
});

test('tree build starts with a soft fade-in before any visible reveal', async ({page}) => {
  await page.goto('./');

  const firstBuildFrame = await page.evaluate(async () => {
    const deadline = performance.now() + 12000;
    while (performance.now() < deadline) {
      const debug = window.__CHRISTMAS_DEBUG__ as DebugSnapshot | undefined;
      if (debug?.phase === 'build' && typeof debug.phaseElapsed === 'number' && debug.phaseElapsed < 50) {
        return {
          reveal: debug.reveal,
          globalAlpha: debug.globalAlpha,
          phaseElapsed: debug.phaseElapsed,
        };
      }
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    return null;
  });

  expect(firstBuildFrame).not.toBeNull();
  expect(firstBuildFrame!.phaseElapsed).toBeLessThan(50);
  expect(firstBuildFrame!.reveal).toBeLessThan(0);
  expect(firstBuildFrame!.globalAlpha).toBeLessThanOrEqual(.25);
});

test('tree build to glow transition stays continuous', async ({page}) => {
  await page.goto('./');
  await expect.poll(async () => (await readDebug(page)).buildProgress, {timeout: 6000}).toBeGreaterThan(.96);

  const snapshots = await page.evaluate(async () => {
    const frames: Pick<DebugSnapshot, 'phase' | 'starScale' | 'treeOpacity' | 'bloomStrength' | 'treeRotationY'>[] = [];
    const deadline = performance.now() + 5000;
    let sawGlow = false;
    while (performance.now() < deadline && (!sawGlow || frames.length < 32)) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const debug = (window as Window & {__CHRISTMAS_DEBUG__: DebugSnapshot}).__CHRISTMAS_DEBUG__;
      frames.push({
        phase: debug.phase,
        starScale: debug.starScale,
        treeOpacity: debug.treeOpacity,
        bloomStrength: debug.bloomStrength,
        treeRotationY: debug.treeRotationY,
      });
      sawGlow ||= debug.phase === 'glow';
    }
    return frames;
  });

  expect(snapshots.some((snapshot) => snapshot.phase === 'glow')).toBe(true);
  for (const snapshot of snapshots) {
    expect(Number.isFinite(snapshot.starScale)).toBe(true);
    expect(Number.isFinite(snapshot.treeOpacity)).toBe(true);
    expect(Number.isFinite(snapshot.bloomStrength)).toBe(true);
    expect(Number.isFinite(snapshot.treeRotationY)).toBe(true);
  }
  for (let i = 1; i < snapshots.length; i++) {
    expect(Math.abs(snapshots[i].starScale - snapshots[i - 1].starScale)).toBeLessThan(.08);
    expect(Math.abs(snapshots[i].treeOpacity - snapshots[i - 1].treeOpacity)).toBeLessThan(.08);
    expect(Math.abs(snapshots[i].bloomStrength - snapshots[i - 1].bloomStrength)).toBeLessThan(.12);
    expect(Math.abs(snapshots[i].treeRotationY - snapshots[i - 1].treeRotationY)).toBeLessThan(.08);
  }
});

test('tree reveal and global alpha stay continuous across all intro phases', async ({page}) => {
  await page.goto('./');
  await expect.poll(async () => (await readDebug(page)).phase, {timeout: 2000}).toBe('build');
  await expect.poll(async () => (await readDebug(page)).phase, {timeout: 6000}).toBe('glow');

  const glowSamples: DebugSnapshot[] = [];
  for (let i = 0; i < 10; i++) {
    glowSamples.push(await readDebug(page));
    await page.waitForTimeout(40);
  }
  for (const sample of glowSamples) {
    expect(sample.reveal).toBeGreaterThanOrEqual(1.1);
    expect(sample.globalAlpha).toBeCloseTo(1, 3);
    expect(sample.starScale).toBeGreaterThanOrEqual(.95);
    expect(sample.starOpacity).toBeGreaterThanOrEqual(.95);
  }

  // Collect inside the page so host/worker scheduling cannot skip the short
  // reset window between two Node-side polls.
  const resetSamples = await page.evaluate(async () => {
    const samples: DebugSnapshot[] = [];
    const deadline = performance.now() + 6500;
    while (performance.now() < deadline) {
      const debug = window.__CHRISTMAS_DEBUG__;
      if (debug?.phase === 'reset') {
        samples.push({
          phase: debug.phase,
          reveal: debug.reveal,
          globalAlpha: debug.globalAlpha,
          starScale: debug.starScale,
          starOpacity: debug.starOpacity,
          treeOpacity: debug.treeOpacity,
          bloomStrength: debug.bloomStrength,
          treeRotationY: debug.treeRotationY,
        });
        if (debug.globalAlpha < .05) break;
      }
      await new Promise((resolve) => setTimeout(resolve, 24));
    }
    return samples;
  });
  expect(resetSamples.length).toBeGreaterThanOrEqual(4);
  for (let i = 1; i < resetSamples.length; i++) {
    expect(resetSamples[i].reveal).toBeGreaterThanOrEqual(1.1);
    expect(resetSamples[i].globalAlpha).toBeLessThanOrEqual(resetSamples[i - 1].globalAlpha + .01);
    expect(resetSamples[i].starOpacity).toBeLessThanOrEqual(resetSamples[i - 1].starOpacity + .03);
    expect(Math.abs(resetSamples[i].starScale - resetSamples[i - 1].starScale)).toBeLessThan(.08);
    expect(Math.abs(resetSamples[i].globalAlpha - resetSamples[i - 1].globalAlpha)).toBeLessThan(.13);
  }
  expect(Math.min(...resetSamples.map((sample) => sample.globalAlpha))).toBeLessThan(.1);
  expect(resetSamples.every((sample) => sample.reveal >= 1.1)).toBe(true);
});

test('tree hitbox opens real 3D falling photos and uploaded photos', async ({page}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('./');
  const scene = page.locator('#scene');
  await page.getByRole('button', {name:'Hiệu ứng: Xoay quanh cây'}).click();

  await expect.poll(async () => (await readDebug(page)).isPhotosVisible, {timeout: 3000}).toBe(true);
  const opened = await readDebug(page);
  expect(opened.fallingPhotos.length).toBeGreaterThan(0);
  await expect.poll(async () => (await readDebug(page)).fallingPhotos.some(p => p.visible)).toBeTruthy();

  const firstVisible = (await readDebug(page)).fallingPhotos.filter(p => p.visible).sort((a,b) => b.y-a.y)[0];
  await page.waitForTimeout(350);
  const falling = await readDebug(page);
  const samePhoto = falling.fallingPhotos.find((photo) => photo.index === firstVisible.index) ?? falling.fallingPhotos[0];
  expect(samePhoto.visible).toBeTruthy();
  expect(samePhoto.y).toBeLessThan(firstVisible.y - 0.01);

  const beforeUpload = falling.photoCount;
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 800;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#f3d59b';
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.locator('[data-edit]').click();
  const editor = page.locator('#gift-gallery');
  const chooserPromise = page.waitForEvent('filechooser');
  await editor.getByRole('button', {name:'+ Thêm ảnh', exact:true}).click();
  const chooser = await chooserPromise;
  expect(chooser.isMultiple()).toBe(true);
  await chooser.setFiles({
    name: 'uploaded-memory.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  });

  await expect.poll(async () => (await readDebug(page)).photoCount, {timeout: 3000}).toBe(beforeUpload + 1);
  await expect.poll(async () => (await readDebug(page)).isPhotosVisible, {timeout: 3000}).toBe(true);
  await expect.poll(async () => (await readDebug(page)).fallingPhotos.length, {timeout: 3000}).toBeGreaterThan(0);

  await expect(editor.locator('.album-row')).toHaveCount(beforeUpload + 1);
  await editor.getByRole('button', {name:'Đóng chỉnh sửa'}).click();
  const canvasBox = (await scene.boundingBox())!;
  let photo: FallingPhoto | undefined;
  await expect.poll(async () => {
    photo = (await readDebug(page)).fallingPhotos.find(item => item.index === beforeUpload && item.visible
      && item.screenY! > canvasBox.y + 12 && item.screenY! < canvasBox.y + canvasBox.height - 12);
    return Boolean(photo);
  }, {timeout: 6000}).toBeTruthy();
  await page.mouse.click(photo!.screenX!, photo!.screenY!);
  await expect(page.locator('dialog')).toBeVisible();
  const zoom = page.locator('dialog');
  expect(await zoom.locator('*').evaluateAll(nodes => nodes.map(node => node.tagName))).toEqual(['IMG']);
  await expect(zoom.locator('img')).toHaveAttribute('alt','uploaded-memory');
  await expect(zoom).toHaveCSS('overflow','hidden');
  expect(await zoom.evaluate(el => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth)).toBe(true);
  expect((await readDebug(page)).isPhotosVisible).toBe(true);
  const held = (await readDebug(page)).fallingPhotos[beforeUpload].y;
  await page.waitForTimeout(400);
  expect((await readDebug(page)).fallingPhotos[beforeUpload].y).toBe(held);
  await page.locator('dialog img').click();
  await expect.poll(async () => (await readDebug(page)).fallingPhotos[beforeUpload].y).toBeLessThan(held-.05);
  expect(errors).toEqual([]);

  await scene.click();
  if (info.project.name === 'mobile') {
    expect((await readDebug(page)).isPhotosVisible).toBe(false);
  }
});

test('existing controls and lightbox remain usable', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

  await page.goto('./');
  const sound = page.locator('[data-sound]');
  const edit = page.locator('[data-edit]');
  const hint = page.locator('.scene-hint');
  const actions = page.locator('.gift-actions').first();

  await expect(sound).toBeVisible();
  await expect(edit).toBeVisible();
  await expect(actions.getByRole('button')).toHaveText(['Nhạc: Tắt', 'Hiệu ứng: Xoay quanh cây', 'Chỉnh sửa']);
  await expect(actions.locator('[data-upload]')).toHaveCount(0);
  await expect(page.getByRole('button', {name: 'Mở album', exact: true})).toHaveCount(0);
  await expect(hint).toContainText('Kéo để xoay');

  const hintBox = await hint.boundingBox();
  const actionsBox = await actions.boundingBox();
  expect(hintBox && actionsBox && hintBox.y + hintBox.height <= actionsBox.y).toBeTruthy();

  await edit.click();
  await expect(page.locator('#gift-gallery')).toBeVisible();
  const buttons = page.locator('.album-preview');
  await expect(buttons).toHaveCount(16);
  await buttons.first().click();
  const dialog = page.locator('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('img')).toHaveJSProperty('naturalWidth', 600);
  await page.keyboard.press('ArrowLeft');
  await expect(dialog.locator('img')).toHaveAttribute('alt', 'Nắng đầu năm');
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await buttons.first().click();
  await dialog.click({position:{x:2,y:2}});
  await expect(dialog).not.toBeVisible();

  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});

for (const reducedMotion of ['no-preference', 'reduce'] as const)
  test(`rain crosses the bottom and falls again from above (${reducedMotion})`, async ({page}) => {
  await page.emulateMedia({reducedMotion});
  await page.goto('./');
  await page.locator('#scene').click();
  await page.getByRole('button',{name:'Hiệu ứng: Xoay quanh cây'}).click();
  await page.waitForTimeout(650);
  const cards = (await readDebug(page)).fallingPhotos;
  const next = cards.reduce((a,b) => (a.y-a.bottom)/a.fallSpeed < (b.y-b.bottom)/b.fallSpeed ? a : b);
  await expect.poll(async () => (await readDebug(page)).fallingPhotos[next.index].y, {timeout:40000, intervals:[100]}).toBeGreaterThan(next.top + .5);
  const after = (await readDebug(page)).fallingPhotos;
  const highest = after.filter(p => p.index !== next.index).sort((a,b) => b.y-a.y)[0];
  const wrapped = after[next.index];
  expect(wrapped.y-highest.y).toBeGreaterThan(1.25);
  expect(Math.sign(wrapped.fallLateral)).toBe(-Math.sign(highest.fallLateral));
  await expect.poll(async () => (await readDebug(page)).fallingPhotos[next.index].y).toBeLessThan(wrapped.y-.15);
});

test('album editor deletes a thumbnail and its actual mesh without overflow', async ({page}) => {
  await page.goto('./');
  await page.locator('#scene').click();
  await page.locator('[data-edit]').click();
  const panel = page.locator('#gift-gallery');
  const thumbs = panel.locator('img');
  await expect(thumbs).toHaveCount(16);
  expect(await thumbs.first().evaluate(el => el.naturalWidth)).toBeGreaterThan(0);
  await expect.poll(() => panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await panel.getByRole('button', {name:'Xóa', exact:true}).first().click();
  await expect(thumbs).toHaveCount(15);
  await expect.poll(async () => (await readDebug(page)).fallingPhotos.length).toBe(15);
});

test('upload from tree leads the rain and a long filename stays inside the editor', async ({page}) => {
  await page.goto('./');
  const name = '1795596757292_'.repeat(12);
  const png = await page.evaluate(() => document.createElement('canvas').toDataURL().split(',')[1]);
  await page.locator('[data-edit]').click();
  const editor = page.locator('#gift-gallery');
  const chooserPromise = page.waitForEvent('filechooser');
  await editor.getByRole('button', {name:'+ Thêm ảnh', exact:true}).click();
  const chooser = await chooserPromise;
  expect(chooser.isMultiple()).toBe(true);
  await chooser.setFiles({name: `${name}.png`, mimeType:'image/png', buffer:Buffer.from(png,'base64')});
  await expect.poll(async () => (await readDebug(page)).fallingPhotos[16]?.visible, {timeout:2000}).toBe(true);
  const panel = page.locator('#gift-gallery');
  await expect(panel.locator('.album-count')).toHaveText('17 / 20 ảnh');
  await expect(panel.locator('.album-row img')).toHaveCount(17);
  await expect(panel.getByRole('button', {name:'Xóa', exact:true})).toHaveCount(17);
  const row = panel.locator('.album-row').last();
  await panel.getByRole('button', {name:'Xóa ảnh mẫu'}).click();
  await expect(panel.locator('.album-row')).toHaveCount(1);
  await expect(panel.locator('.album-count')).toHaveText('1 / 20 ảnh');
  await expect(panel.getByRole('button', {name:'Xóa ảnh mẫu'})).toBeDisabled();
  await expect.poll(async () => (await readDebug(page)).fallingPhotos.length).toBe(1);
  await expect(row.locator('strong')).toHaveText(name);
  expect(await row.locator('strong').evaluate(el => el.scrollWidth > el.clientWidth && getComputedStyle(el).textOverflow === 'ellipsis')).toBe(true);
  expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await row.getByRole('button', {name:'Sửa'}).click();
  await panel.getByLabel('Chú thích').fill('Đêm Giáng sinh');
  await panel.getByLabel('Ngày', {exact:true}).fill('24/12/2026');
  await panel.getByRole('button', {name:'Lưu', exact:true}).click();
  await expect(row.locator('small')).toHaveText('24/12/2026 · Đêm Giáng sinh');
  await row.getByRole('button', {name:'Xóa'}).click();
  await expect(panel.locator('.album-row')).toHaveCount(0);
  await expect(panel.locator('.album-count')).toContainText('Album trống');
  await expect.poll(async () => (await readDebug(page)).fallingPhotos.length).toBe(0);
});

test('tree taps only toggle photos; orbit follows the intact canopy', async ({page}) => {
  await page.goto('./');
  const tree = page.locator('#scene');
  const before = await readDebug(page);
  expect(before.isPhotosVisible).toBe(false);
  expect(before.photoEffectMode).toBe('orbit');
  await tree.click();
  await expect.poll(async () => (await readDebug(page)).isPhotosVisible).toBe(true);
  await page.waitForTimeout(550);
  const a = await readDebug(page);
  await page.waitForTimeout(1000);
  const b = await readDebug(page);
  expect(b.treeId).toBe(before.treeId);
  expect(b.treeVisible).toBe(true);
  expect(b.treeShape).toEqual(before.treeShape);
  expect(b.treeShape.height).toBeCloseTo(4.8, 1);
  expect(b.treeShape.width).toBeGreaterThan(3.8);
  expect(b.treeShape.attributes).not.toContain('morphPos');
  expect(b.treeShape.uniforms).not.toContain('morphFactor');
  expect(b.treeReveal).toBeCloseTo(b.buildProgress, 4);
  for (const [i,p] of b.fallingPhotos.entries()) {
    expect(p.angle - a.fallingPhotos[i].angle).toBeCloseTo(.28, 1);
    expect(Math.abs(p.y - p.baseY)).toBeLessThanOrEqual(.141);
    expect(Math.atan2(p.z,p.x)).toBeCloseTo(Math.atan2(Math.sin(p.angle),Math.cos(p.angle)),4);
    expect(p.opacity).toBeCloseTo(p.z < 0 ? .65 : 1, 2);
  }
  // Click exposed foliage, not an orbiting photo that happens to cross the canvas center.
  const box = (await tree.boundingBox())!;
  const x = box.x + box.width / 2;
  const photos = (await readDebug(page)).fallingPhotos.filter(p => p.visible);
  const clearance = (y:number) => Math.min(...photos.map(p => Math.hypot(x-p.screenX!, y-p.screenY!)));
  const ys = [.40,.45,.50,.55,.60,.65].map(f => box.y + f*box.height);
  const y = ys.sort((a,b) => clearance(b)-clearance(a))[0];
  await page.mouse.click(x,y);
  await expect.poll(async () => (await readDebug(page)).isPhotosVisible).toBe(false);
  await expect.poll(async () => (await readDebug(page)).fallingPhotos.every(p => p.opacity === 0)).toBe(true);
  const mode = page.locator('[data-effect]');
  await mode.click();
  await expect(mode).toHaveText('Hiệu ứng: Ảnh rơi');
  expect((await readDebug(page)).isPhotosVisible).toBe(true);
  await mode.click();
  await expect(mode).toHaveText('Hiệu ứng: Xoay quanh cây');
  await page.waitForTimeout(600);
  const back = await readDebug(page);
  expect(back.photoEffectMode).toBe('orbit');
  expect(back.treeShape).toEqual(before.treeShape);
  expect(Math.abs(back.fallingPhotos[0].y-back.fallingPhotos[0].baseY)).toBeLessThan(.141);
});

test('butterflies start fully randomized around the tree', async ({page}) => {
  await page.goto('./');
  const debug = await readDebug(page);
  expect(debug.butterflies).toBeDefined();
  expect(debug.butterflies!.length).toBeGreaterThanOrEqual(18);
  expect(debug.butterflies!.length).toBeLessThanOrEqual(22);

  const distinctY = new Set(debug.butterflies!.map((item) => item.y.toFixed(3)));
  const distinctAngles = new Set(debug.butterflies!.map((item) => Math.atan2(item.z, item.x).toFixed(3)));
  expect(distinctY.size).toBeGreaterThan(12);
  expect(distinctAngles.size).toBeGreaterThan(12);
  const rings = debug.butterflies!.map(p => Math.hypot(p.x,p.z));
  expect(Math.min(...rings)).toBeLessThan(3.2);
  expect(Math.max(...rings)).toBeGreaterThan(3.45);
  await page.waitForTimeout(350);
  const later = (await readDebug(page)).butterflies!;
  const turns = later.map((p,i) => debug.butterflies![i].x*p.z - debug.butterflies![i].z*p.x);
  expect(turns.some(v => v > 0)).toBe(true);
  expect(turns.some(v => v < 0)).toBe(true);
});

test('falling photos stay level with or behind the tree relative to the camera', async ({page}) => {
  await page.goto('./');
  await page.getByRole('button', {name:'Hiệu ứng: Xoay quanh cây'}).click();
  await expect.poll(async () => (await readDebug(page)).photoEffectMode).toBe('fall');
  await expect.poll(async () => (await readDebug(page)).fallingPhotos.some((item) => item.visible)).toBe(true);

  const checkBehindTree = async () => {
    const snapshot = await readDebug(page);
    expect(snapshot.cameraPosition).toBeDefined();
    const camera = snapshot.cameraPosition!;
    const length = Math.hypot(camera.x, camera.z);
    const forward = {x: -camera.x / length, z: -camera.z / length};
    for (const item of snapshot.fallingPhotos) {
      const depth = item.x * forward.x + item.z * forward.z;
      expect(depth).toBeGreaterThanOrEqual(-0.03);
      expect(depth).toBeLessThanOrEqual(3.35);
    }
  };

  await checkBehindTree();
  const canvas = page.locator('#scene');
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width * .58, box.y + box.height * .5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .82, box.y + box.height * .5, {steps: 12});
  await page.mouse.up();
  await page.waitForTimeout(500);
  await checkBehindTree();
});

for (const viewport of [
  {name: 'mobile narrow', width: 360, height: 640},
  {name: 'mobile', width: 390, height: 844},
  {name: 'tablet boundary', width: 640, height: 800},
  {name: 'desktop', width: 1440, height: 900},
]) {
  test(`author credit is visible and clear of controls (${viewport.name})`, async ({page}) => {
    await page.setViewportSize({width: viewport.width, height: viewport.height});
    await page.goto('./');
    const credit = page.getByRole('link', {name: 'Made by DEV-LeHuuLuan36'});
    const actions = page.locator('.gift-actions');
    await expect(credit).toBeVisible();
    await expect(credit).toHaveAttribute('href', 'https://github.com/DEV-LeHuuLuan36/christmas-3d-memories');
    await expect(credit).toHaveAttribute('target', '_blank');
    await expect(credit).toHaveAttribute('rel', 'noopener noreferrer');
    const buttons = actions.getByRole('button');
    await expect(buttons).toHaveText(['Nhạc: Tắt', 'Hiệu ứng: Xoay quanh cây', 'Chỉnh sửa']);
    const boxes = await buttons.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
    expect(boxes[0].right).toBeLessThanOrEqual(boxes[1].left);
    expect(boxes[1].right).toBeLessThanOrEqual(boxes[2].left);
    expect(boxes[2].right).toBeLessThanOrEqual(viewport.width);
    const creditBox = await credit.boundingBox();
    const actionsBox = await actions.boundingBox();
    expect(creditBox).not.toBeNull();
    expect(actionsBox).not.toBeNull();
    expect(creditBox!.x + creditBox!.width <= viewport.width + 1).toBe(true);
    expect(creditBox!.y + creditBox!.height <= viewport.height + 1).toBe(true);
    const separated = creditBox!.y >= actionsBox!.y + actionsBox!.height + 4
      || creditBox!.x >= actionsBox!.x + actionsBox!.width + 4
      || actionsBox!.x >= creditBox!.x + creditBox!.width + 4;
    expect(separated).toBe(true);
  });
}

test('recipient title and inline personalization persist without rewriting the URL', async ({page}) => {
  await page.goto('./');
  await expect(page.locator('#recipient')).toHaveText('Gửi người mình thương');
  await page.goto('./?via=gift&to=Hạnh%20Nguyên#tree');
  await expect(page.locator('#gift-title')).toHaveText('Giáng sinh vui vẻ');
  await expect(page.locator('#recipient')).toHaveText('Gửi Hạnh Nguyên');

  await page.locator('[data-recipient-edit]').click();
  const input = page.locator('[data-recipient-input]');
  await expect(input).toBeVisible();
  await expect(input).toHaveValue('Hạnh Nguyên');
  const legacyUrl = page.url();
  await input.fill('Mai Anh');
  await input.press('Enter');
  await expect(page.locator('#recipient')).toHaveText('Gửi Mai Anh');
  expect(page.url()).toBe(legacyUrl);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('christmas-recipient'))).toBe('Mai Anh');

  expect(new URL(page.url()).hash).toBe('#tree');
  expect(new URL(page.url()).searchParams.get('via')).toBe('gift');
  await page.goto('./');
  await expect(page.locator('#recipient')).toHaveText('Gửi Mai Anh');
  await page.goto('./?to=An');
  await expect(page.locator('#recipient')).toHaveText('Gửi An');
  await page.locator('[data-recipient-edit]').click();
  await input.fill('   ');
  await page.getByRole('button',{name:'Lưu tên người nhận'}).click();
  await expect(page.locator('#recipient')).toHaveText('Gửi người mình thương');
  await expect(page.locator('#recipient')).toBeVisible();
  await expect(page.locator('[data-recipient-edit]')).toBeVisible();
  await page.locator('[data-recipient-edit]').click();
  await expect(page.locator('[data-recipient-input]')).toBeVisible();
  await page.locator('[data-recipient-input]').fill('Không lưu tên');
  await page.locator('[data-recipient-input]').press('Escape');
  await expect(page.locator('#recipient')).toHaveText('Gửi người mình thương');
  await expect(page.locator('#recipient')).toBeVisible();
  await expect(page.locator('[data-recipient-edit]')).toBeVisible();
});

test('butterfly palette is diverse and movement is intentionally slow', async ({page}) => {
  await page.goto('./');
  const debug = await readDebug(page);
  expect(debug.butterflies).toBeDefined();
  expect(debug.butterflies!.length).toBeGreaterThanOrEqual(18);
  expect(debug.butterflies!.length).toBeLessThanOrEqual(22);
  const colors = new Set(debug.butterflies!.map(item => item.color));
  expect(colors.size).toBeGreaterThanOrEqual(8);
  for (const item of debug.butterflies!) {
    expect(item.bobFreq).toBeGreaterThanOrEqual(.35); expect(item.bobFreq).toBeLessThanOrEqual(.65);
    expect(item.wingFlapFreq).toBeGreaterThanOrEqual(3); expect(item.wingFlapFreq).toBeLessThanOrEqual(4.8);
    expect(Math.abs(item.angularSpeed)).toBeGreaterThanOrEqual(.07);
    expect(Math.abs(item.angularSpeed!)).toBeLessThanOrEqual(.15);
  }
});

test('responsive layouts fit without horizontal overflow', async ({page}) => {
  await page.goto('./');
  for (const viewport of [
    {width: 360, height: 640},
    {width: 390, height: 844},
    {width: 768, height: 1024},
    {width:375,height:667}, {width:430,height:932}, {width:844,height:390},
    {width:1366,height:768}, {width:1920,height:1080}, {width:2560,height:1080},
    {width: 1440, height: 900},
  ]) {
    await page.setViewportSize(viewport);
    await expect(page.locator('#gift-title')).toHaveText('Giáng sinh vui vẻ');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const actions = page.locator('.gift-actions');
    const actionsBox = await actions.boundingBox();
    expect(actionsBox).not.toBeNull();
    const header = (await page.locator('.letterhead').boundingBox())!;
    expect(header.y + header.height).toBeLessThan(actionsBox!.y);
    for (const button of await actions.getByRole('button').all()) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(39.5);
    await expect.poll(async () => (await readDebug(page)).butterflies!.every(b => Math.abs(b.ndcX) < 1 && Math.abs(b.ndcY) < 1)).toBe(true);
    expect(actionsBox!.width).toBeLessThanOrEqual(viewport.width);
    await page.locator('[data-edit]').click();
    const gallery = page.locator('#gift-gallery');
    await expect(gallery).toBeVisible();
    expect(await gallery.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await gallery.locator('[data-gallery-header-close]').click();
  }
});

test('ships sixteen NFC-normalized demo posters', async () => {
  const files = readdirSync('public/photos').filter(file => /^memory-\d{2}\.svg$/.test(file)).sort();
  expect(files).toHaveLength(16);
  expect(files).toEqual(Array.from({length:16}, (_, index) => `memory-${String(index + 1).padStart(2, '0')}.svg`));
  const config = readFileSync('src/config.ts','utf8');
  expect(config).toBe(config.normalize('NFC'));
  for (const file of files) {
    const text = readFileSync(`public/photos/${file}`, 'utf8');
    expect(text).toBe(text.normalize('NFC'));
    expect(text).not.toMatch(/\p{M}/u);
    expect(text).toContain(`${file.slice(7,9)} / 16`);
  }
});

test('rain starts distributed across the view at a gentle pace', async ({page}) => {
  await page.goto('./');
  await page.locator('[data-effect]').click();
  await expect.poll(async () => (await readDebug(page)).fallingPhotos.filter(p => p.visible).length).toBeGreaterThanOrEqual(2);
  const start = (await readDebug(page)).fallingPhotos;
  for (const item of start) { expect(item.fallSpeed).toBeGreaterThanOrEqual(.36); expect(item.fallSpeed).toBeLessThanOrEqual(.58); expect(item.swayFreq).toBeGreaterThanOrEqual(.4); expect(item.swayFreq).toBeLessThanOrEqual(.7); expect(item.swayAmp).toBeGreaterThanOrEqual(.2); expect(item.swayAmp).toBeLessThanOrEqual(.38); }
  expect(start.filter(p => p.visible).length).toBeGreaterThanOrEqual(2);
  const card = start.find(p => p.visible)!;
  await page.waitForTimeout(1500);
  const drop = card.y - (await readDebug(page)).fallingPhotos[card.index!].y;
  expect(drop).toBeGreaterThan(.35);
  expect(drop).toBeLessThan(1.0);
});
