// 对静态构建做真实命中与布局回归，不改浏览器时钟，也不强制点击。
import {chromium} from 'playwright';
import {preview} from './serve.mjs';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdirSync,readdirSync,readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {patterns} from '../src/components/starmap/catalog.ts';

const server=preview(0);
await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/';
const out='.cache/v2-check';
mkdirSync(out,{recursive:true});
const issues=[];
const b=await chromium.launch({channel:'chrome'});
async function load(width,height,reducedMotion='no-preference'){
  const phone=width<600;
  const p=await b.newPage({viewport:{width,height},deviceScaleFactor:phone?2:1,reducedMotion,isMobile:phone,hasTouch:phone});
  p.on('pageerror',e=>issues.push(e.message));
  p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,500))});
  await p.goto(url,{timeout:90000});
  await p.waitForFunction(()=>document.getElementById('seed').hidden);
  if(reducedMotion!=='reduce')await p.locator('#skip').click();
  await p.waitForSelector('[data-mode=explore]');
  await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(x=>x.decode()))});
  return p;
}
async function layout(p){
  return p.evaluate(()=>{
    const box=q=>document.querySelector(q).getBoundingClientRect();
    const labels=[...document.querySelectorAll('.label')];
    const errors=[];
    for(const label of labels){
      const r=label.getBoundingClientRect();
      if(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')!==label)
        errors.push('covered: '+label.getAttribute('data-id'));
      if(r.width<43||r.height<43)errors.push('small: '+label.getAttribute('data-id'));
    }
    for(const [a,b] of [['#motto','#luna'],['header','#motto'],['.calendar','.tools'],['footer','.tools'],['#chop','#luna']]){
      const r=box(a),s=box(b);
      if(Math.min(r.right,s.right)>Math.max(r.left,s.left)&&Math.min(r.bottom,s.bottom)>Math.max(r.top,s.top))errors.push(a+' × '+b);
    }
    return errors;
  });
}
const target='[data-id=visual]';
async function state(p){
  return p.evaluate(()=>{
    const {x,y}=document.querySelector('[data-id=visual]').getBoundingClientRect();
    const {left,top}=document.querySelector('#ridge').getBoundingClientRect();
    return {x,y,left,top,ts:performance.now(),id:document.querySelector('.label.active')?.dataset.id};
  });
}
async function returned(p){
  await p.waitForSelector('[data-mode=explore]:not([data-world])');
  await p.waitForTimeout(160);
}
const snap=async(p,name)=>p.screenshot({path:out+'/'+name+'.png'});
async function checkValley(p,mode){
  const count=await p.evaluate(()=>JSON.parse(document.getElementById('catalog').textContent)[3].length);
  assert.equal(await p.locator('.lantern').count(),Math.min(3,count));
  if(!count){
    assert.equal(await p.locator('#verse').textContent(),'此星未亮');
    assert.equal(await p.locator('#mountains :is(a,button,.work-note)').count(),0);
    assert.equal(await p.locator('#entries li').count(),0);
  }
  console.log(mode,'valley',count);
}
const controls=p=>p.evaluate(()=>[...document.querySelectorAll('header,.calendar,footer,.tools,#luna figcaption')].map(e=>Number(getComputedStyle(e).opacity)));
try{
  for(const group of patterns)for(const point of group.points){
    const fraction=Math.hypot(...group.center.map((n,i)=>n+point[i]))/118;
    assert.ok(fraction>=.7&&fraction<=.9,group.name+' 星位超出球壳');
  }
  const bytes=readdirSync('dist/_astro').filter(n=>n.endsWith('.js')).reduce((s,n)=>s+gzipSync(readFileSync('dist/_astro/'+n)).length,0);
  console.log('JS gzip',bytes);
  assert.ok(bytes<350*1024);
  const p=await load(1440,900);
  assert.equal(await p.locator('main').getAttribute('data-renderer'),'webgl2');
  await p.mouse.move(1170,568);
  await p.waitForTimeout(700);
  assert.deepEqual(await layout(p),[]);
  await snap(p,'chart');
  const a=await state(p);
  await p.waitForTimeout(2100);
  const z=await state(p);
  const free=Math.hypot(a.x-z.x,a.y-z.y);
  console.log('orbit px',free);
  assert.ok(free>.12&&free<8);
  await p.waitForSelector('main[data-idle]',{timeout:2000});
  await p.waitForTimeout(520);
  assert.deepEqual(await controls(p),Array(5).fill(.3));
  // 由鼠标真实移动触发，不依赖自动化框架对运动目标的稳定性判定。
  await p.mouse.move(z.x+22,z.y+31);
  await p.waitForSelector(target+'.active');
  const h=await state(p);
  await p.waitForTimeout(2050);
  const j=await state(p);
  console.log('hover drift px',Math.hypot(h.x-j.x,h.y-j.y),'time',j.ts-h.ts,'id',j.id);
  assert.equal(j.id,'visual');

  assert.equal(h.x,j.x);assert.equal(h.y,j.y);
  assert.deepEqual(await controls(p),Array(5).fill(1));
  await snap(p,'hover');
  await p.mouse.click(h.x+22,h.y+31);
  await p.waitForSelector('[data-world=visual]');
  await p.waitForFunction(()=>document.querySelector('main').dataset.arrived==='visual');
  await p.waitForTimeout(480);
  assert.equal(await p.locator('.range').count(),5);
  const range=p.locator('.range').nth(2);
  const beforeRange=await range.boundingBox();
  await p.mouse.move(1120,635);await p.waitForTimeout(800);
  const after=await range.boundingBox();
  assert.ok(Math.abs(after.x-beforeRange.x)>2);
  await snap(p,'ranges');
  await checkValley(p,'mouse');
  await p.locator('#back').click();
  await returned(p);
  assert.equal(await p.locator('#back').isVisible(),false);
  await p.mouse.move(210,320);
  await p.waitForTimeout(650);
  const far=await state(p);
  assert.ok(Math.abs(far.left-j.left)>8);
  console.log('parallax change px',Math.abs(far.left-j.left));
  for(const pattern of patterns){
    const sel='[data-id='+pattern.id+']';
    const l=p.locator(sel);
    const rect=await l.boundingBox();
    await p.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.5);
    await p.waitForSelector(sel+'.active',{timeout:3000});
    const first=await l.boundingBox();
    await p.waitForTimeout(200);
    assert.deepEqual(await l.boundingBox(),first);
    assert.equal(await p.locator('#detail-name').textContent(),pattern.name);
  }
  console.log('8/8 labels hold');
  await p.mouse.move(97,333);
  await p.mouse.down();
  // 以横向旋转为主，避免视觉星座越过投影的最高点又落回起点。
  await p.mouse.move(280,278,{steps:9});
  await p.mouse.up();
  // 等浏览器完成拖动后的投影，仍以实际标签位移超过 20px 为准。
  await p.waitForFunction(({x,y})=>{
    const box=document.querySelector('[data-id=visual]').getBoundingClientRect();
    return Math.hypot(box.x-x,box.y-y)>20;
  },far,{timeout:3000});
  const before=await state(p);
  assert.ok(Math.hypot(before.x-far.x,before.y-far.y)>20);
  const rect=await p.locator(target).boundingBox();
  await p.mouse.move(rect.x+22,rect.y+31);
  await p.waitForSelector(target+'.active',{timeout:3200});
  const stop=await state(p);
  await p.waitForTimeout(570);
  assert.equal((await state(p)).x,stop.x);
  await p.locator('#home').click();
  await p.locator('#pause').click();
  await p.waitForTimeout(150); const hold=await state(p);
  await p.waitForTimeout(270);
  assert.equal((await state(p)).x,hold.x);
  await p.locator('#pause').click();
  await p.close();
  const mobile=await load(390,844);
  for(const [width,height] of [[390,844],[360,800],[320,568],[414,896],[375,667],[430,932],[768,1024],[1024,768]]){
    await mobile.setViewportSize({width,height});
    await mobile.waitForTimeout(240);
    const overlaps=await layout(mobile);
    console.log(width,height,overlaps);
    if(overlaps.length)issues.push({width,height,overlaps});
    if(width===390||width===320)await snap(mobile,'mobile-'+width);
  }
  await mobile.setViewportSize({width:390,height:844});
  await mobile.waitForTimeout(360);
  await mobile.waitForSelector('main[data-idle]',{timeout:4500});
  await mobile.waitForTimeout(520);
  assert.deepEqual(await controls(mobile),Array(5).fill(.3));
  const visual=await mobile.locator(target).boundingBox();
  await mobile.touchscreen.tap(visual.x+22,visual.y+24);
  await mobile.waitForSelector('[data-world=visual]');
  await mobile.waitForFunction(()=>document.querySelector('main').dataset.arrived==='visual');
  await snap(mobile,'mobile-ranges');
  assert.equal(await mobile.locator('main[data-idle]').count(),0);
  await checkValley(mobile,'touch');
  await mobile.locator('#back').tap();
  await returned(mobile);
  await mobile.close();
  // 索引直达生活世界。折返后仍能重播和跳过开场。
  const basic=await load(1280,800);
  await basic.locator('#index').click();
  await basic.locator('[data-target=life]').click();
  await basic.waitForSelector('[data-arrived=life]');
  await basic.keyboard.press('Escape');
  await basic.waitForSelector('main:not([data-world])');
  await basic.locator('#replay').click();
  await basic.waitForSelector('[data-mode=opening]');
  await basic.keyboard.press('Escape');
  await basic.waitForSelector('[data-mode=explore]');
  await basic.close();
  const reduced=await load(1366,768,'reduce');
  assert.equal(await reduced.locator('#skip').isVisible(),false);
  for(let i=0;i<4;i++)await reduced.keyboard.press('ArrowRight');
  assert.equal(await reduced.evaluate(()=>document.activeElement?.dataset.id),'visual');
  await reduced.keyboard.press('Enter');
  await reduced.waitForSelector('[data-world=visual]');
  await reduced.waitForFunction(()=>document.querySelector('main').dataset.arrived==='visual');
  await checkValley(reduced,'keyboard');
  await reduced.keyboard.press('Escape');await returned(reduced);
  assert.equal(await reduced.evaluate(()=>document.activeElement?.dataset.id),'visual');
  await reduced.close();
  const weak=await b.newPage({viewport:{width:1024,height:720},reducedMotion:'reduce'});
  weak.on('pageerror',e=>issues.push(e.message));
  await weak.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(id,...args){return id==='webgl2'?null:original.call(this,id,...args)};
  });
  await weak.goto(url);
  await weak.waitForSelector('[data-renderer=canvas][data-mode=explore]');
  await weak.locator(target).click();
  await weak.waitForSelector('[data-arrived=visual]');
  await weak.locator('#back').click();
  await returned(weak);
  for(const id of ['make','research','image','sound','text','life','far']){
    await weak.locator('[data-id='+id+']').click();
    await weak.waitForSelector('[data-arrived='+id+']');
    assert.ok(await weak.locator('#artwork canvas').last().evaluate(layer=>!!layer.getContext('2d')));
    await weak.locator('#back').click();
    await returned(weak);
  }
  await weak.close();
  assert.deepEqual(issues,[]);
  console.log('PASS');
}finally{
  await b.close();
  server.close();
}
