import {test, expect, type Page} from '@playwright/test';
import {readFileSync} from 'node:fs';
const track = {name:'winter.webm', mimeType:'audio/webm', buffer:readFileSync('tests/fixtures/chime.webm')};
const cdn = 'https://res.cloudinary.com/ftdv3vzk';
async function edit(page:Page) {
  await page.goto('./');
  await page.getByRole('button',{name:'Chỉnh sửa',exact:true}).click({timeout:3500});
  await expect(page.getByRole('heading',{name:'Chỉnh sửa',exact:true})).toBeVisible();
}

test('custom soundtrack plays, rejects invalid selections and restores default', async ({page}) => {
  await edit(page);
  const player = page.locator('audio');
  const input = page.locator('input[accept^="audio/"]');
  await input.setInputFiles({...track,buffer:Buffer.alloc(5*1024*1024+1)});
  await expect(page.locator('.gift-status')).toHaveText('Tệp nhạc vượt quá 5 MB. Vui lòng chọn tệp nhẹ hơn.');
  await input.setInputFiles({...track,name:'winter.wav',mimeType:'audio/wav'});
  await expect(page.locator('.gift-status')).toContainText('định dạng');
  const pick = page.waitForEvent('filechooser');
  await page.getByRole('button',{name:'Chọn nhạc (≤ 5 MB)'}).click();
  await (await pick).setFiles(track);
  await expect(page.getByText(track.name,{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Xóa nhạc đã thêm'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Chọn nhạc (≤ 5 MB)'})).toBeHidden();
  await expect(page.locator('[data-sound]')).toHaveText('Nhạc: Bật');
  await expect(player).toHaveJSProperty('loop',true);
  await expect.poll(()=>player.evaluate(el=>el.currentTime)).toBeGreaterThan(0);
  const src = await player.getAttribute('src');
  await expect(input).toBeDisabled();
  await page.locator('[data-sound]').click();
  await expect(player).toHaveJSProperty('paused',true);
  await page.getByRole('button',{name:'Xóa nhạc đã thêm'}).click();
  await expect(player).toHaveAttribute('src',/audio\/nocturne\.wav$/);
  await expect(page.getByText('Nhạc Giáng sinh mặc định')).toBeVisible();
  await expect(page.getByRole('button',{name:'Xóa nhạc đã thêm'})).toBeHidden();
  await expect(page.getByRole('button',{name:'Chọn nhạc (≤ 5 MB)'})).toBeVisible();
  await expect(input).toBeEnabled();
  await expect.poll(()=>player.evaluate(el=>el.currentTime)).toBeGreaterThan(0);
  await input.setInputFiles({...track,name:'encore.webm'});
  await expect(page.getByText('encore.webm',{exact:true})).toBeVisible();
  expect(await page.evaluate(url=>fetch(url!).then(()=>false,()=>true),src)).toBe(true);
});

test('audio-only gift uploads on explicit share once and reopens with the shared track',async({page})=>{
  let uploads=0, manifests=0;
  let metadata: {a?:string} = {};
  await page.route('https://api.cloudinary.com/v1_1/ftdv3vzk/video/upload',async route=>{
    const body=route.request().postDataBuffer()!;
    expect(body.includes(track.buffer)).toBe(true); expect(body.toString('latin1')).toContain('christmas_gift');
    uploads++; await route.fulfill({json:{public_id:'music/chime'}});
  });
  await page.route('https://api.cloudinary.com/v1_1/ftdv3vzk/raw/upload',async route=>{
    metadata=JSON.parse(route.request().postDataBuffer()!.toString().match(/\{[^\r\n]+\}/)![0]);
    manifests++; await route.fulfill({json:{public_id:'gift.json'}});
  });
  await edit(page); await page.locator('input[accept^="audio/"]').setInputFiles(track);
  await expect(page.getByText(track.name,{exact:true})).toBeVisible(); expect(uploads).toBe(0);
  const share=page.locator('[data-share]');
  for(let i=1;i<=2;i++) { await share.click(); await expect.poll(()=>manifests).toBe(i); await expect(share).toBeEnabled(); }
  expect(uploads).toBe(1); expect(metadata.a).toBe('music/chime');
  const link=await page.getByLabel('Link đã tạo').inputValue(); expect(new URL(link).search).toBe('?g=gift.json');
  await page.route(`${cdn}/raw/upload/gift.json`,route=>route.fulfill({json:metadata}));
  const src=`${cdn}/video/upload/f_mp3,q_auto:eco/music/chime`;
  await page.route(src,route=>route.fulfill({contentType:track.mimeType,body:track.buffer}));
  await page.goto(link); await expect(page.locator('audio')).toHaveAttribute('src',src);
  await expect(page.locator('audio')).toHaveJSProperty('paused',true);
  await page.getByRole('button',{name:'Nhạc: Tắt'}).click();
  await expect.poll(()=>page.locator('audio').evaluate(el=>el.currentTime)).toBeGreaterThan(0);
});
