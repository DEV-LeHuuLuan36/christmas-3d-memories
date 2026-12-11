import {test, expect, type Page} from '@playwright/test';

type FallingPhoto = {
  index?: number;
  x: number; z: number; angle: number; opacity: number;
  y: number;
  visible: boolean;
  screenX?: number;
  screenY?: number;
};

type DebugSnapshot = {
  phase: 'build' | 'glow' | 'reset' | 'paused';
  buildProgress: number;
  cycleCount: number;
  isPhotoRainActive: boolean;
  morphFactor: number;
  treeId: string; treeVisible: boolean; treeReveal: number;
  photoCount: number;
  fallingPhotos: FallingPhoto[];
};

async function readDebug(page: Page): Promise<DebugSnapshot> {
  return page.evaluate(() => {
    const debug = (window as Window & {__CHRISTMAS_DEBUG__: DebugSnapshot}).__CHRISTMAS_DEBUG__;
    return {
      phase: debug.phase,
      buildProgress: debug.buildProgress,
      cycleCount: debug.cycleCount,
      isPhotoRainActive: debug.isPhotoRainActive,
      morphFactor: debug.morphFactor,
      treeId: debug.treeId, treeVisible: debug.treeVisible, treeReveal: debug.treeReveal,
      photoCount: debug.photoCount,
      fallingPhotos: debug.fallingPhotos.map((photo) => ({...photo})),
    };
  });
}

test('tree loop exposes build, glow and reset phases', async ({page}) => {
  await page.goto('./');

  await expect.poll(async () => (await readDebug(page)).phase, {timeout: 2000}).toBe('build');
  const start = await readDebug(page);
  expect(start.buildProgress).toBeLessThan(0.2);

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

test('tree hitbox opens real 3D falling photos and uploaded photos', async ({page}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('./');
  const scene = page.locator('#scene');
  const bounds = (await scene.boundingBox())!;
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);

  await expect.poll(async () => (await readDebug(page)).isPhotoRainActive, {timeout: 3000}).toBe(true);
  const opened = await readDebug(page);
  expect(opened.fallingPhotos.length).toBeGreaterThan(0);
  await expect.poll(async () => (await readDebug(page)).fallingPhotos.some(p => p.visible)).toBeTruthy();

  const firstVisible = (await readDebug(page)).fallingPhotos.find((photo) => photo.visible)!;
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
  await expect.poll(async () => (await readDebug(page)).isPhotoRainActive, {timeout: 3000}).toBe(true);
  await expect.poll(async () => (await readDebug(page)).fallingPhotos.length, {timeout: 3000}).toBeGreaterThan(0);

  await expect(editor.locator('.album-row')).toHaveCount(beforeUpload + 1);
  await editor.getByRole('button', {name:'Đóng chỉnh sửa album'}).click();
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
  expect((await readDebug(page)).isPhotoRainActive).toBe(true);
  const held = (await readDebug(page)).fallingPhotos[beforeUpload].y;
  await page.waitForTimeout(400);
  expect((await readDebug(page)).fallingPhotos[beforeUpload].y).toBe(held);
  await page.locator('dialog img').click();
  await expect.poll(async () => (await readDebug(page)).fallingPhotos[beforeUpload].y).toBeLessThan(held-.05);
  expect(errors).toEqual([]);

  await scene.click();
  if (info.project.name === 'mobile') {
    expect((await readDebug(page)).isPhotoRainActive).toBe(false);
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
  await expect(page.locator('.gift-actions button')).toHaveCount(2);
  await expect(actions.locator('[data-effect], [data-upload]')).toHaveCount(0);
  await expect(page.getByRole('button', {name: 'Mở album', exact: true})).toHaveCount(0);
  await expect(hint).toContainText('Kéo để xoay');

  const hintBox = await hint.boundingBox();
  const actionsBox = await actions.boundingBox();
  expect(hintBox && actionsBox && hintBox.y + hintBox.height <= actionsBox.y).toBeTruthy();

  await edit.click();
  await expect(page.locator('#gift-gallery')).toBeVisible();
  const buttons = page.locator('.album-preview');
  await expect(buttons).toHaveCount(8);
  await buttons.first().click();
  const dialog = page.locator('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('img')).toHaveJSProperty('naturalWidth', 600);
  await page.keyboard.press('ArrowLeft');
  await expect(dialog.locator('img')).toHaveAttribute('alt', 'Sáng hôm sau');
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

test('rain crosses the bottom and falls again from above', async ({page}) => {
  await page.goto('./');
  await page.locator('#scene').click();
  const firstY = async () => (await readDebug(page)).fallingPhotos[0]?.y;
  const initialY = await firstY();
  await page.waitForTimeout(1500);
  expect(initialY - await firstY()).toBeGreaterThan(1.1);
  await expect.poll(firstY, {timeout: 30000}).toBeLessThan(-1);
  await expect.poll(firstY, {timeout: 35000}).toBeGreaterThan(1);
  const top = await firstY();
  await expect.poll(firstY).toBeLessThan(top - .15);
  await page.locator('#scene').click();
  await expect.poll(async () => (await readDebug(page)).isPhotoRainActive).toBe(false);
});

test('album editor deletes a thumbnail and its actual mesh without overflow', async ({page}) => {
  await page.goto('./');
  await page.locator('#scene').click();
  await page.locator('[data-edit]').click();
  const panel = page.locator('#gift-gallery');
  const thumbs = panel.locator('img');
  await expect(thumbs).toHaveCount(8);
  expect(await thumbs.first().evaluate(el => el.naturalWidth)).toBeGreaterThan(0);
  await expect.poll(() => panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await panel.getByRole('button', {name:'Xóa', exact:true}).first().click();
  await expect(thumbs).toHaveCount(7);
  await expect.poll(async () => (await readDebug(page)).fallingPhotos.length).toBe(7);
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
  await expect.poll(async () => (await readDebug(page)).fallingPhotos[8]?.visible, {timeout:2000}).toBe(true);
  const panel = page.locator('#gift-gallery');
  await expect(panel.locator('.album-count')).toHaveText('9 ảnh');
  await expect(panel.locator('.album-row img')).toHaveCount(9);
  await expect(panel.getByRole('button', {name:'Xóa', exact:true})).toHaveCount(9);
  const row = panel.locator('.album-row').last();
  await panel.getByRole('button', {name:'Xóa ảnh mẫu'}).click();
  await expect(panel.locator('.album-row')).toHaveCount(1);
  await expect(panel.locator('.album-count')).toHaveText('1 ảnh');
  await expect(panel.getByRole('button', {name:'Xóa ảnh mẫu'})).toBeDisabled();
  await expect.poll(async () => (await readDebug(page)).fallingPhotos.length).toBe(1);
  await expect(row.locator('strong')).toHaveText(name);
  expect(await row.locator('strong').evaluate(el => el.scrollWidth > el.clientWidth && getComputedStyle(el).textOverflow === 'ellipsis')).toBe(true);
  expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await row.getByRole('button', {name:'Sửa'}).click();
  await panel.getByLabel('Chú thích').fill('Đêm Giáng sinh');
  await panel.getByLabel('Ngày', {exact:true}).fill('24/12/2026');
  await panel.getByRole('button', {name:'Lưu'}).click();
  await expect(row.locator('small')).toHaveText('24/12/2026 · Đêm Giáng sinh');
  await row.getByRole('button', {name:'Xóa'}).click();
  await expect(panel.locator('.album-row')).toHaveCount(0);
  await expect(panel.locator('.album-count')).toContainText('Album trống');
  await expect.poll(async () => (await readDebug(page)).fallingPhotos.length).toBe(0);
});

test('tree toggles a world-space spiral without interrupting its reveal', async ({page}) => {
  await page.goto('./');
  const tree = page.locator('#scene');
  const hint = page.locator('.scene-hint');
  await expect(hint).toHaveText('Kéo để xoay · Chạm cây để thả ảnh kỷ niệm');
  const before = await readDebug(page);
  const factor = async () => (await readDebug(page)).morphFactor;
  const midTransition = async () => { const v = await factor(); return v > .05 && v < .95; };
  expect(before.morphFactor).toBe(0);
  await tree.click();
  await expect.poll(midTransition, {intervals:[50]}).toBe(true);
  await expect.poll(factor, {timeout:2000}).toBe(1);
  await expect(hint).toHaveText('Chạm ảnh để xem lớn · Chạm cây lần nữa để ẩn ảnh');
  const start = await readDebug(page);
  expect(start.isPhotoRainActive).toBe(true);
  await expect.poll(async () => (await readDebug(page)).fallingPhotos[0].angle).toBeGreaterThan(start.fallingPhotos[0].angle + .05);
  const moving = await readDebug(page);
  expect(moving.treeId).toBe(before.treeId);
  expect(moving.treeVisible).toBe(true);
  expect(moving.treeReveal).toBeCloseTo(moving.buildProgress, 4);
  expect(moving.fallingPhotos[0].y).toBeLessThan(start.fallingPhotos[0].y);
  const quadrants = new Set(moving.fallingPhotos.map(p => `${Math.sign(p.x)},${Math.sign(p.z)}`));
  expect(quadrants.size).toBe(4);
  for (const photo of moving.fallingPhotos) {
    expect(Math.atan2(photo.z, photo.x)).toBeCloseTo(Math.atan2(Math.sin(photo.angle), Math.cos(photo.angle)), 4);
    expect(Math.hypot(photo.x, photo.z)).toBeGreaterThan(2.6);
  }
  await tree.click();
  await expect.poll(midTransition, {intervals:[50]}).toBe(true);
  await expect.poll(factor, {timeout:2000}).toBe(0);
  expect((await readDebug(page)).isPhotoRainActive).toBe(false);
  await expect.poll(async () => (await readDebug(page)).fallingPhotos[0].opacity).toBeLessThan(.98);
  await expect.poll(async () => (await readDebug(page)).fallingPhotos.every(p => !p.visible && p.opacity === 0)).toBe(true);
  expect((await readDebug(page)).treeId).toBe(before.treeId);
  await expect(page.getByRole('button', {name:'Quay lại cây thông'})).toHaveCount(0);
});
