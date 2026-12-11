import {test,expect} from '@playwright/test';
test('tree, album, focus, replay and local image pipeline',async({page}, info)=>{
 const errors:string[]=[]; page.on('pageerror',e=>errors.push(e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('./'); const mode=page.locator('[data-mode]'), scene=page.locator('#scene');
 await expect(mode).toBeVisible(); await expect(page.locator('progress')).toBeHidden({timeout:12000});
 const b=(await scene.boundingBox())!, x=b.x+b.width/2,y=b.y+b.height/2;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+60,y,{steps:5});await page.mouse.move(x,y);await page.mouse.up();
 await expect(mode).toHaveAttribute('aria-expanded','false');
 if(info.project.name==='mobile') await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
 await expect(mode).toHaveAttribute('aria-expanded','true');
 const buttons=page.locator('[data-memories] button'); await expect(buttons).toHaveCount(8);
 await buttons.first().focus();await buttons.first().press('Enter');const dialog=page.locator('dialog');await expect(dialog).toBeVisible();
 await expect(dialog.locator('img')).toHaveJSProperty('naturalWidth',600);await page.locator('[data-prev]').click();await expect(dialog.locator('h2')).toHaveText('Sáng hôm sau');await page.keyboard.press('ArrowRight');await page.keyboard.press('Escape');
 const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=2048;c.height=512;return c.toDataURL().split(',')[1]});
 await page.locator('input[type=file]').setInputFiles({name:'Kỷ niệm.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await expect(buttons).toHaveCount(9);await buttons.last().focus();await buttons.last().press('Enter');await expect(dialog.locator('img')).toHaveJSProperty('naturalWidth',1024);await page.locator('[data-close]').click();
 await page.locator('[data-replay]').click();await expect(mode).toHaveAttribute('aria-expanded','false');await expect(page.locator('progress')).toBeVisible(); expect(errors).toEqual([]);
});
