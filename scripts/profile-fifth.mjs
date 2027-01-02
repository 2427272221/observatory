// 带探针的诊断只用于定位开销，不生成验收帧率报告。与正式采样串行。
import {chromium} from 'playwright';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {cpus,freemem} from 'node:os';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {preview} from './serve.mjs';
import {visit} from './garden-visit.mjs';
import assert from 'node:assert/strict';
const out=process.argv[2]??(process.env.FIFTH_CAPTURE??'artifacts/batch5/local')+'/profile';
const build=process.argv[3]??'dist';
mkdirSync(out,{recursive:true});
const host=()=>cpus().reduce(([a,b],c)=>[a+c.times.idle,b+Object.values(c.times).reduce((x,y)=>x+y,0)],[0,0]);
const server=preview(0,build);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
const data={begin:new Date().toISOString(),chrome:browser.version(),hash:createHash('sha256').update(readFileSync(build+'/sw.js')).digest('hex'),rows:[]};
const save=()=>writeFileSync(out+'/cost.json',JSON.stringify(data,null,2));
try{
for(const phone of [false,true]){
  const {p,name,wait,url,ready,hit,back,errors}=await visit(browser,server,phone,'measure');
  const cd=await p.context().newCDPSession(p);
  await cd.send('Performance.enable');
  const metrics=async()=>Object.fromEntries((await cd.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
  await p.addInitScript(()=>{
    for(const [type,methods] of [[WebGL2RenderingContext,['drawArrays','drawElements','drawArraysInstanced']],[CanvasRenderingContext2D,['drawImage','stroke','fillText']]]){
      for(const key of methods){
        const raw=type.prototype[key];
        type.prototype[key]=function(...args){
          if(window.draws){
            const id=(this.canvas.id||this.canvas.parentElement?.id||'offscreen')+'.'+key;
            window.draws[id]=(window.draws[id]||0)+1;
          }
          return raw.apply(this,args);
        };
      }
    }
  });
  let events=[];
  cd.on('Tracing.dataCollected',e=>{for(const v of e.value)if(v.dur&&['Paint','RasterTask','RunTask','Decode Image','CompositeLayers','UpdateLayerTree','PrePaint'].includes(v.name))events.push([v.name,v.dur/1000])});
  async function sample(scene){
    await wait(2500);events=[];
    await cd.send('Tracing.start',{categories:'devtools.timeline,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame,toplevel',transferMode:'ReportEvents'});
    const a=await metrics(),[idle,total]=host(),free=freemem(),started=new Date().toISOString();
    const {frames,draws}=await p.evaluate(scene=>new Promise(resolve=>{
      const get=q=>document.querySelector(q),root=get('#night-walk'),rail=get('.silk'),trip=get('#journey');
      const frames=[];let next=0,n=0;
      const duration=scene==='tour'?9500:scene==='ink'?2500:5000;
      window.draws={};
      requestAnimationFrame(function tick(now){
        const t=now-(frames[0]?.[0]??now);
        frames.push([now,scene==='tour'?trip.dataset.chapter:Math.round(scrollY)]);
        if(!t&&scene==='tour')get('#tour-rail button:last-child').click();
        if(!t&&scene==='ink')get('[data-target=life]').click();
        if(scene==='ribbon'&&t>=next){rail.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:62}));next+=62}
        if(scene==='scroll'&&t>=next){document.body.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:120}));next+=108}
        if(scene.startsWith('night'))root.dispatchEvent(new PointerEvent('pointermove',{clientX:innerWidth*(.5+.29*Math.cos(t/500)),clientY:innerHeight*(.48+.21*Math.sin(t/300)),pointerType:'mouse',bubbles:true}));
        if(scene==='eclipse'&&t>=next&&n<5){get('#touch-moon').click();n++;next+=90}
        if(t<duration)requestAnimationFrame(tick);
        else {resolve({frames,draws:window.draws});window.draws=null}
      });
    }),scene);
    const [i,t]=host(),b=await metrics(),complete=new Promise(resolve=>cd.once('Tracing.tracingComplete',resolve));
    await cd.send('Tracing.end');await complete;
    const n=frames.length-1,ms=frames.slice(1).map(([v],j)=>v-frames[j][0]);
    const counts={};
    for(const [key,d] of events){
      const c=counts[key]??={n:0,ms:0,max:0};c.n++;c.ms+=d;c.max=Math.max(c.max,d);
    }
    const sum=k=>+((counts[k]?.ms||0)/n).toFixed(3);
    const stats={device:name,scene,started,frames:n,fps:+(n*1000/(frames.at(-1)[0]-frames[0][0])).toFixed(2),busy:+(100*(1-(i-idle)/(t-total))).toFixed(1),freeMiB:[free,freemem()].map(x=>Math.round(x/1048576)),
      max:+Math.max(...ms).toFixed(1),over25:ms.filter(x=>x>25).length,
      ...Object.fromEntries(['TaskDuration','ScriptDuration','RecalcStyleDuration','LayoutDuration','LayoutCount'].map(k=>[k,+((b[k]-a[k])*(k.endsWith('Duration')?1000/n:1)).toFixed(3)])),
      paint:sum('Paint'),raster:sum('RasterTask'),decode:sum('Decode Image')};
    console.log(JSON.stringify(stats));data.rows.push({...stats,counts,draws,raw:frames});save();
  }
  await p.goto(url+'#stage');await ready();await hit('#start-tour');await sample('tour');await hit('#stop-tour');
  await hit('#atlas-button');await hit('#view-ribbon');await sample('ribbon');await hit('#collection-close');
  await hit('#night-map');await sample('night-map');await hit('#night-switch');await sample('night-town');await hit('#stop-night');
  await sample('eclipse');await p.waitForSelector('#eclipse',{state:'hidden'});await sample('scroll');
  await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await wait(400);await hit('#index');await sample('ink');await back();
  assert.deepEqual(errors,[]);await p.close();
}
data.end=new Date().toISOString();
}finally{save();await browser.close();server.close()}
