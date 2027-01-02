// 补充测量。原 48 场由批次脚本单独整轮执行，这里的主动交互不混入其分母。
// 在同一条原生 rAF 时间线上投递重复性输入。计入首帧、首次入境、变速、落定与慢帧。
import {chromium} from 'playwright';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {writeFileSync,readFileSync} from 'node:fs';
import {cpus,freemem} from 'node:os';
import {createHash} from 'node:crypto';
import {preview} from './serve.mjs';
import {visit} from './garden-visit.mjs';
import {dest} from './fifth-visit.mjs';
const fingerprint=()=>createHash('sha256').update(readFileSync('dist/sw.js')).digest('hex');
const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
const report={begin:new Date().toISOString(),chrome:browser.version(),hash:fingerprint(),
  cpu:cpus()[0].model,cores:cpus().length,threshold:59,samples:[],errors:[]};
const host=()=>cpus().reduce((a,c)=>[a[0]+c.times.idle,a[1]+Object.values(c.times).reduce((x,y)=>x+y,0)],[0,0]);
const save=()=>writeFileSync(dest+'/fps.json',JSON.stringify(report,null,2));
async function measure(phone){
  const {p,name,hit,wait,url,ready,errors}=await visit(browser,server,phone,'measure');
  async function sample(scene){
    await wait(2500);
    const started=new Date().toISOString(),before=host(),freeBefore=Math.round(freemem()/1048576);
    const {times,actions}=await p.evaluate(scene=>new Promise(resolve=>{
      const root=document.getElementById('night-walk');
      const silk=document.querySelector('.silk');
      const frames=[],actions=[];
      const end=scene==='tour'?9500:5000;
      let next=0;
      requestAnimationFrame(function tick(now){
        frames.push(now);
        const t=now-frames[0];
        if(scene==='tour'){
          const chapter=document.getElementById('journey').dataset.chapter;
          if(actions.at(-1)!==chapter)actions.push(chapter);
          if(!t)document.querySelector('#tour-rail button:last-child').click();
        }else if(scene==='eclipse'&&t>=next&&actions.length<5){
          document.getElementById('touch-moon').click();actions.push(t);next+=90;
        }else if(scene==='ribbon'&&t>=next){
          silk.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:62}));actions.push(t);next+=62;
        }else if(scene.startsWith('night-')){
          root.dispatchEvent(new PointerEvent('pointermove',{clientX:innerWidth*(.5+.29*Math.cos(t/500)),
            clientY:innerHeight*(.48+.21*Math.sin(t/300)),pointerType:'mouse',bubbles:true}));
          actions.push(t);
        }else if(scene==='scroll'&&t>=next){
          document.body.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:120}));
          next+=108;actions.push(scrollY);
        }
        if(t<end)requestAnimationFrame(tick);
        else resolve({times:frames.map(v=>v-frames[0]),actions});
      });
    }),scene);
    const after=host();
    const ms=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
    const stats={scene,device:name,started,fps:+(ms.length*1000/times.at(-1)).toFixed(2),
      p99:+ms[Math.floor(ms.length*.99)].toFixed(2),max:+ms.at(-1).toFixed(2),over25:ms.filter(x=>x>25).length,
      hostBusyPct:+(100*(1-(after[0]-before[0])/(after[1]-before[1]))).toFixed(1),freeMiB:[freeBefore,Math.round(freemem()/1048576)]};
    console.log(JSON.stringify(stats));report.samples.push({...stats,times,actions});save();
    if(scene==='tour')assert.deepEqual(actions,Array.from({length:12},(_,i)=>String(i)));
    if(scene.startsWith('night-')){
      assert.equal(await p.getAttribute('#night-walk','data-place'),scene.slice(6));
      assert.equal(actions.length,times.length);
      assert.ok(await p.locator('.night-note .seen').count()>1);
    }
    if(scene==='scroll')assert.ok(actions.at(-1)>1000);
    if(scene==='ribbon')assert.notEqual(await p.textContent('#silk-position'),'01 / 24');
    if(scene==='eclipse')assert.ok(await p.evaluate(()=>localStorage.getItem('observatory:album:v1:eclipse')));
  }
  try{
    await p.goto(url+'#stage');await ready();await hit('#start-tour');await sample('tour');
    await hit('#stop-tour');await hit('#atlas-button');await hit('#view-ribbon');await sample('ribbon');
    await hit('#collection-close');await hit('#night-map');await sample('night-map');
    await hit('#night-switch');await sample('night-town');await hit('#stop-night');
    await sample('eclipse');await p.waitForSelector('#eclipse',{state:'hidden'});
    await sample('scroll');
  }finally{report.errors.push(...errors);save();await p.close()}
}
try{
  await measure(false);await measure(true);
  assert.equal(report.hash,fingerprint());
  assert.deepEqual(report.errors,[]);assert.equal(report.samples.length,12);
  report.end=new Date().toISOString();
  const slow=report.samples.filter(s=>s.fps<report.threshold);
  report.passed=report.samples.length-slow.length;
  const rows=report.samples.map(s=>'| '+[s.device,s.scene,s.started.slice(11,23),s.times.at(-1).toFixed(1),
    s.fps.toFixed(2)+(s.fps<report.threshold?' ↓':''),s.hostBusyPct+'%',s.freeMiB.join(' → '),s.p99,s.max,s.over25].join(' | ')+' |');
  writeFileSync(dest+'/fps.md',['# 批五交互原生帧率','',
    report.passed+'/12 项达到 59 FPS。原 48 场和 4 个空白对照另计。原始时间戳和输入记录见 [fps.json](fps.json)。','',
    report.begin+' 至 '+report.end+'。Chrome '+report.chrome+'，'+report.cpu+'，'+report.cores+' 逻辑核。',
    '桌面 1440 × 900 @1x，触屏模拟 390 × 844 @2x。主机忙碌率含浏览器，内存为窗口前后可用量。构建 sw.js SHA-256 `'+report.hash+'`。','',
    '在原生 rAF 时间线上定时投递合成输入，测量整段动画。巡游从首章点选末章，经过全部十二章。缎带持续滚动，两个夜游场景持续移动光圈。月食从第一次触碰开始。普通层由星图向下滚动。','',
    '| 设备 | 场景 | 开始 UTC | 窗口 ms | FPS | CPU 忙碌 | 可用 MiB | P99 ms | 最长 ms | >25 ms |',
    '|---|---|---|---:|---:|---:|---:|---:|---:|---:|',...rows,''].join('\n'));
  assert.deepEqual(slow.map(s=>[s.device,s.scene,s.fps]),[]);
}finally{save();await browser.close();server.close()}
