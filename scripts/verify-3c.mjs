// 在独立的 Chrome 上下文中使用真实入口、浏览器下载与页面刷新。只固定日历日期，动画仍走原生时钟。
import { chromium } from 'playwright';
import { once } from 'node:events';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { patterns } from '../src/components/starmap/catalog.ts';
import { sides } from './3b-scenes.mjs';
import { preview } from './serve.mjs';

const out=process.env.COLLECTION_CAPTURE||'.cache/3c';
mkdirSync(out,{recursive:true});
const server=preview(0);
await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/observatory/';
const browser=await chromium.launch({channel:'chrome'});
const errors=[],reports=[];
const subjects=[
  ...patterns.map(({id,name})=>['world',id,name]),
  ...Object.entries(sides).map(([id,[name]])=>['card',id,name])
];

async function check(phone){
  const device=phone?'mobile':'desktop';
  const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},
    hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?2:1,timezoneId:'Asia/Shanghai'});
  const result={device,responses:0,downloads:[],checks:[]};
  reports.push(result);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('response',r=>{result.responses++;if(r.status()>=400)errors.push([r.status(),r.url()])});
  const hit=q=>phone?p.locator(q).tap():p.locator(q).click();
  const shot=name=>p.screenshot({path:join(out,device+'-'+name+'.png')});
  const value=q=>p.locator(q).textContent();
  const go=async path=>{
    await p.goto(url+path,{timeout:90000});
    await p.waitForFunction(()=>document.querySelector('#seed').hidden);
    assert.equal(await p.locator('#soundscape').getAttribute('aria-pressed'),'false');
    assert.equal(await value('#signature'),'pub.kk');
    assert.ok(await p.locator('#ignite').isHidden());
  };
  await p.clock.setFixedTime(new Date('2026-12-21T12:00:00+08:00'));
  await go('#stage');
  await hit('#atlas-button');
  assert.equal(await p.locator('#card-wall button').count(),9);
  assert.equal(await value('#collection-count'),'已阅 0 / 4');
  const cells=await p.locator('#card-wall button').evaluateAll(nodes=>nodes.map(el=>{
    const {x,y,width,height}=el.getBoundingClientRect();
    return {x,y,key:el.id||el.dataset.animal||el.dataset.group+'-group',hit:el.contains(document.elementFromPoint(x+width/2,y+height/2))};
  }).sort((a,b)=>a.y-b.y||a.x-b.x));
  assert.ok(cells.every(cell=>cell.hit));
  assert.deepEqual(cells.map(c=>c.key),['east','east-group','south','north-group','season-door','south-group','north','west-group','west']);
  for(const [id,[name,,stars]] of Object.entries(sides)){
    await hit('[data-group='+id+']');
    assert.deepEqual(await p.locator('#mansion-leaf b').allTextContents(),[...stars].map(s=>s+'宿'));
    assert.ok((await value('#related-animal')).endsWith(name));
    await hit('#wall-back');
  }
  await hit('#season-door');
  assert.ok(await p.locator('#collection').evaluate(el=>el.scrollWidth===el.clientWidth),'节气环横向溢出');
  assert.equal(await value('#day-name'),'今日无节气');
  assert.ok(await p.locator('#stamp-today').isDisabled());
  await hit('#wall-back');
  await hit('#view-book');
  assert.equal(await value('#world-count'),'0 / 8');
  assert.ok(await p.locator('#night-seal').isHidden());
  await hit('#collection-close');
  result.checks.push('九宫格与二十八宿','非节气不可盖印');
  await p.clock.setFixedTime(new Date('2026-12-22T12:00:00+08:00'));
  const lamp='一盏小灯，照见远山。';
  for(const [kind,id,name] of subjects){
    const query='?'+kind+'='+id;
    await go(query+'&extra=local');
    const isWorld=kind==='world';
    if(isWorld){
      await p.waitForSelector('[data-arrived='+id+']');
      await p.waitForFunction(name=>document.querySelector('#detail-name').textContent===name,name);
      if(id==='life'){
        await p.locator('#light-lamp').press('Enter');
        await p.locator('#wish-line').fill(lamp);
        await hit('#wish-send');
        await p.locator('#flight').waitFor({state:'hidden'});
      }
    }else{
      await p.waitForSelector('#bestiary[open][data-card='+id+']');
      assert.ok((await value('#beast-name')).endsWith(name));
      await p.locator('#beast-art img').evaluate(el=>el.decode());
    }
    await hit('#share-'+kind);
    await p.waitForSelector('#save-png[href]');
    assert.equal(await p.locator('#share-url').inputValue(),url+query);
    assert.equal(await p.locator('#postcard').getAttribute('aria-label'),name+' · 观星台分享卡');
    const pending=p.waitForEvent('download');
    await hit('#save-png');
    const file=await pending;
    assert.equal(file.suggestedFilename(),'观星台-'+name+'-pub.kk.png');
    const path=join(out,device+'-png-'+id+'.png');
    await file.saveAs(path);
    const {format,width,height}=await sharp(path).metadata();
    assert.deepEqual([format,width,height],['png',1080,1620]);
    assert.ok(readFileSync(path).length>100000);
    result.downloads.push({query,name,width,height,filename:file.suggestedFilename()});
    await hit('#share-close');
    await p.locator('#save-png[href]').waitFor({state:'detached'});
    if(isWorld){
      await hit('#back');
      await hit('#pass-skip');
    }else await hit('#beast-close');
    await p.waitForURL(url+'?extra=local');
    await p.waitForSelector('#stage:not([data-world])');
    if(id==='text'){
      await hit('#atlas-button');await hit('#view-book');
      assert.equal(await value('#world-count'),'7 / 8');
      assert.ok(await p.locator('#night-seal').isHidden());
      await hit('#collection-close');
    }
    console.log('PASS',device,query,name,file.suggestedFilename());
  }
  await hit('#atlas-button');
  await hit('[data-animal=east]');
  await hit('#beast-close');
  assert.equal(await value('#collection-count'),'已阅 4 / 4');
  await hit('#view-book');
  assert.equal(await value('#world-count'),'8 / 8');
  assert.equal(await value('#read-count'),'4 / 4');
  assert.equal(await value('#album-lamps p'),lamp);
  assert.ok(await p.locator('#night-seal').isVisible());
  await hit('#book-seasons');
  assert.equal(await value('#day-name'),'冬至');
  await hit('#stamp-today');
  assert.equal(await value('#stamp-today'),'今日已盖印');
  assert.ok(await p.locator('#stamp-today').isDisabled());
  assert.equal(await p.locator('.season-ring li.stamped').count(),1);
  await hit('#wall-back');
  assert.equal(await value('#stamp-dates li'),'冬至 · 2026-12-22');
  await hit('#collection-close');
  await p.emulateMedia({reducedMotion:'reduce'});
  await go('#stage');
  await hit('#atlas-button');await hit('#view-book');
  assert.equal(await value('#stamp-count'),'1 / 24');
  assert.equal(await value('#lamp-count'),'1');
  assert.equal(await p.locator('#night-seal').evaluate(el=>getComputedStyle(el).animationName),'none');
  await shot('album-static');
  await hit('#collection-close');
  result.checks.push('7 → 8 八境盖印','四图鉴','星灯重读','冬至单次打卡与刷新');
  const midway=()=>p.evaluate(async()=>{
    scrollTo(0,innerHeight/2);
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    return [document.querySelector('#cloud-crossing').hidden,...['#field','#town-scene'].map(q=>document.querySelector(q).style.transform!=='')];
  });
  assert.deepEqual(await midway(),[true,false,false]);
  await p.emulateMedia({reducedMotion:'no-preference'});
  // 浏览器异步派发媒体查询变更，穿云层在其后的动画帧才重绘。
  // 先等偏好生效和星图恢复变换，再独立核对云层、星图和小镇。
  await p.waitForFunction(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches&&
    document.querySelector('#field').style.transform!=='',null,{timeout:5000});
  assert.deepEqual(await midway(),[false,true,true]);
  await shot('descent');
  await p.evaluate(()=>scrollTo(0,0));
  await hit('#pause');
  assert.deepEqual(await midway(),[true,false,false]);
  await hit('.to-map');
  await p.waitForFunction(()=>scrollY===0);
  await hit('#pause');
  result.checks.push('减弱动态、暂停、恢复、穿云与返回');
  console.log('PASS',device,result.checks);
  await p.close();
}
try{
  await check(false);await check(true);
  assert.deepEqual(errors,[]);
  console.log('3C PASS');
}finally{
  writeFileSync(join(out,'results.json'),JSON.stringify({chrome:browser.version(),reports,errors},null,2));
  await browser.close();server.close();
}
