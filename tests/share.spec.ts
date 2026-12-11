import {test, expect, type Page} from '@playwright/test';

async function files(page:Page, count:number) {
  const png = await page.evaluate(() => document.createElement('canvas').toDataURL().split(',')[1]);
  return Array.from({length:count}, (_,i) => ({name:`winter-${i}.png`, mimeType:'image/png', buffer:Buffer.from(png,'base64')}));
}
test('wheel reaches one third of default distance after resize', async ({page}) => {
  await page.goto('./');
  await page.setViewportSize({width:900,height:800});
  const distance = () => page.evaluate(() => window.__CHRISTMAS_DEBUG__!.cameraPosition.z);
  await page.waitForTimeout(200);
  const initial = await distance();
  await page.mouse.move(450,400);
  for(let i=0;i<6;i++) await page.mouse.wheel(0,-1200);
  await expect.poll(async () => (await distance())/initial).toBeLessThanOrEqual(.35);
  expect(await distance()/initial).toBeGreaterThanOrEqual(.30);
});

test('album accepts only remaining slots', async ({page}) => {
  await page.goto('./'); await page.locator('[data-edit]').click();
  await page.locator('input[accept="image/*"]').setInputFiles(await files(page,15));
  await expect(page.locator('.album-count')).toHaveText('20 / 20 ảnh');
  await expect(page.locator('.album-row')).toHaveCount(20);
  await expect(page.locator('.gift-status')).toHaveText('Tối đa 20 ảnh kỷ niệm.');
  expect(await page.evaluate(() => window.__CHRISTMAS_DEBUG__!.photoCount)).toBe(20);
});

test('default page stays clean and editing the recipient does not rewrite the URL', async ({page}) => {
  await page.goto('./');
  const cleanUrl = await page.evaluate(() => location.href);
  expect(new URL(cleanUrl).search).toBe('');
  await page.locator('[data-edit]').click();
  await page.locator('#gift-gallery').getByRole('button', {name: 'Chia sẻ link', exact: true}).click();
  await expect(page.getByLabel('Link đã tạo')).toHaveValue(/\/christmas-3d-memories\/$/);
  await page.locator('[data-recipient-edit]').click();
  const input = page.locator('.recipient-line input');
  await input.fill('Lan');
  await page.locator('[data-recipient-save]').click();
  expect(new URL(await page.evaluate(() => location.href)).search).toBe('');
});

test('explicit share uploads once, creates a manifest, and reopens the gift', async ({page}) => {
  let imageUploads = 0, rawUploads = 0, rawBody = '';
  await page.route('https://api.cloudinary.com/**', async route => {
    if (route.request().url().endsWith('/raw/upload')) {
      rawUploads++;
      const body = route.request().postDataBuffer()!.toString('utf8');
      expect(body).toContain('christmas_gift');
      rawBody = body;
      await route.fulfill({json:{public_id:'gifts/manifest_01.json'}});
      return;
    }
    imageUploads++;
    const body = route.request().postDataBuffer()!.toString('latin1');
    expect(body).toContain('christmas_gift'); expect(body).toContain('image/webp');
    await route.fulfill({json:{public_id:'gifts/test_01'}});
  });
  await page.route('https://res.cloudinary.com/**', route => route.fulfill({path:'public/photos/memory-01.svg',headers:{'content-type':'image/svg+xml','access-control-allow-origin':'*'}}));
  await page.goto('./?to=Hạnh'); await page.locator('[data-effect]').click(); await page.locator('[data-edit]').click();
  await page.locator('input[accept="image/*"]').setInputFiles(await files(page,1));
  await expect(page.locator('.album-row')).toHaveCount(17); expect(imageUploads).toBe(0);
  const share = page.locator('#gift-gallery').getByRole('button',{name:'Chia sẻ link',exact:true});
  await expect(share).toBeVisible(); await share.click();
  await expect(page.getByLabel('Link đã tạo')).toHaveValue(/\/christmas-3d-memories\/\?g=gifts%2Fmanifest_01\.json$/);
  expect(imageUploads).toBe(1); expect(rawUploads).toBe(1);
  expect(rawBody).toContain('{"to":"Hạnh","m":"fall","p":["gifts/test_01"]}');
  const shareUrl = await page.getByLabel('Link đã tạo').inputValue();
  await page.route('https://res.cloudinary.com/ftdv3vzk/raw/upload/gifts/manifest_01.json', route => route.fulfill({
    json:{to:'Hạnh',m:'fall',p:['gifts/test_01']},
  }));
  const errors:string[]=[]; page.on('pageerror',e=>errors.push(e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto(shareUrl); await expect(page.locator('#recipient')).toHaveText('Gửi Hạnh'); await expect(page.locator('[data-effect]')).toHaveText('Hiệu ứng: Ảnh rơi');
  await page.locator('[data-edit]').click(); const thumb=page.locator('.album-row img'); await expect(thumb).toHaveCount(1);
  await expect(thumb).toHaveAttribute('src','https://res.cloudinary.com/ftdv3vzk/image/upload/f_auto,q_auto,w_900/gifts/test_01'); await expect(thumb).toHaveJSProperty('naturalWidth',600);
  await expect.poll(()=>page.evaluate(()=>window.__CHRISTMAS_DEBUG__!.photoCount)).toBe(1); expect(errors).toEqual([]);
  await page.goto('./'); await page.locator('[data-edit]').click(); await expect(page.locator('.album-row')).toHaveCount(16);
});
