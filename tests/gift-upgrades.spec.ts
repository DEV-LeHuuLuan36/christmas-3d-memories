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

test('letter preview opens an envelope before the full letter and celebrates on close', async ({page}, info) => {
  await page.goto('./');
  await page.getByRole('button', {name: 'Chỉnh sửa', exact: true}).click();
  await expect(page.locator('.gallery-heading [data-save-card]')).toBeVisible();
  await expect(page.locator('text=Lá thư mở từ hộp quà dưới gốc cây')).toHaveCount(0);
  await page.getByRole('button', {name: 'Xem thử thư & pháo hoa', exact: true}).click();

  const modal = page.locator('[data-letter-modal]');
  const envelope = modal.locator('[data-letter-envelope]');
  await expect(modal).toBeVisible();
  await expect(envelope).toHaveAttribute('data-state', 'closed');
  await expect(modal).toContainText('Chạm vào phong bì để mở thư');
  await expect(modal.locator('[data-letter-sheet]')).toBeHidden();
  expect(await page.evaluate(() => window.__CHRISTMAS_DEBUG__!.giftMeshCount)).toBe(0);

  await envelope.click();
  await expect(envelope).toHaveAttribute('data-state', 'opened');
  await expect(modal.locator('[data-letter-sheet]')).toBeVisible();
  await expect.poll(() => envelope.evaluate((node) => {
    const style = getComputedStyle(node);
    return {opacity: style.opacity, pointerEvents: style.pointerEvents};
  })).toEqual({opacity: '0', pointerEvents: 'none'});
  await expect.poll(async () => await modal.locator('[data-letter-sheet]').evaluate((node) => ({
    width: node.getBoundingClientRect().width,
    state: node.getAttribute('data-state'),
  }))).toMatchObject({state: 'expanded'});
  const sheetWidth = await modal.locator('[data-letter-sheet]').evaluate((node) => node.getBoundingClientRect().width);
  if (info.project.name === 'desktop') expect(sheetWidth).toBeGreaterThanOrEqual(500);
  else expect(sheetWidth).toBeGreaterThan(0.8 * info.project.use.viewport.width);
  await expect(modal).toContainText('Lá thư Giáng sinh');
  await expect(modal).toContainText('Gửi người mình thương');
  await expect(modal).toContainText('Thương mến,');

  await modal.getByRole('button', {name: 'Đóng thư'}).click();
  await expect(page.locator('[data-celebration-message]')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__CHRISTMAS_DEBUG__!.fireworksActive)).toBe(true);
});

test('theme swatches visibly recolor the whole tree and move active state', async ({page}) => {
  await page.goto('./');
  await page.getByRole('button', {name: 'Chỉnh sửa', exact: true}).click();
  const expected = [
    ['champagne', 'rgb(243, 213, 155)', '#f3d59b'],
    ['rose', 'rgb(242, 167, 184)', '#f2a7b8'],
    ['arctic', 'rgb(143, 211, 255)', '#8fd3ff'],
    ['evergreen', 'rgb(67, 163, 120)', '#43a378'],
  ] as const;
  for (const [theme, color, hex] of expected) {
    const swatch = page.locator(`.theme-swatches button[data-theme="${theme}"]`);
    await expect(swatch).toHaveCSS('background-color', color);
    await swatch.click();
    await expect.poll(() => page.evaluate(() => window.__CHRISTMAS_DEBUG__!.treeColor)).toBe(hex);
    await expect(swatch).toHaveAttribute('aria-pressed', 'true');
    await expect(swatch).toHaveClass(/is-active/);
    await expect(page.locator('.theme-swatch.is-active')).toHaveCount(1);
    await expect(page.locator('.theme-swatch[aria-pressed="true"]')).toHaveCount(1);
  }
});

test('aurora theme gradients the canopy and custom color is shareable', async ({page}) => {
  await page.goto('./');
  await page.getByRole('button', {name: 'Chỉnh sửa', exact: true}).click();

  const aurora = page.locator('.theme-swatches button[data-theme="aurora"]');
  await expect(aurora).toHaveCSS('background-image', /gradient/i);
  await aurora.click();
  await expect.poll(() => page.evaluate(() => window.__CHRISTMAS_DEBUG__!.theme)).toBe('aurora');
  await expect(page.locator('.theme-swatch.is-active')).toHaveCount(1);
  await expect(page.locator('.theme-swatch[aria-pressed="true"]')).toHaveCount(1);
  const auroraSamples = await page.evaluate(() => window.__CHRISTMAS_DEBUG__!.treeColorSamples);
  expect(auroraSamples.root).not.toBe(auroraSamples.top);

  const customInput = page.locator('input[data-custom-color]');
  await customInput.fill('#ff66aa');
  await expect.poll(() => page.evaluate(() => window.__CHRISTMAS_DEBUG__!.theme)).toBe('custom:#ff66aa');
  await expect(customInput).toHaveValue('#ff66aa');
  await expect(page.locator('.theme-swatch[data-theme="custom"]')).toHaveClass(/is-active/);
});

test('publishes complete Open Graph metadata and a valid preview image', async ({page}) => {
  await page.goto('./');
  await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute('href', './favicon.svg');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://dev-lehuuluan36.github.io/christmas-3d-memories/');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', 'Một món quà Giáng sinh 3D lưu giữ những khoảnh khắc đáng nhớ. Chạm để mở thư và ngắm cây thông ánh sáng.');
  const required = {
    'og:type': 'website',
    'og:locale': 'vi_VN',
    'og:site_name': 'Christmas 3D Memories',
    'og:url': 'https://dev-lehuuluan36.github.io/christmas-3d-memories/',
    'og:title': 'Giáng sinh vui vẻ · Thiệp 3D tương tác',
    'og:description': 'Một món quà Giáng sinh 3D lưu giữ những khoảnh khắc đáng nhớ. Chạm để mở thư và ngắm cây thông ánh sáng.',
    'og:image': 'https://dev-lehuuluan36.github.io/christmas-3d-memories/og-preview.png?v=2',
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': 'Thiệp Giáng sinh 3D với cây thông ánh sáng champagne',
    'twitter:card': 'summary_large_image',
    'twitter:title': 'Giáng sinh vui vẻ · Thiệp 3D tương tác',
    'twitter:description': 'Một món quà Giáng sinh 3D lưu giữ những khoảnh khắc đáng nhớ. Chạm để mở thư và ngắm cây thông ánh sáng.',
    'twitter:image': 'https://dev-lehuuluan36.github.io/christmas-3d-memories/og-preview.png?v=2',
  } as const;
  for (const [property, content] of Object.entries(required)) {
    await expect(page.locator(`meta[property="${property}"], meta[name="${property}"]`)).toHaveAttribute('content', content);
  }
  const preview = page.locator('img[data-og-preview]').first();
  await expect(preview).toHaveCount(0);
  const image = await page.evaluate(async () => {
    const response = await fetch('./og-preview.png');
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.src = url;
    await image.decode();
    const result = {width: image.naturalWidth, height: image.naturalHeight, size: blob.size, type: blob.type};
    URL.revokeObjectURL(url);
    return result;
  });
  expect(image).toEqual(expect.objectContaining({width: 1200, height: 630, type: 'image/png'}));
  expect(image.size).toBeLessThan(250 * 1024);
});

for (const viewport of [{name:'desktop', width:1440, height:900}, {name:'mobile narrow', width:360, height:640}, {name:'mobile', width:390, height:844}]) {
  test(`cinema mode toggles cleanly on ${viewport.name}`, async ({page}) => {
    await page.setViewportSize({width: viewport.width, height: viewport.height});
    await page.goto('./');
    const toggle = page.locator('[data-cinema-toggle]');
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-label', 'Ẩn giao diện');
    for (const selector of ['.letterhead', '.scene-hint', 'progress', '.gift-actions', '.author-credit', '.gift-status']) {
      await expect(page.locator(selector).first()).toHaveCSS('transition-duration', /0\.28s/);
    }
    await toggle.click();
    await expect(page.locator('html')).toHaveAttribute('data-cinema', 'true');
    await expect(toggle).toHaveAttribute('aria-label', 'Hiện giao diện');
    await toggle.evaluate((element) => (element as HTMLButtonElement).blur());
    await page.mouse.move(2, 2);
    await expect(toggle).toHaveCSS('opacity', '0.28');
    await expect.poll(() => page.evaluate(() => ['.letterhead', '.scene-hint', 'progress', '.gift-actions', '.author-credit']
      .map(selector => getComputedStyle(document.querySelector(selector)!).pointerEvents === 'none' && getComputedStyle(document.querySelector(selector)!).opacity === '0'))).toEqual([true, true, true, true, true]);
    await toggle.click();
    await expect(page.locator('html')).not.toHaveAttribute('data-cinema', 'true');
    await page.locator('#scene').dblclick({position:{x: 10, y: 10}});
    await expect(page.locator('html')).toHaveAttribute('data-cinema', 'true');
    await page.keyboard.press('h');
    await expect(page.locator('html')).not.toHaveAttribute('data-cinema', 'true');
    await page.keyboard.press('Escape');
    await expect(page.locator('html')).not.toHaveAttribute('data-cinema', 'true');
  });
}
