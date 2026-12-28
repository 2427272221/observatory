// 只监听原生 rAF，既不改时钟也不启动录屏。每个视口在独立页面上测试。
import {chromium} from 'playwright';
import {preview} from './serve.mjs';
import {once} from 'node:events';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const base=process.env.METRICS||'.cache/v2';
const loops=Number(process.env.ROUNDS||1);
const server=preview(0);
await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/';
const b=await chromium.launch({channel:'chrome'});
const runs=[];
mkdirSync(base,{recursive:true});
function summarize(ts){
  const deltas=ts.slice(1).map((t,i)=>t-ts[i]);
  const sorted=deltas.slice().sort((a,b)=>a-b);
  const end=ts.at(-1)-ts[0];
  return {frames:deltas.length,ms:+end.toFixed(1),fps:+(1000*deltas.length/end).toFixed(2),p95:+sorted[Math.floor(.95*sorted.length)].toFixed(2),max:+sorted.at(-1).toFixed(2),missed:deltas.filter(d=>d>25).length,over50:deltas.filter(d=>d>50.5).length};
}
async function run(phone,round){
  const width=phone?390:1440,height=phone?844:900,dpr=phone?2:1;
  const p=await b.newPage({viewport:{width,height},deviceScaleFactor:dpr,hasTouch:phone,isMobile:phone,reducedMotion:'no-preference'});
  const errors=[];
  p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await p.addInitScript(()=>{
    const ticks=[],long=[];
    new PerformanceObserver(list=>{for(const e of list.getEntries())long.push([e.startTime,e.duration])}).observe({type:'longtask'});
    let main,seed;
    window.v2={ticks,long};
    function sample(now){
      main??=document.querySelector('main');seed??=document.getElementById('seed');
      if(main&&seed?.hidden){
        if(ticks.length===0)window.v2.started=now;
        ticks.push(now);
        if(main.dataset.mode==='explore'&&!window.v2.end)window.v2.end=ticks.length-1;
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  await p.goto(url);
  await p.waitForFunction(()=>window.v2.end>0,undefined,{polling:250,timeout:35000});
  await p.waitForTimeout(2400);
  const info=await p.evaluate(()=>{
    const canvas=document.getElementById('sky'),gl=canvas.getContext('webgl2');
    return {...window.v2,renderer:document.querySelector('main').dataset.renderer,gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),buffer:[canvas.width,canvas.height]};
  });
  assert.deepEqual(errors,[]);
  assert.equal(info.renderer,'webgl2');
  const {ticks,end,started,long}=info;
  const frames=ticks.map(t=>+(t-started).toFixed(2)),intro=frames.slice(0,end+1);
  const opening=summarize(intro),idle=summarize(frames.slice(end));
  const gaps=intro.flatMap((v,i)=>i&&v-intro[i-1]>25?[[Math.round(v),Math.round(v-intro[i-1])]]:[]);
  const rings=summarize(intro.filter(t=>t>=2350&&t<=4600));
  const perSecond=Array.from({length:10},(_,i)=>summarize(intro.filter(t=>t>=i*1000&&t<(i+1)*1000)).fps);
  const report={phone,round,width,height,dpr,buffer:info.buffer,gpu:info.gpu,started,end,opening,rings,idle,perSecond,longTasks:long,gaps,frames};
  console.log(JSON.stringify({phone,round,started,opening,rings,idle,perSecond,gaps:gaps.slice(0,28),long}));
  if(process.env.JOURNEY){
    await p.evaluate(()=>window.v2.ticks.length=0);
    const box=await p.locator('[data-id=visual]').boundingBox();
    const x=box.x+box.width/2,y=box.y+box.height/2;
    if(phone)await p.touchscreen.tap(x,y);
    else{
      await p.mouse.move(1170,620);
      await p.mouse.move(x,y,{steps:27});
      await p.waitForSelector('[data-id=visual].active');
      await p.waitForTimeout(1250);
      await p.mouse.click(x,y,{delay:100});
    }
    await p.waitForSelector('[data-arrived=visual]');
    await p.waitForTimeout(2300);
    if(phone)await p.locator('#back').tap();
    else await p.locator('#back').click();
    await p.waitForSelector('main:not([data-world])');
    await p.waitForTimeout(600);
    const journey=await p.evaluate(()=>window.v2.ticks);
    report.journey=journey.map(t=>+(t-journey[0]).toFixed(2));
    report.interaction=summarize(report.journey);
    console.log('journey',report.interaction);
    assert.deepEqual(errors,[]);
  }
  runs.push(report);await p.close();
  writeFileSync(base+'/native-fps.json',JSON.stringify({chrome:b.version(),runs},null,2));
}
try{
  for(let i=1;i<=loops;i++){
    await run(false,i);
    if(!process.env.DESKTOP_ONLY)await run(true,i);
  }
}finally{await b.close();server.close()}
