// 在真实 rAF 时钟上采样，测量窗口内不截图、不录制，不覆盖刷新率。
import {chromium} from 'playwright';
import {preview} from './serve.mjs';
import {calendar} from './local-calendar.mjs';
import {once} from 'node:events';
import {cpus,freemem} from 'node:os';
import {mkdirSync,writeFileSync} from 'node:fs';
import {patterns} from '../src/components/starmap/catalog.ts';
import assert from 'node:assert/strict';
const out=process.env.DAYLIGHT_CAPTURE||'artifacts/daylight/acceptance';
mkdirSync(out,{recursive:true});
const desktopOnly=process.argv.includes('--desktop');
const id=process.argv.slice(2).find(arg=>!arg.startsWith('--'))||(desktopOnly?'fps-desktop':'fps');
const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
const report={chrome:browser.version(),seconds:5,samples:[],errors:[],controls:[]};
const save=()=>writeFileSync(out+'/'+id+'.json',JSON.stringify(report,null,2));
// 主机忙碌率包含浏览器本身。页面任务耗时来自渲染主线程，不含独立 GPU 进程，不能由两者相减推断瓶颈。
function hostTimes(){
 const cores=cpus();
 return {freeMiB:Math.round(freemem()/1048576),idle:cores.reduce((n,c)=>n+c.times.idle,0),
  total:cores.reduce((n,c)=>n+c.times.user+c.times.nice+c.times.sys+c.times.idle+c.times.irq,0)};
}
try{
 for(const phone of desktopOnly?[false]:[false,true]){
  const device=phone?'mobile':'desktop';
  const viewport=phone?{width:390,height:844}:{width:1440,height:900};
  const p=await browser.newPage({viewport,deviceScaleFactor:phone?2:1,isMobile:phone,hasTouch:phone,timezoneId:'Asia/Shanghai'});
  p.setDefaultTimeout(90000);
  const hit=q=>phone?p.locator(q).tap():p.locator(q).click();
  p.on('pageerror',e=>report.errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
  p.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),r.url()])});
  const set=await calendar(p,'2026-07-07T06:30:00+08:00');
  const cd=desktopOnly?await p.context().newCDPSession(p):null;
  const host=desktopOnly?await browser.newBrowserCDPSession():null;
  if(cd)await cd.send('Performance.enable');
  async function snapshot(){
   if(!cd)return {host:hostTimes()};
   const {metrics}=await cd.send('Performance.getMetrics');
   const {processInfo}=await host.send('SystemInfo.getProcessInfo');
   return {host:hostTimes(),processInfo,page:Object.fromEntries(metrics.map(m=>[m.name,m.value]))};
  }
  async function sample(scene){
   await p.waitForTimeout(scene==='control'?700:2500);
   const started=new Date().toISOString();
   const before=await snapshot();
   const times=await p.evaluate(()=>new Promise(done=>{
    const list=[];
    requestAnimationFrame(function tick(t){
     list.push(t);
     if(t-list[0]<5000)requestAnimationFrame(tick);
     else done(list.map(v=>+(v-list[0]).toFixed(2)));
    });
   }));
   const end=await snapshot();
   const intervals=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
   const fps=+(1000*intervals.length/times.at(-1)).toFixed(2);
   const result={device,scene,fps,p99:+intervals[Math.floor(intervals.length*.99)].toFixed(2),max:+intervals.at(-1).toFixed(2),over25:intervals.filter(n=>n>25).length};
   result.freeMiB=[before.host.freeMiB,end.host.freeMiB];
   result.hostBusyPct=+(100*(1-(end.host.idle-before.host.idle)/(end.host.total-before.host.total))).toFixed(1);
   if(cd){
    const perFrame=key=>+((end.page[key]-before.page[key])*1000/intervals.length).toFixed(3);
    // 仅统计本次 Chrome 实例前后都存在的进程。差值包含系统开销与其他应用，短命进程也可能算在其中。
    const chromeSeconds=end.processInfo.reduce((sum,item)=>{
      const first=before.processInfo.find(p=>p.id===item.id);
      return first?sum+item.cpuTime-first.cpuTime:sum;
    },0);
    result.browserPct=+(100000*chromeSeconds/(end.host.total-before.host.total)).toFixed(1);
    result.otherPct=+(result.hostBusyPct-result.browserPct).toFixed(1);
    result.mainMs={task:perFrame('TaskDuration'),script:perFrame('ScriptDuration'),
      style:perFrame('RecalcStyleDuration'),layout:perFrame('LayoutDuration')};
   }
   console.log(JSON.stringify(result));
   const item={...result,started,viewport,times};
   if(desktopOnly&&scene==='control')report.controls.push(item);else report.samples.push(item);
   save();
  }
  await sample('control');
  await p.goto('http://127.0.0.1:'+server.address().port+'/observatory/#stage');
  await p.waitForFunction(()=>document.querySelector('#seed').hidden);
  assert.equal(await p.locator('#stage').getAttribute('data-renderer'),'webgl2');
  assert.equal(await p.locator('#soundscape').getAttribute('aria-pressed'),'false');
  await hit('#weather');
  for(const [hour,name] of [['06','dawn'],['12','day'],['18','dusk'],['21','night']]){
   await set('2026-07-07T'+hour+':30:00+08:00');
   await p.waitForSelector('#stage[data-period='+name+']:not([data-fading])');
   await sample(name);
  }
  for(const {id} of patterns){
   await hit('#index');await hit('[data-target='+id+']');await p.waitForSelector('[data-arrived='+id+']');
   await sample(id);await hit('#back');await p.waitForSelector('#stage:not([data-world])');
  }
  await hit('#guide');await p.waitForFunction(()=>scrollY>=innerHeight-2);
  await sample('town');
  if(desktopOnly){
   // 同源空白文档卸载页面及其动画，保留同一标签、视口和浏览器。前后对照均不替代任一场景。
   const blank=new URL('blank.html',p.url()).href;
   await p.route(blank,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>control</title>'}));
   await p.goto(blank);await sample('control');
  }
  await p.close();
 }
}finally{save();await browser.close();server.close()}
assert.deepEqual(report.errors,[]);
if(desktopOnly){
 assert.equal(report.controls.length,2);
 assert.deepEqual(report.samples.map(s=>s.scene),['dawn','day','dusk','night',...patterns.map(p=>p.id),'town']);
}
const slow=report.samples.filter(s=>s.scene!=='control'&&s.fps<59).map(({device,scene,fps})=>({device,scene,fps}));
assert.deepEqual(slow,[],'低于 59 FPS '+JSON.stringify(slow));
