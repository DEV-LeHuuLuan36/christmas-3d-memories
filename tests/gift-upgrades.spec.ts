import {test, expect} from '@playwright/test';

test('shared manifest opens through a single gift-opening card', async ({page}) => {
  await page.route('https://res.cloudinary.com/ftdv3vzk/raw/upload/gifts/welcome.json', route =>
    route.fulfill({json: {to: 'Minh Anh', m: 'orbit', p: [], w: 'Một mùa thật dịu dàng.', l: 'Lá thư riêng.'}}),
  );
  await page.goto('./?g=gifts/welcome.json');

  const card = page.locator('[data-gift-opening]');
  await expect(card).toBeVisible();
  await expect(card).toContainText('Có một món quà Giáng sinh gửi đến Minh Anh');
  await expect(card.getByRole('button', {name: 'Mở quà'})).toBeVisible();
  await expect(page.locator('[data-gift-opening] button')).toHaveCount(1);

  await card.getByRole('button', {name: 'Mở quà'}).click();
  await expect(card).toBeHidden();
  await expect(page.locator('#greeting')).toHaveText('Một mùa thật dịu dàng.');
});

test('greeting and letter can be edited without changing the address', async ({page}) => {
  await page.goto('./');
  const cleanUrl = await page.evaluate(() => location.href);

  await page.locator('[data-greeting-edit]').click();
  await page.locator('[data-greeting-input]').fill('Lời chúc mới thật ấm áp.');
  await page.locator('[data-greeting-save]').click();
  await expect(page.locator('#greeting')).toHaveText('Lời chúc mới thật ấm áp.');
  await expect(page.locator('#greeting')).toBeVisible();
  await expect(page.locator('[data-greeting-edit]')).toBeVisible();
  await expect(page.locator('[data-greeting-input]')).toBeHidden();
  await page.locator('[data-greeting-edit]').click();
  await expect(page.locator('[data-greeting-input]')).toBeVisible();
  await page.locator('[data-greeting-input]').fill('Lời chúc bằng Enter.');
  await page.locator('[data-greeting-input]').press('Enter');
  await expect(page.locator('#greeting')).toHaveText('Lời chúc bằng Enter.');
  await expect(page.locator('#greeting')).toBeVisible();
  await expect(page.locator('[data-greeting-edit]')).toBeVisible();
  await page.locator('[data-greeting-edit]').click();
  await page.locator('[data-greeting-input]').fill('Không lưu');
  await page.locator('[data-greeting-input]').press('Escape');
  await expect(page.locator('#greeting')).toHaveText('Lời chúc bằng Enter.');
  await expect(page.locator('#greeting')).toBeVisible();
  await expect(page.locator('[data-greeting-edit]')).toBeVisible();
  expect(await page.evaluate(() => location.href)).toBe(cleanUrl);

  await page.getByRole('button', {name: 'Chỉnh sửa', exact: true}).click();
  const letter = page.locator('[data-letter-input]');
  await expect(letter).toBeVisible();
  await letter.fill('Lá thư Giáng sinh dài và dịu dàng.');
  await expect(letter).toHaveValue('Lá thư Giáng sinh dài và dịu dàng.');
});

test('theme controls update the scene without morphing the tree', async ({page}) => {
  await page.goto('./');
  const before = await page.evaluate(() => window.__CHRISTMAS_DEBUG__!.treeShape);
  await page.getByRole('button', {name: 'Chỉnh sửa', exact: true}).click();
  await page.locator('[data-theme="rose"]').click();
  await expect.poll(() => page.evaluate(() => window.__CHRISTMAS_DEBUG__!.theme)).toBe('rose');
  const after = await page.evaluate(() => window.__CHRISTMAS_DEBUG__!.treeShape);
  expect(after.height).toBeCloseTo(before.height, 4);
  expect(after.width).toBeCloseTo(before.width, 4);
});

test('save card downloads a PNG action without changing the scene state', async ({page}) => {
  await page.goto('./');
  const before = await page.evaluate(() => window.__CHRISTMAS_DEBUG__!.treeId);
  const download = page.waitForEvent('download');
  await page.getByRole('button', {name: 'Chỉnh sửa', exact: true}).click();
  await page.getByRole('button', {name: 'Lưu thiệp', exact: true}).click();
  await expect((await download).suggestedFilename()).toBe('giang-sinh-vui-ve.png');
  await expect.poll(() => page.evaluate(() => window.__CHRISTMAS_DEBUG__!.treeId)).toBe(before);
});
