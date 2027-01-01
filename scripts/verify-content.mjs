import { chromium } from 'playwright';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { preview } from './serve.mjs';
import { fixture } from './reading-fixture.mjs';
import { patterns } from '../src/components/starmap/catalog.ts';

const output = process.env.READING_CAPTURE || '.cache/content-check';
mkdirSync(output,{recursive:true});
const errors = [];
const browser = await chromium.launch({channel:'chrome'});
const servers = [];
async function serve(dir) {
  const server = preview(0,dir);
  servers.push(server);
  await once(server,'listening');
  return 'http://127.0.0.1:'+server.address().port+'/observatory/';
}

async function open(base, width=1440, javaScriptEnabled=true) {
  const phone = width<600;
  const p = await browser.newPage({
    viewport:{width,height:phone?844:900}, reducedMotion:'reduce', deviceScaleFactor:phone?2:1,
    isMobile:phone, hasTouch:phone, javaScriptEnabled
  });
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
  await p.goto(base,{timeout:90000});
  await p.evaluate(()=>document.fonts.ready);
  if(javaScriptEnabled && new URL(base).pathname==='/observatory/') await p.waitForSelector('[data-mode=explore]');
  return p;
}
async function shot(p,name,selector) {
  await p.evaluate(()=>document.fonts.ready);
  const target = selector ? p.locator(selector) : p;
  const fullPage = name.startsWith('05-reading');
  await target.screenshot({path:join(output,name+'.png'),animations:'disabled',...(fullPage && {fullPage})});
}
async function readable(p) {
  await p.locator('.prose img').evaluate(im=>im.decode());
  const metrics = await p.locator('.prose').evaluate(el=>{
    const style=getComputedStyle(el);
    return [el.clientWidth,parseFloat(style.fontSize),parseFloat(style.lineHeight),document.documentElement.scrollWidth-innerWidth];
  });
  console.log('阅读排版',p.viewportSize(), '正文宽度、字号、行高、横向溢出 (px)',metrics);
  assert.ok(metrics[0]<=720 && metrics[1]>=17 && metrics[1]<=18);
  assert.ok(Math.abs(metrics[2]/metrics[1]-1.8)<.01);
  assert.equal(metrics[3],0);
  assert.equal(await p.locator('h1').textContent(),'山间月色 · 排版测试');
  assert.equal(await p.locator('article .star-chart').count(),1);
  assert.ok(await p.locator('.prose img').evaluate(im=>im.naturalWidth>0 && im.width===im.closest('.prose').clientWidth));
}
const press = (p,key) => p.keyboard.press(key);
async function emptySite(base) {
  const p=await open(base);
  const catalog=JSON.parse(await p.locator('#catalog').textContent());
  if(catalog.some(group=>group.length)){await p.close();return}
  const pages=readdirSync('dist',{recursive:true}).filter(n=>n.endsWith('.html'));
  if(!readdirSync('src/content',{recursive:true}).some(n=>n.endsWith('.md'))) assert.deepEqual(pages.sort(),['404.html','index.html']);
  assert.equal(await p.locator('.lantern,.work-note,.timeline,.postscripts a,[href*="github.com"]').count(),0);
  assert.equal(await p.locator('.atlas-index a').count(),8);
  assert.equal(await p.locator('.postscripts,.timeline,.town-fire').count(),0);
  assert.equal(await p.locator('.silent p').textContent(),'此星未亮');
  for(const {id} of patterns) {
    await p.locator('[data-id="'+id+'"]').click();
    await p.waitForSelector('[data-empty] #verse');
    assert.equal(await p.locator('#verse').textContent(),'此星未亮');
    if(id==='visual') {
      await p.waitForSelector('[data-arrived=visual]');
      await shot(p,'02-empty-valley');
    }
    await press(p,'Escape');
    await p.waitForSelector('#stage:not([data-world],[data-empty])');
  }
  await p.mouse.move(570,590);
  await p.mouse.wheel(0,-150);
  await p.waitForTimeout(100);
  await p.mouse.wheel(0,160);
  await p.waitForTimeout(100);
  assert.equal(await p.evaluate(()=>scrollY),0);
  await p.mouse.wheel(0,1000);
  await p.waitForFunction(()=>scrollY>100);
  await shot(p,'01-journal','#journal');
  await p.locator('[data-visit=visual]').click();
  await p.waitForSelector('[data-arrived=visual]');
  assert.equal(await p.evaluate(()=>scrollY),0);
  await press(p,'Escape');
  await p.close();

  const phone=await open(base,390);
  const session=await phone.context().newCDPSession(phone);
  const touch=(type,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:164,y}]:[]});
  await touch('touchStart',670);
  for(let y=640;y>100;y-=40) await touch('touchMove',y);
  await touch('touchEnd');
  await phone.waitForFunction(()=>scrollY>200);
  await phone.waitForTimeout(500);
  await shot(phone,'01-journal-phone','#journal');
  await phone.locator('.to-map').tap();
  await phone.waitForFunction(()=>scrollY===0);
  await phone.close();
  const simple=await open(base,390,false);
  assert.equal(await simple.locator('#stage').isVisible(),false);
  await simple.locator('[href="#chapter-visual"]').click();
  assert.ok(await simple.locator('#chapter-visual p').isVisible());
  await simple.close();
  console.log('PASS 空构建、八个星座、滚轮与触屏滚动、无脚本目录');
}
// 用隔离副本检查河畔的灯火与时间线一一对应，翻页后仍能点击到对应的文章。
async function town(base,width){
  const p=await open(base+'#journal',width);
  const hit=selector=>width===390?p.locator(selector).tap():p.locator(selector).click();
  await p.waitForFunction(()=>scrollY>=document.querySelector('#stage').clientHeight-1);
  const links=await p.locator('.timeline a').evaluateAll(nodes=>nodes.map(a=>[a.href,a.querySelector('h3').textContent]));
  const visited=[];
  for(const i of [1,2,3]){
    assert.equal(await p.locator('#town-page').textContent(),i+' / 3');
    const visible=await p.locator('.town-fire:visible').evaluateAll(items=>items.map(a=>{
      const r=a.getBoundingClientRect();
      if(r.width<44||r.height<44||document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('a')!==a)
        throw Error('灯火无法点选 '+a.href);
      return [a.href,a.getAttribute('aria-label')];
    }));
    assert.equal(visible.length,i===3?2:6);
    visited.push(...visible);
    await shot(p,'town-'+width+'-'+i);
    await hit('#town-next');
  }
  assert.deepEqual(visited,links);
  assert.equal(await p.locator('#town-page').textContent(),'1 / 3');
  await hit('#town-prev');
  assert.equal(await p.locator('#town-page').textContent(),'3 / 3');
  await hit('.fire-group:not([hidden]) .town-fire:last-child');
  await p.waitForURL(links.at(-1)[0]);
  assert.equal(await p.locator('article h1').textContent(),links.at(-1)[1]);
  await p.close();
  console.log('PASS',width,'小镇灯火 6+6+2、前后翻页、时间线匹配及进入文章');
}
async function contentSite(base,dist) {
  const p=await open(base);
  const titles=await p.locator('.timeline h3').allTextContents();
  assert.equal(titles.length,14);
  assert.deepEqual(titles.slice(0,3),['山间月色 · 排版测试','时间线测试','第二灯位 · 链接测试']);
  const html = readFileSync(join(dist,'index.html'),'utf8');
  assert.doesNotMatch(html,/仅链接可见测试|影像仅链接测试|visual\/direct|image\/direct|造物私密测试/);
  const title = '[data-id=visual]';
  for(let i=0;i<4;i++)await press(p,'ArrowRight');
  assert.ok(await p.locator(title+':focus').count());
  await shot(p,'03-select');
  await press(p,'Enter');
  await p.waitForSelector('[data-arrived=visual]');
  await press(p,'Tab');
  assert.equal(await p.locator('.lantern:focus').getAttribute('href'),'/observatory/visual/sample/');
  await shot(p,'04-lantern');
  await press(p,'Enter');
  await p.waitForURL(base+'visual/sample/');
  await readable(p);
  await shot(p,'05-reading');
  await p.locator('.zoom').click();
  assert.ok(await p.locator('dialog[aria-label=图片放大预览]').isVisible());
  await press(p,'Escape');
  assert.ok(await p.locator('dialog[aria-label=图片放大预览]').isHidden());
  assert.equal(p.url(),base+'visual/sample/');
  await press(p,'Escape');
  await p.waitForSelector('#stage[data-mode=explore]');
  await p.waitForSelector(title+':focus');
  await shot(p,'06-return');
  await press(p,'Enter');
  await p.waitForSelector('[data-arrived=visual]');
  // 两盏灯均按真实用户的鼠标命中检查，避免层顺序变动后悄悄飞出屏幕。
  const lamps=await p.locator('.lantern').evaluateAll(nodes=>nodes.map(node=>{
    const r=node.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    return [node.closest('.range').dataset.range,!!document.elementFromPoint(x,y)?.closest('.lantern')];
  }));
  assert.deepEqual(lamps,[['1',true],['2',true]]);
  await p.locator('.lantern').last().click();
  await p.waitForURL(base+'visual/second/');
  await p.locator('[rel=next]').click();
  await p.waitForURL(base+'visual/sample/');
  assert.equal(await p.locator('[rel=prev]').getAttribute('href'),'/observatory/visual/second/');
  await p.locator('footer .home').click();
  await p.waitForSelector(title+':focus');
  await p.locator('[data-id=text]').click();
  await p.waitForSelector('[data-arrived=text]');
  await press(p,'Tab');
  assert.equal(await p.locator('.pin:focus').getAttribute('href'),'/observatory/text/pin/');
  await press(p,'Enter');
  await p.waitForSelector('article');
  assert.equal(await p.locator('h1').textContent(),'时间线测试');
  await p.close();

  const phone=await open(base,390);
  await phone.locator(title).tap();
  await phone.waitForSelector('[data-arrived=visual]');
  await phone.locator('.lantern').first().tap();
  await phone.waitForURL(base+'visual/sample/');
  await readable(phone);
  await shot(phone,'05-reading-phone');
  await phone.locator('.zoom').tap();
  await phone.waitForSelector('dialog[open]');
  await phone.locator('dialog[open] button').tap();
  await phone.locator('footer .home').tap();
  await phone.waitForSelector(title+':focus');
  await phone.close();

  const simple=await open(base,390,false);
  await simple.locator('[href="#chapter-visual"]').click();
  await simple.locator('#chapter-visual a').first().click();
  await simple.waitForURL(base+'visual/sample/');
  await readable(simple);
  assert.equal(await simple.locator('.zoom').count(),0);
  assert.equal(await simple.locator('footer .home').getAttribute('href'),'/observatory/#map-visual');
  await shot(simple,'05-reading-no-js');
  for(const width of [320,360,768,1440]){
    await simple.setViewportSize({width,height:800});
    await readable(simple);
  }
  await simple.goto(base+'visual/direct/');
  assert.match(await simple.locator('meta[name=robots]').getAttribute('content'),/noindex/);
  assert.equal(await simple.locator('h1').textContent(),'仅链接可见测试');
  await simple.close();
  console.log('PASS 公开、仅链接、私密、跨星座时间线、两灯、前后篇、键盘、触屏、无 JS 阅读');
}
async function checkPins(base){
  for(const width of [1440,390]){
    const p=await open(base,width);
    for(const id of ['make','research','sound','image','text','life','far']){
      const target=p.locator('[data-id='+id+']');
      if(width===390)await target.tap();else await target.click();
      await p.waitForSelector('[data-arrived='+id+']');
      const pins=p.locator('#pins a');
      assert.equal(await pins.count(),id==='image'?5:1);
      assert.equal(await p.locator('[data-empty]').count(),0);
      assert.equal(await pins.first().getAttribute('href'),'/observatory/'+id+'/pin/');
      const check=()=>pins.evaluateAll(links=>links.every(a=>{
        const r=a.getBoundingClientRect();
        return r.width>=44&&r.height>=44&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('a')===a;
      }));
      assert.ok(await check(),id+' '+width+' 星位无法命中');
      if(id==='image'){
        const cover=pins.first().locator('img');
        await cover.evaluate(im=>im.decode());
        const before=await cover.boundingBox();
        if(width===1440){
          await pins.first().hover();
          assert.ok((await cover.boundingBox()).width>before.width*1.35);
        }
        await p.locator('#next-stars').click();
        assert.equal(await pins.count(),1);
        assert.equal(await pins.first().getAttribute('href'),'/observatory/image/slot-5/');
        await p.locator('#prev-stars').click();
        assert.equal(await pins.count(),5);
      }
      if(width===390)await pins.first().tap();
      else{
        await p.locator('#back').focus();await press(p,'Tab');
        assert.equal(await p.locator('.pin:focus').count(),1);
        await press(p,'Enter');
      }
      await p.waitForURL(base+id+'/pin/');
      await p.locator('footer .home').click();
      await p.waitForSelector('[data-id='+id+']:focus');
    }
    await p.close();
  }
  console.log('PASS 七世界公开星位、封面放大、碰撞与翻页、触控和键盘进入阅读后归位');
}
try{
  await emptySite(await serve(resolve('dist')));
  const dist = process.env.FIXTURE_DIST || fixture().dist;
  const base=await serve(dist);
  for(const width of [1440,390])await town(base,width);
  await contentSite(base,dist);
  await checkPins(base);
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();
  for(const server of servers) server.close();
}
