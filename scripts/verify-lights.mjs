// 不改动画时钟。用真实点击、触摸和键盘验证首帧闸门、转场及本地星灯。
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {patterns} from '../src/components/starmap/catalog.ts';
import {preview} from './serve.mjs';

const server=preview(0,process.argv[2]);
await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/observatory/';
const browser=await chromium.launch({channel:'chrome'});
const errors=[];
const ready=p=>p.waitForFunction(()=>document.getElementById('seed').hidden,null,{timeout:90000});
const key='observatory:lamps:v1:research';
async function open(phone){
  const p=await browser.newPage({
    viewport:phone?{width:390,height:844}:{width:1440,height:900},
    isMobile:phone,hasTouch:phone,deviceScaleFactor:phone?2:1,reducedMotion:'no-preference'
  });
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  return p;
}
async function opening(){
  const p=await open(false);
  // 卡住字体，保证这一步发生在脚本已接线、首帧尚未就绪期间。
  let release;
  const gate=new Promise(resolve=>{release=resolve});
  await p.route('**/Atlas.woff2',async route=>{await gate;await route.continue()},{times:1});
  try{
    await p.goto(url,{waitUntil:'domcontentloaded'});
    await p.locator('#skip').click();
    assert.equal(await p.locator('#ignite').isHidden(),true);
  }finally{release()}
  await ready(p);
  assert.equal(await p.locator('main').getAttribute('data-mode'),'explore');
  await p.locator('#replay').click();
  await p.waitForSelector('#ignite:focus');
  await p.keyboard.press('Enter');
  await p.waitForSelector('#ignite.kindled');
  await p.keyboard.press('Escape');
  await p.waitForSelector('[data-mode=explore]');
  await p.close();
  console.log('PASS 预热期间跳过、键盘重播与点亮');
}
async function run(phone){
  const p=await open(phone);
  const mode=phone?'触屏':'桌面';
  const click=q=>phone?p.locator(q).tap():p.locator(q).click();
  const cd=phone?await p.context().newCDPSession(p):undefined;
  const touch=(type,x,y)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]});
  async function hold(q,move=false){
    // 研究境的内容星位随点云移动，长按要落在背景或点灯按钮本身。
    const point=await p.locator(q).evaluate(el=>{
      const r=el.getBoundingClientRect();
      for(const u of [.5,.3,.7,.15,.85]){
        const x=r.x+r.width*u,y=r.y+r.height/2;
        if(el.contains(document.elementFromPoint(x,y)))return {x,y};
      }
    });
    assert.ok(point,q+' 没有可长按的位置');
    const {x,y}=point;
    if(phone)await touch('touchStart',x,y);
    else{await p.mouse.move(x,y);await p.mouse.down()}
    try{
      if(move){
        if(phone)await touch('touchMove',x+30,y);else await p.mouse.move(x+30,y);
        await p.waitForTimeout(750);
        assert.equal(await p.locator('#wish').isVisible(),false);
      }else await p.waitForSelector('#wish[open]',{timeout:3000});
    }finally{if(phone)await touch('touchEnd');else await p.mouse.up()}
    if(!move){
      assert.ok(await dialog.isVisible(),'长按松手后星灯窗被误关');
      assert.equal(await p.evaluate(()=>document.activeElement.id),'wish-line');
    }
  }
  const dialog=p.locator('#wish'),input=p.locator('#wish-line');
  const storage=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  const stars=p.locator('.wish-star');
  const arrived=id=>p.waitForSelector('[data-arrived='+id+']');
  const home=()=>p.waitForSelector('#stage:not([data-world])');
  async function skip(id){
    await p.waitForSelector('#passage[data-scene='+id+']',{timeout:4000});
    assert.ok(await p.locator('#light-lamp').isHidden());
    assert.ok(await p.locator('#folio').isHidden(),mode+' '+id+' 转场时星表与跳过键共用了右下角');
    assert.equal(await p.evaluate(()=>document.elementFromPoint(innerWidth/2,innerHeight/2)?.id),'passage');
    await click('#pass-skip');
    await p.waitForSelector('#passage',{state:'hidden',timeout:1000});
    assert.ok(await p.locator('#pass-skip').isHidden());
  }
  await p.goto(url+'#map-visual');
  await ready(p);
  assert.ok(await p.locator('#ignite').isHidden());
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.id),'visual');
  await click('#replay');
  const x=phone?110:425,y=phone?356:320;
  if(phone)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
  await p.waitForSelector('#ignite.kindled');
  const star=await p.locator('.aureole').boundingBox();
  assert.ok(Math.hypot(star.x+star.width/2-x,star.y+star.height/2-y)<2);
  await click('#skip');
  await p.waitForSelector('[data-mode=explore]');
  assert.ok(await p.locator('#light-lamp').isHidden());
  for(const {id} of patterns){
    await click('#index');await click('[data-target='+id+']');
    await skip(id);await arrived(id);
    if(id!=='visual')assert.ok(await p.locator('#folio').isVisible(),mode+' '+id+' 抵达后星表应恢复');
    assert.ok(await p.locator('#light-lamp').isVisible());
    assert.ok(await p.locator('#inspect-sky').isHidden());
    await click('#back');await skip(id);await home();
    assert.ok(await p.locator('#light-lamp').isHidden());
    assert.ok(await p.locator('#inspect-sky').isVisible());
  }
  console.log('PASS',mode,'锚点直达、触点、八世界往返跳过与覆盖层收起');
  await click('#index');await click('[data-target=life]');
  await p.waitForSelector('#passage[data-scene=life]');
  await p.waitForTimeout(620);await p.keyboard.press('Escape');await home();
  assert.ok(await p.locator('#passage').isHidden());
  assert.ok(await p.locator('#pass-skip').isHidden());
  await click('#index');await click('[data-target=research]');await arrived('research');
  await click('#light-lamp');
  await p.waitForSelector('#lamp-hint');
  assert.ok(await dialog.isHidden());
  await hold('#light-lamp',true);
  await hold('#light-lamp');
  await input.fill('abcd');
  await p.keyboard.press('ArrowLeft');assert.equal(await input.evaluate(e=>e.selectionStart),3);
  await p.keyboard.press('Home');assert.equal(await input.evaluate(e=>e.selectionStart),0);
  await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
  assert.equal(await p.locator('main').getAttribute('data-arrived'),'research');
  await hold('#artwork');
  await input.fill('   ');await click('#wish-send');
  assert.ok(await p.locator('#wish-error').textContent());
  const line='愿每一盏灯都能照亮归途 <b>星光</b>';
  await input.fill('  '+line+'  ');await click('#wish-send');
  await p.waitForSelector('#flight');
  await p.waitForSelector('#flight',{state:'hidden'});
  assert.equal((await storage())[0].line,line);
  await click('.wish-star');
  assert.equal(await p.locator('#wish-list .chosen p').textContent(),line);
  assert.equal(await p.locator('#wish-list b').count(),0);
  await click('#wish-close');
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.reload();await ready(p);
  await click('[data-id=life]');await arrived('life');
  assert.equal(await stars.count(),0);
  await click('#back');await home();
  await click('[data-id=research]');await arrived('research');
  assert.equal(await stars.count(),1);
  for(let i=1;i<=5;i++){
    await p.locator('#light-lamp').press('Enter');
    await input.fill('第'+(i+1)+'盏');await input.press('Enter');
    await dialog.waitFor({state:'hidden'});
    assert.ok(await p.locator('#flight').isHidden());
  }
  assert.equal(await stars.count(),5);
  if(phone){
    const viewport=p.viewportSize();
    await p.setViewportSize({width:320,height:568});
    const separate=await stars.evaluateAll(nodes=>{
      const boxes=nodes.map(node=>node.getBoundingClientRect());
      return boxes.every((a,i)=>boxes.slice(i+1).every(b=>
        a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top));
    });
    assert.ok(separate,'320px 窄屏的五盏灯应各有独立点击区');
    await p.setViewportSize(viewport);
  }
  await click('.wish-star:first-child');
  assert.equal(await p.locator('#wish-list li').count(),6);
  assert.equal(await p.locator('#wish-list li:last-child p').textContent(),line);
  const remove='#wish-list li:first-child button';
  await click(remove);
  assert.equal((await storage()).length,6);
  await click(remove);
  assert.equal((await storage()).length,5);
  assert.equal((await storage())[0].line,'第5盏');
  await click('#back');await home();
  assert.equal(await stars.count(),0);
  assert.equal(await p.locator('#soundscape').getAttribute('aria-pressed'),'false');
  // 本地写入失败时留住草稿，避免让用户以为星灯已保存。
  await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError')}});
  await click('[data-id=life]');await arrived('life');
  await p.locator('#light-lamp').press('Enter');
  await input.fill('待重试');await click('#wish-send');
  assert.ok(await dialog.isVisible());
  assert.match(await p.locator('#wish-error').textContent(),/未能保存/);
  assert.equal(await input.inputValue(),'待重试');
  assert.equal(await stars.count(),0);
  await p.close();
  console.log('PASS',mode,'短按提示、拖动取消、双入口长按、键盘编辑、升星重读、刷新与世界隔离、五灯与二次熄灭');
}
try{
  await opening();await run(false);await run(true);
  assert.deepEqual(errors,[]);
  console.log('PASS 星灯与转场');
}finally{await browser.close();server.close()}
