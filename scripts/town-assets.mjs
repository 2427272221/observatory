// 在本地从生活世界提取纯风景底片。只导出底层画布，忽略星灯、文章与浏览器界面。
import {chromium} from 'playwright';
import {once} from 'node:events';
import {preview} from './serve.mjs';
import sharp from 'sharp';
const server=preview(0);
await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
try{
  for(const [key,width,height] of [['wide',1920,1080],['tall',960,1720]]){
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    await page.goto('http://127.0.0.1:'+server.address().port+'/observatory/#stage');
    await page.waitForSelector('[data-mode=explore]');
    await page.locator('#index').click();
    await page.locator('[data-target=life]').click();
    await page.waitForSelector('[data-arrived=life]');
    const src=await page.locator('#artwork canvas').first().evaluate(canvas=>canvas.toDataURL());
    await sharp(Buffer.from(src.split(',')[1],'base64')).webp({quality:91}).toFile('public/art/town-'+key+'.webp');
    await page.close();
  }
}finally{await browser.close();server.close()}
