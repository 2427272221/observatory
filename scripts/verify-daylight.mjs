// 验收只改民用日期。保留浏览器原生渲染、命中、媒体查询与声音开关。
import {chromium} from 'playwright';
import {preview} from './serve.mjs';
import {calendar} from './local-calendar.mjs';
import {once} from 'node:events';
import {mkdirSync,writeFileSync} from 'node:fs';
import {patterns} from '../src/components/starmap/catalog.ts';
import assert from 'node:assert/strict';
import sharp from 'sharp';
const out=process.env.DAYLIGHT_CAPTURE||'artifacts/daylight',issues=[],results=[];
const mode=process.argv[2]??'--all';
assert.ok(['--all','--direct','--stills'].includes(mode));
const stills=mode==='--stills';
mkdirSync(out+'/acceptance',{recursive:true});
const server=preview(0);await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/observatory/#stage';
const browser=await chromium.launch({channel:'chrome'});
const save=()=>writeFileSync(out+'/acceptance/'+(stills?'stills':'daylight')+'.json',JSON.stringify({results,issues},null,2));
// 观察载入星首次隐藏的同一轮 DOM 更新，避免轮询掩盖标题晚一帧或永不更新。
async function directLinks(){
 const firstFrames=[];
 for(const phone of [false,true]){
  const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},
    isMobile:phone,hasTouch:phone,deviceScaleFactor:phone?2:1,timezoneId:'Asia/Shanghai'});
  p.on('pageerror',e=>issues.push(e.message));
  await p.addInitScript(()=>{
   const observer=new MutationObserver(()=>{
    if(!document.getElementById('seed')?.hidden)return;
    observer.disconnect();
    const element=id=>document.getElementById(id);
    window.firstArrival={
     world:element('stage').dataset.arrived,title:element('detail-name').textContent,
     detail:!element('detail').hidden,motto:element('motto').hidden,
     sound:element('soundscape').getAttribute('aria-pressed'),signature:element('signature').textContent
    };
   });
   observer.observe(document,{subtree:true,attributes:true,attributeFilter:['hidden']});
  });
  for(const {id,name} of patterns){
   const reducedMotion=phone?'reduce':'no-preference';
   await p.emulateMedia({reducedMotion});
   await p.goto(url.split('#')[0]+'?world='+id+'&extra=local',{timeout:90000});
   await p.waitForFunction(()=>window.firstArrival);
   const frame=await p.evaluate(()=>window.firstArrival);
   firstFrames.push({phone,reducedMotion,...frame});
   writeFileSync(out+'/acceptance/direct.json',JSON.stringify({firstFrames,issues},null,2));
   assert.deepEqual(frame,{world:id,title:name,detail:true,motto:true,sound:'false',signature:'pub.kk'});
   console.log('PASS 首帧',phone?'mobile':'desktop',reducedMotion,id,name);
  }
  await p.close();
 }
}
async function run(phone,weak=false){
 const device=phone?'mobile':'desktop',prefix=device+(weak?'-canvas':'');
 const timezoneId=phone?'America/New_York':'Asia/Shanghai';
 const viewport=phone?{width:390,height:844}:{width:1440,height:900};
 const dir=out+'/'+prefix;mkdirSync(dir,{recursive:true});
 const p=await browser.newPage({viewport,isMobile:phone,hasTouch:phone,deviceScaleFactor:phone?2:1,reducedMotion:'reduce',timezoneId});
 const record={prefix,timezoneId,states:[],layouts:[],worlds:[],season:[],images:[],layers:[]};
 results.push(record);
 p.setDefaultTimeout(24000);
 p.on('pageerror',e=>issues.push(e.message));
 p.on('console',m=>{if(m.type()==='error')issues.push(m.text())});
 p.on('response',r=>{if(r.status()>=400)issues.push([r.status(),r.url()])});
 p.on('requestfailed',r=>issues.push([r.failure().errorText,r.url()]));
 if(weak)await p.addInitScript(()=>{
   const get=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:get.call(this,type,...args)};
 });
 const set=await calendar(p,'2026-07-07T03:59:00Z');
 const at=async(month,hour)=>set('2026-'+month+'-07T'+hour+':00'+(phone?(month==='01'||month==='12'?'-05:00':'-04:00'):'+08:00'));
 const hit=q=>phone?p.locator(q).tap():p.locator(q).click();
 const attr=(q,k)=>p.locator(q).getAttribute(k);
 const shot=async name=>{
   await p.waitForTimeout(160);
   const file=dir+'/'+name+'.png';
   const bytes=await p.screenshot({path:file});
   const raw=await sharp(bytes).resize(100,100,{fit:'fill'}).removeAlpha().raw().toBuffer();
   const rgb=[];
   for(const [x,y] of [[.4,.19],[.19,.54],[.5,.84],[.62,.42]]){
    const offset=3*(Math.round(y*100)*100+Math.round(x*100));
    rgb.push(raw.subarray(offset,offset+3).toString('hex'));
   }
   record.images.push({name,rgb});
   return bytes;
 };
 // 同一静帧逐层开关，只在测试文档中比较像素，避免「DOM 存在但被上层盖住」。
 async function contribution(q){
   const layer=p.locator(q);
   const bitmap=async()=>sharp(await p.screenshot({scale:'css'})).removeAlpha().raw().toBuffer();
   const visible=await bitmap();
   const style=await p.addStyleTag({content:q+'{visibility:hidden!important}'});
   const hidden=await bitmap();await style.evaluate(el=>el.remove());
   let pixels=0;
   for(let i=0;i<visible.length;i+=3){
     if(Math.max(...[0,1,2].map(j=>Math.abs(visible[i+j]-hidden[i+j])))>12)pixels++;
   }
   const result={layer:q,pixels,instances:await layer.count()};
   record.layers.push(result);if(pixels<32)issues.push(result);
 }
 const state=async(period,shift,auto=true)=>{
   await p.waitForSelector('#stage[data-period='+period+']:not([data-fading])');
   assert.equal(await attr('#keeper','data-shift'),shift);
   assert.equal(await attr('#stage','data-clock'),auto?'auto':'manual');
   assert.equal(await attr('#soundscape','aria-pressed'),'false');
   const weights=await p.evaluate(()=>['dawn','day','dusk','night'].map(k=>+document.body.style.getPropertyValue('--'+k)));
   assert.equal(weights.reduce((a,b)=>a+b),1);assert.equal(weights[['dawn','day','dusk','night'].indexOf(period)],1);
   record.states.push([period,shift,auto]);
 };
 const menu=async choice=>{await hit('#day-toggle');await hit('#day-options [data-period='+choice+']')};
 async function layout(){
   await p.waitForTimeout(210);
   const v=await p.evaluate(()=>{
     const rect=e=>[e.x,e.y,e.width,e.height].map(Math.round);
     const bad=[],boxes={};
     const list=[...document.querySelectorAll('header button:not(#day-options button), header h1')];
     let last=0;
     for(const el of list.sort((a,b)=>a.getBoundingClientRect().x-b.getBoundingClientRect().x)){
       const b=el.getBoundingClientRect();if(!b.width)continue;
       boxes[el.id||'title']=rect(b);
       if(b.left<-.5||b.right>innerWidth+.5||b.left<last-.5)bad.push(el.id||'title');
       if(el.tagName==='BUTTON'&&!el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))bad.push(el.id+' occluded');
       last=b.right;
     }
     const menu=document.getElementById('day-options');
     if(!menu.hidden){
       const b=menu.getBoundingClientRect();boxes.menu=rect(b);
       if(b.left<0||b.right>innerWidth||b.bottom>innerHeight)bad.push('menu');
     }
     return {width:innerWidth,height:innerHeight,period:document.querySelector('main').dataset.period,world:document.querySelector('main').dataset.world,boxes,bad};
   });
   record.layouts.push(v);if(v.bad.length)issues.push(v);
 }
 await p.goto(url,{timeout:90000});await p.waitForFunction(()=>document.getElementById('seed').hidden,null,{timeout:90000});
 await p.evaluate(()=>document.fonts.ready);
 assert.equal(await attr('#stage','data-renderer'),weak?'canvas':'webgl2');
 assert.equal(await attr('#stage','data-period'),phone?'night':'day');
 assert.equal(await p.locator('.town-fire .notice').count(),24);
 assert.equal(await p.locator('.postscripts .notice').count(),2);
 assert.equal(await p.locator('.timeline .notice').count(),24);
 await hit('#weather');
 for(const [t,phase,shift] of [['04:59','night','sleep'],['05:00','dawn','sweep'],['07:59','dawn','sweep'],['08:00','day','read'],['16:59','day','read'],['17:00','dusk','tea'],['18:59','dusk','tea'],['19:00','night','lantern'],['22:59','night','lantern'],['23:00','night','sleep']]){
   await at('07',t);await state(phase,shift);
   if(t.endsWith(':00'))await shot(shift==='sleep'?'sleep':phase);
 }
 for(const [m,season,label] of [['03','春','spring'],['07','夏','summer'],['10','秋','autumn'],['01','冬','winter']]){
   await at(m,'12:00');assert.equal(await attr('#stage','data-season'),season);
   await shot(label);record.season.push(season);
 }
 if(!stills){
   await at('07','12:00');
   for(const q of ['#shore .reflection','#shore .cascade','#shore .old-pine','#shore .thicket','#shore .garden-light','#shore .wind-chime','#flock','#shore .glints'])await contribution(q);
 }
 assert.equal(new Set(record.images.slice(0,4).map(x=>x.rgb.join(''))).size,4);
 assert.equal(new Set(record.images.slice(5,9).map(x=>x.rgb.join(''))).size,4);
 await at('07','23:15');
 await hit('#day-toggle');await p.keyboard.press('ArrowDown');assert.equal(await attr(':focus','data-period'),'dawn');
 await p.keyboard.press('Escape');assert.equal(await attr('#day-toggle','aria-expanded'),'false');
 for(const [period,shift] of [['dawn','sweep'],['day','read'],['dusk','tea'],['night','lantern']]){
   await menu(period);await state(period,shift,false);
 }
 await menu('auto');await state('night','sleep');save();
 for(const {id} of patterns){
   await hit('#index');await hit('[data-target='+id+']');await p.waitForSelector('[data-arrived='+id+']');
   await menu('dusk');await layout();
   const result=await p.evaluate(id=>{
     const layers=[...document.querySelectorAll(id==='visual'?'.moon-bridge':'.still-life>g')].filter(el=>!!el.getBoundingClientRect().width);
     const links=[...document.querySelectorAll(id==='visual'?'.lantern':'.pin')];
     const hidden=links.filter(a=>{const r=a.getBoundingClientRect();return !a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))});
     const scene=layers[0]?.getBoundingClientRect();
     const collisions=links.filter(a=>{const r=a.getBoundingClientRect();return scene&&Math.min(r.right,scene.right)>Math.max(r.left,scene.left)&&Math.min(r.bottom,scene.bottom)>Math.max(r.top,scene.top)});
     return {id,layer:layers.map(el=>el.getAttribute('class')),count:links.length,covered:hidden.length,overlap:collisions.length};
   },id);
   record.worlds.push(result);
   if(result.count!==3||result.covered||result.layer.length!==1||result.overlap)issues.push(result);
   await shot(id);
   if(!stills){
     await contribution(id==='visual'?'.moon-bridge':'.still-life');
     if(id==='visual')await contribution('#gorge .cascade');
   }
   await hit('#back');await p.waitForSelector('#stage:not([data-world])');
   save();
 }
 if(stills){
   assert.equal(record.images.length,17);
   await p.close();console.log(prefix,record.images.length,'张定稿截图',issues.length,'项异常');
   return;
 }
 await menu('auto');
 const sizes=phone?[[320,568],[360,800],[375,667],[390,844],[430,932],[844,390]]:[[768,1024],[1024,768],[1280,720],[1440,900],[1920,1080]];
 for(const [width,height] of sizes){
   await p.setViewportSize({width,height});await hit('#day-toggle');await layout();await p.keyboard.press('Escape');
   await hit('#index');await hit('[data-target=visual]');await p.waitForSelector('[data-arrived=visual]');await layout();await hit('#back');
 }
 await p.setViewportSize(viewport);
 await menu('day');
 const animations=await p.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.target?.closest('.vista,.still-life')).length);
 assert.equal(animations,0);
 await p.emulateMedia({reducedMotion:'no-preference'});
 await menu('dawn');await p.waitForTimeout(350);await menu('dusk');await p.waitForSelector('#stage[data-fading]');
 await p.waitForTimeout(290);await menu('night');await state('night','lantern',false);
 await hit('#pause');await menu('dawn');await state('dawn','sweep',false);
 const animate=await p.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.target?.closest('.vista,.still-life')).length);
 assert.equal(animate,0);await hit('#pause');
 await p.close();save();console.log(prefix,record.states.length,record.worlds.length,record.layouts.length,issues.length);
}
try{
 if(!stills)await directLinks();
 if(mode!=='--direct'){
  for(const phone of [false,true])await run(phone);
  if(!stills)await run(true,true);
 }
}finally{if(results.length)save();await browser.close();server.close()}
assert.deepEqual(issues,[]);
