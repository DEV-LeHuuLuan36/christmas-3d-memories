import {test, expect, type Page} from '@playwright/test';

type FallingPhoto = {
  index?: number;
  y: number;
  visible: boolean;
  screenX?: number;
  screenY?: number;
};

type DebugSnapshot = {
  phase: 'build' | 'glow' | 'reset' | 'paused';
  buildProgress: number;
  cycleCount: number;
  mode: 'tree' | 'gallery';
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
      mode: debug.mode,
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

  await expect.poll(async () => (await readDebug(page)).mode, {timeout: 3000}).toBe('gallery');
  const opened = await readDebug(page);
  expect(opened.fallingPhotos.length).toBeGreaterThan(0);
  expect(opened.fallingPhotos.some((photo) => photo.visible)).toBeTruthy();

  const firstVisible = opened.fallingPhotos.find((photo) => photo.visible)!;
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
  await page.locator('input[type=file]').setInputFiles({
    name: 'uploaded-memory.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  });

  await expect.poll(async () => (await readDebug(page)).photoCount, {timeout: 3000}).toBe(beforeUpload + 1);
  await expect.poll(async () => (await readDebug(page)).mode, {timeout: 3000}).toBe('gallery');
  await expect.poll(async () => (await readDebug(page)).fallingPhotos.length, {timeout: 3000}).toBeGreaterThan(0);

  const canvasBox = (await scene.boundingBox())!;
  const photo = await expect.poll(async () => {
    const snapshot = await readDebug(page);
    return snapshot.fallingPhotos.find((item) => item.visible
      && item.screenX !== undefined
      && item.screenY !== undefined
      && item.screenY > canvasBox.y
      && item.screenY < canvasBox.y + canvasBox.height);
  }, {timeout: 3000}).toBeTruthy().then(async () => {
    const snapshot = await readDebug(page);
    return snapshot.fallingPhotos.find((item) => item.visible
      && item.screenX !== undefined
      && item.screenY !== undefined
      && item.screenY > canvasBox.y
      && item.screenY < canvasBox.y + canvasBox.height)!;
  });

  await page.mouse.click(photo.screenX!, photo.screenY!);
  await expect(page.locator('dialog')).toBeVisible();
  expect(errors).toEqual([]);

  const effect = page.locator('[data-effect]');
  await page.locator('[data-gallery-close]').click();
  await effect.click();
  await expect(page.locator('.gift-status')).toHaveClass(/is-visible/);
  await expect(page.locator('.gift-status')).not.toHaveClass(/is-visible/, {timeout: 3500});

  if (info.project.name === 'mobile') {
    expect((await readDebug(page)).mode).toBe('tree');
  }
});

test('existing controls and lightbox remain usable', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

  await page.goto('./');
  const effect = page.locator('[data-effect]');
  const sound = page.locator('[data-sound]');
  const upload = page.locator('[data-upload]');
  const edit = page.locator('[data-edit]');
  const hint = page.locator('.scene-hint');
  const actions = page.locator('.gift-actions').first();

  await expect(effect).toBeVisible();
  await expect(sound).toBeVisible();
  await expect(upload).toBeVisible();
  await expect(edit).toBeVisible();
  await expect(page.getByRole('button', {name: 'Mở album', exact: true})).toHaveCount(0);
  await expect(hint).toContainText('Kéo để xoay');

  const hintBox = await hint.boundingBox();
  const actionsBox = await actions.boundingBox();
  expect(hintBox && actionsBox && hintBox.y + hintBox.height <= actionsBox.y).toBeTruthy();

  await edit.click();
  await expect(page.locator('#gift-gallery')).toBeVisible();
  const buttons = page.locator('[data-memories] button');
  await expect(buttons).toHaveCount(8);
  await buttons.first().click();
  const dialog = page.locator('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('img')).toHaveJSProperty('naturalWidth', 600);
  await page.locator('[data-prev]').click();
  await expect(dialog.locator('h2')).toHaveText('Sáng hôm sau');
  await page.locator('[data-close]').click();

  await effect.click();
  await expect(effect).toHaveAttribute('aria-pressed', 'false');
  await effect.click();
  await expect(effect).toHaveAttribute('aria-pressed', 'true');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});
