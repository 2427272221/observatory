// 对同一份 dist 做触控、原生帧率和空世界验收。录屏由 record.mjs 单独执行。
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { preview } from './serve.mjs';
import {verseAt} from '../src/components/starmap/verses.ts';
import { patterns,terms } from '../src/components/starmap/catalog.ts';

const ids=['make','research','image','sound','text','life','far'];
const server=preview(0);
await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/#stage';
const b=await chromium.launch({channel:'chrome'});
const dir=process.env.WORLD_CAPTURE||'.cache/worlds';
mkdirSync(dir,{recursive:true});
const errors=[],runs=[];
async function open(phone,reduce=false){
  const viewport=phone?{width:390,height:844}:{width:1440,height:900};
  const p=await b.newPage({viewport,hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?2:1,
    reducedMotion:reduce?'reduce':'no-preference'});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  if(reduce)await p.addInitScript(()=>{
    window.sceneDraws=0;
    const draw=WebGL2RenderingContext.prototype.drawArraysInstanced;
    WebGL2RenderingContext.prototype.drawArraysInstanced=function(...args){
      if(this.canvas.parentElement?.id==='artwork')window.sceneDraws++;
      return draw.apply(this,args);
    };
  });
  await p.goto(url,{timeout:90000});
  await p.waitForSelector('[data-renderer=webgl2][data-mode=explore]');
  await p.evaluate(()=>document.fonts.ready);
  return p;
}
const arrived=(p,id)=>p.waitForSelector('main[data-arrived='+id+']');
const home=p=>p.waitForSelector('main:not([data-world],[data-empty])');
async function center(p,q){
  const r=await p.locator(q).boundingBox();
  assert.ok(r,q);
  return [r.x+r.width/2,r.y+r.height/2];
}
async function frame(p){
  // 水巷会漂移，固定取它的可视窗口，避免等待运动中的底图停止位移。
  const image=await p.locator('#micro').screenshot();
  return sharp(image).removeAlpha().raw().toBuffer();
}
function same(a,b,limitPercent=1,label){
  // 顶边遮罩在静帧中有 1–2 级舍入差。按 RGB 像素去重，不裁边，绘制次数另验。
  if(!a.length||a.length!==b.length||a.length%3!==0)return false;
  const pixels=a.length/3;
  let changed=0,peak=0;
  for(let i=0;i<a.length;i+=3){
    const delta=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
    if(delta)changed++;
    peak=Math.max(peak,delta);
  }
  if(label)console.log('静帧',label,'最大色差',peak,'变化像素',changed+'/'+pixels,(100*changed/pixels).toFixed(4)+'%');
  return peak<=3&&changed*100<pixels*limitPercent;
}
async function stillFrame(p,before,draws,label){
  await p.waitForTimeout(240);
  const after=await frame(p);
  assert.equal(await p.evaluate(()=>window.sceneDraws),draws,label+' 静态期间发生额外绘制');
  // 影像实测 16.77% 像素相差至多 2 级。仅在绘制数不变时允许小于 20%。
  assert.ok(same(before,after,20,label+' 绘制 '+draws),label+' 应保持静止');
}
async function inspect(p,id){
  const m=await p.evaluate(()=>{
    const get=s=>document.querySelector(s);
    const box=s=>get(s).getBoundingClientRect();
    const overlap=(a,b)=>{
      const r=box(a),s=box(b);
      return r.right>s.left&&r.left<s.right&&r.bottom>s.top&&r.top<s.bottom;
    };
    const r=box('#back'),detail=box('#detail');
    const live=get('#artwork canvas:last-child');
    return {
      vertical:getComputedStyle(get('#detail .inscription')).writingMode,
      title:get('#detail-name').textContent,verse:get('#verse').textContent,
      chart:get('#folio [data-chart]:not([hidden])').dataset.chart,
      links:document.querySelectorAll('#pins a').length,
      back:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')?.id,
      collision:overlap('#back','#folio')||overlap('#detail','header')||overlap('#back','#turn'),
      inside:detail.x>=0&&detail.y>=0&&detail.bottom<=innerHeight,
      silent:!document.querySelector('audio,video'),active:get('#micro').inert===false,
      buffer:[live.width,live.height],gpu:!!live.getContext('webgl2'),overflow:document.documentElement.scrollWidth-innerWidth
    };
  });
  assert.equal(m.vertical,'vertical-rl');
  assert.ok(m.gpu,'微型世界未使用 WebGL2');
  assert.equal(m.chart,id);
  assert.equal(m.title,patterns.find(v=>v.id===id).name);
  assert.equal(m.back,'back');
  assert.ok(m.active&&m.silent&&m.inside&&!m.collision,JSON.stringify(m));
  assert.equal(m.overflow,0);
  if(!m.links)assert.equal(m.verse,'此星未亮');
  return m;
}

async function motion(phone){
  const p=await open(phone);
  const form=phone?'phone':'desktop';
  const visit=await p.evaluate(()=>{
    const gl=document.querySelector('#sky').getContext('webgl2');
    const info=gl.getExtension('WEBGL_debug_renderer_info');
    return {gpu:info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL),dpr:devicePixelRatio,
      empty:JSON.parse(document.querySelector('#catalog').textContent).every(g=>!g.length)};
  });
  const {width,height}=p.viewportSize();
  for(const [i,id] of ids.entries()){
    const q='[data-id='+id+']';
    const [x,y]=await center(p,q);
    if(!phone){
      await p.mouse.move(x,y);await p.waitForSelector(q+'.active');
      await p.waitForTimeout(370);
    }
    const origin=await center(p,q);
    await p.evaluate(()=>{
      // 只读观测浏览器原生时间戳，不接管动画时钟。
      const data=window.sample={frames:[],running:true};
      function tick(t){
        if(!data.running)return;
        data.frames.push(t);
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
    if(phone)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
    await arrived(p,id);
    await p.waitForTimeout(260);
    const times=await p.evaluate(()=>new Promise(resolve=>{
      const data=window.sample;
      const start=data.frames.length;
      function end(t){
        if(t-data.frames[start]>=4000){
          data.running=false;
          resolve({all:data.frames,first:start});
        }else requestAnimationFrame(end);
      }
      requestAnimationFrame(end);
    }));
    const metrics=await inspect(p,id);
    if(visit.empty){
      assert.equal(metrics.links,0);
      await p.screenshot({path:dir+'/0'+(i+1)+'-'+id+'-'+form+'.png'});
    }
    const deltas=times.all.slice(times.first+1).map((t,i)=>t-times.all[i+times.first]);
    const fps=+(deltas.length*1000/(times.all.at(-1)-times.all[times.first])).toFixed(2);
    const entrance=times.all.slice(1,times.first+1).map((t,j)=>t-times.all[j]);
    const report={form,id,width,height,...visit,buffer:metrics.buffer,fps,entryGap:+Math.max(...entrance).toFixed(2),
      maxGap:+Math.max(...deltas).toFixed(2),over25:deltas.filter(n=>n>25).length,
      first:times.first,frames:times.all.map(t=>+(t-times.all[0]).toFixed(2))};
    runs.push(report);
    console.log(form,id,fps+' fps','>25ms',report.over25,'入场最长',report.entryGap);
    const before=await frame(p);
    await p.waitForTimeout(200);
    assert.ok(!same(before,await frame(p)),id+' 场景未动');
    if(phone)await p.locator('#back').tap();else await p.keyboard.press('Escape');
    await home(p);
    const [u,v]=await center(p,q);
    assert.ok(Math.hypot(origin[0]-u,origin[1]-v)<1.5,id+' 返回位置');
    assert.equal(await p.locator('#artwork canvas').count(),0);
  }
  await p.close();
}
async function still(){
  const p=await open(true,true);
  const touch=async(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]});
  const session=await p.context().newCDPSession(p);
  for(const id of ids){
    await p.locator('[data-id='+id+']').tap();
    await arrived(p,id);
    const draws=await p.evaluate(()=>window.sceneDraws);
    assert.ok(draws>0);
    // 首次读回会让 Chrome 重新合成渐变遮罩。先提交这一帧，再比对。
    // 绘制计数从抵达时就开始检查，涵盖首次读回。
    await p.locator('#micro').screenshot();
    const before=await frame(p);
    await stillFrame(p,before,draws,id+' 减少动态效果');
    if(id==='research'){
      await touch('touchStart',119,422);
      for(let x=120;x<264;x+=12)await touch('touchMove',x,436);
      await touch('touchEnd');
      await p.waitForTimeout(90);
      assert.ok(!same(before,await frame(p)),'触屏未旋转点云');
      assert.equal(await p.evaluate(()=>scrollY),0);
    }
    if(id==='text'){
      const pages=p.locator('#artwork canvas');
      assert.equal(await pages.count(),7);
      const paper=pages.nth(3);
      const size=await paper.boundingBox();
      // 卷心可能是可跳转的星位。在同一幅卷的上半部测试展开，星位另验跳转。
      const x=size.x+size.width/2,y=size.y+size.height*.32;
      assert.ok(await p.evaluate(([x,y])=>!!document.elementFromPoint(x,y)?.closest('#field'),[x,y]));
      await p.touchscreen.tap(x,y);
      await p.waitForFunction(h=>document.querySelectorAll('#artwork canvas')[3].getBoundingClientRect().height>h*1.06,size.height);
      assert.ok((await paper.boundingBox()).height>size.height*1.06,'触屏没有展开卷轴');
    }
    if(id==='make'){
      await p.touchscreen.tap(195,370);
      await p.waitForTimeout(80);
      const lit=await frame(p);
      assert.ok(!same(before,lit),'触屏没有点亮线路');
      await stillFrame(p,lit,await p.evaluate(()=>window.sceneDraws),'make 点亮后');
    }
    for(const [width,height] of [[320,568],[844,390],[390,844]]){
      await p.setViewportSize({width,height});
      await p.waitForFunction(()=>document.querySelector('#artwork canvas').width===innerWidth*devicePixelRatio);
      await inspect(p,id);
    }
    await p.locator('#back').tap();await home(p);
  }
  await p.close();
  const k=await open(false,true);
  for(const id of ids){
    const q='[data-id='+id+']';
    await k.locator(q).focus();await k.keyboard.press('Enter');await arrived(k,id);
    assert.equal(await k.evaluate(()=>document.activeElement.id),'back');
    if(id==='text'){
      const paper=k.locator('#artwork canvas').nth(1);
      const size=await paper.boundingBox();
      await k.keyboard.press('ArrowRight');
      await k.waitForFunction(h=>document.querySelectorAll('#artwork canvas')[1].getBoundingClientRect().height>h*1.06,size.height);
      assert.ok((await paper.boundingBox()).height>size.height*1.06,'方向键没有展开卷轴');
    }
    if(id==='research'){
      const before=await frame(k);
      await k.keyboard.press('ArrowLeft');await k.waitForTimeout(90);
      assert.ok(!same(before,await frame(k)),'方向键没有旋转点云');
    }
    await k.keyboard.press('Escape');await home(k);
    assert.equal(await k.evaluate(()=>document.activeElement.dataset.id),id);
  }
  await k.close();
  console.log('PASS 静态场景、触屏线路、横竖屏布局、触屏与键盘旋转、焦点返回');
}
async function transitions(){
  const p=await open(false);
  // 暂停与系统减少动态共用静帧路径，鼠标移动不能替代点击或带走亮点。
  await p.locator('#pause').click();
  await p.locator('[data-id=make]').click();await arrived(p,'make');
  const dark=await frame(p);
  await p.mouse.move(810,441);
  assert.ok(same(dark,await frame(p)),'暂停时悬停触发了线路');
  await p.mouse.click(810,441);
  const lit=await frame(p);
  assert.ok(!same(dark,lit),'暂停时点击没有点亮线路');
  await p.mouse.move(320,310);
  assert.ok(same(lit,await frame(p)),'暂停时线路跟随鼠标漂移');
  await p.keyboard.press('Escape');await home(p);
  await p.locator('#pause').click();
  console.log('PASS 暂停时仅点击点亮线路，移动不改变静帧');
  const q='[data-id=visual]';
  await p.mouse.move(...await center(p,q));await p.waitForSelector(q+'.active');
  await p.waitForTimeout(500);
  await p.evaluate(()=>{
    const stage=document.querySelector('main'),verse=document.querySelector('#verse');
    const data=window.fade=[];
    function tick(){
      data.push([verse.textContent,Number(getComputedStyle(verse).opacity),document.querySelector('#entries').childElementCount]);
      if(!stage.dataset.arrived)requestAnimationFrame(tick);
    }
    tick();
  });
  await p.mouse.click(...await center(p,q));await arrived(p,'visual');
  const data=await p.evaluate(()=>window.fade);
  // 有内容时题诗不变，标题列表在完全隐去的一帧清空。空境仍检查换字。
  const occupied=await p.locator('.lantern').count();
  const swap=occupied?data.findIndex(([, ,count])=>count===0):data.findIndex(([copy])=>copy==='此星未亮');
  const expected=verseAt(terms.indexOf(await p.locator('#term').textContent()),patterns.findIndex(p=>p.id==='visual'));
  if(occupied)assert.ok(data.every(([copy])=>copy===expected));
  assert.ok(swap>0&&data[swap][1]===0&&data[swap-1][1]<.35);
  assert.ok(data.slice(0,swap).some(([,a])=>a>0&&a<1));
  assert.ok(data.slice(swap).some(([,a])=>a>0&&a<1));
  await p.keyboard.press('Escape');await home(p);
  await p.locator('#index').click();await p.locator('[data-target=make]').click();
  await p.waitForSelector('main[data-world=make]');await p.waitForTimeout(430);
  await p.keyboard.press('Escape');await home(p);
  assert.equal(await p.locator('#micro:not([hidden])').count(),0);
  await p.close();
  console.log('PASS 视觉题诗先隐后现、索引选星与跃迁中途折返');
}
try{
  await still();
  await transitions();
  for(const phone of [false,true])await motion(phone);
  assert.deepEqual(errors,[]);
  writeFileSync(dir+'/native-fps.json',JSON.stringify({chrome:b.version(),runs},null,2));
  console.log('PASS 七世界往返与帧时间记录');
}finally{
  await b.close();server.close();
}
