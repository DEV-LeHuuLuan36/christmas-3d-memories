import {test, expect} from '@playwright/test';

test('cinematic tree controls, album focus and local image pipeline', async ({page}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

  await page.goto('./');
  const effect = page.locator('[data-effect]');
  const sound = page.locator('[data-sound]');
  const upload = page.locator('[data-upload]');
  const edit = page.locator('[data-edit]');
  const scene = page.locator('#scene');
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

  await expect(page.locator('progress')).toBeHidden({timeout: 12000});
  await expect.poll(
    async () => page.locator('progress').getAttribute('data-cycle'),
    {timeout: 11000},
  ).toBe('2');

  const bounds = (await scene.boundingBox())!;
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y, {steps: 5});
  await page.mouse.move(x, y);
  await page.mouse.up();
  if (info.project.name === 'mobile') await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);

  await expect(hint).toContainText('Chọn một khung ảnh');
  const buttons = page.locator('[data-memories] button');
  await expect(buttons).toHaveCount(8);
  await buttons.first().focus();
  await buttons.first().press('Enter');
  const dialog = page.locator('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('img')).toHaveJSProperty('naturalWidth', 600);
  await page.locator('[data-prev]').click();
  await expect(dialog.locator('h2')).toHaveText('Sáng hôm sau');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');

  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 512;
    return canvas.toDataURL().split(',')[1];
  });
  await page.locator('input[type=file]').setInputFiles({
    name: 'Kỷ niệm.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  });
  await expect(buttons).toHaveCount(9);
  await buttons.last().focus();
  await buttons.last().press('Enter');
  await expect(dialog.locator('img')).toHaveJSProperty('naturalWidth', 1024);
  await page.locator('[data-close]').click();

  await edit.click();
  await expect(page.locator('#gift-gallery')).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Chỉnh sửa album'})).toBeVisible();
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
