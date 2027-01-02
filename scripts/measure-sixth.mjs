// 沿用双端上下文、Chrome 原生 rAF 和系统忙碌率口径。每次只跑一整轮，不预热掉交互首帧。
import {chromium} from 'playwright';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {writeFileSync,readFileSync} from 'node:fs';
import {cpus,freemem} from 'node:os';
import {createHash} from 'node:crypto';
import {preview} from './serve.mjs';
import {visit} from './garden-visit.mjs';
import {dest,hold,date,scenes} from './sixth-visit.mjs';
import {ids} from '../src/components/starmap/catalog.ts';
const fingerprint=()=>createHash('sha256').update(readFileSync('dist/sw.js')).digest('hex');
const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
const report={begin:new Date().toISOString(),chrome:browser.version(),hash:fingerprint(),
  cpu:cpus()[0].model,cores:cpus().length,threshold:59,samples:[],errors:[]};
const host=()=>cpus().reduce((a,c)=>[a[0]+c.times.idle,a[1]+Object.values(c.times).reduce((x,y)=>x+y,0)],[0,0]);
const save=()=>writeFileSync(dest+'/fps.json',JSON.stringify(report,null,2));

async function measure(phone){
  const v=await visit(browser,server,phone,'measure');
  const {p,name,hit,wait,url,ready,errors,set,enter,back}=v;
  async function sample(scene){
    await wait(2500);
    const started=new Date().toISOString(),before=host(),freeBefore=Math.round(freemem()/1048576);
    // 实际按下后计入完整蓄势与释放。自动巡游从启动按钮开始，连续穿过八境。
    const release=scene==='charge'?await hold(v):null;
    const sampling=p.evaluate(scene=>new Promise(resolve=>{
      const root=document.getElementById('stage'),sky=document.getElementById('sky');
      const frames=[],actions=[];
      const observe=value=>{if(value!==actions.at(-1))actions.push(value)};
      const labels=Array.from(document.querySelectorAll('.label'));
      const quality=Array.from(document.querySelectorAll('#definition-panel [data-quality]'));
      let next=0,step=0;
      requestAnimationFrame(function tick(now){
        frames.push(now);
        const t=now-frames[0];
        if(scene==='charge')observe(root.dataset.charge||'free');
        if(scene==='decode'&&t>=next&&step<8){
          labels[step].dispatchEvent(new PointerEvent('pointerenter',{pointerType:'mouse'}));
          if(labels[step].querySelector('.cipher'))observe(labels[step].dataset.id);
          next+=590;step++;
        }
        if(scene==='still'){
          if(!t)window.dispatchEvent(new Event('pointermove'));
          observe(document.querySelector('#still-night')?.dataset.step||'0');
        }
        if(scene==='cruise'){
          if(!t)document.getElementById('auto-tour').click();
          observe(root.dataset.cruise||'end');
        }
        if(scene==='plants')observe(document.querySelector('#mountains .botany').dataset.plant);
        if(scene==='quality'){
          if(t>=next&&step<3){
            document.getElementById('definition').click();
            quality[[0,2,1][step]].click();document.getElementById('definition-close').click();
            next+=1650;step++;
          }
          observe(sky.width);
        }
        if(t<(scene==='cruise'?49000:scene==='still'?6100:5000))requestAnimationFrame(tick);
        else resolve({times:frames.map(v=>v-frames[0]),actions});
      });
    }),scene);
    if(release){await wait(2180);await release()}
    const {times,actions}=await sampling;
    const after=host();
    const ms=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
    const stats={scene,device:name,started,fps:+(ms.length*1000/times.at(-1)).toFixed(2),
      p99:+ms[Math.floor(ms.length*.99)].toFixed(2),max:+ms.at(-1).toFixed(2),over25:ms.filter(x=>x>25).length,
      hostBusyPct:+(100*(1-(after[0]-before[0])/(after[1]-before[1]))).toFixed(1),freeMiB:[freeBefore,Math.round(freemem()/1048576)]};
    console.log(JSON.stringify({...stats,actions}));report.samples.push({...stats,times,actions});save();
    if(scene==='charge')assert.deepEqual(actions.slice(0,4),['free','gather','burst','lit']);
    if(scene==='decode')assert.deepEqual(actions,ids);
    if(scene==='still')assert.deepEqual(actions,['0','1','2','3','4']);
    if(scene==='cruise')assert.deepEqual(actions,[...ids,'end']);
    if(scene==='plants')assert.deepEqual(actions,['梅']);
    if(scene==='quality')assert.equal(new Set(actions).size,3);
  }
  try{
    await p.goto(url+'#stage');await ready();await set(date(3));await hit('#soundscape');
    await sample('charge');await sample('decode');await sample('still');await sample('cruise');
    await enter('visual');await sample('plants');await back();await sample('quality');
  }finally{report.errors.push(...errors);save();await p.close()}
}
try{
  await measure(false);await measure(true);
  assert.equal(report.hash,fingerprint());assert.deepEqual(report.errors,[]);
  assert.deepEqual(report.samples.map(s=>s.scene),[...scenes,...scenes]);
  report.end=new Date().toISOString();
  const slow=report.samples.filter(s=>s.fps<report.threshold);
  report.passed=report.samples.length-slow.length;
  const rows=report.samples.map(s=>'| '+[s.device,s.scene,s.started.slice(11,23),s.times.at(-1).toFixed(1),
    s.fps.toFixed(2)+(s.fps<report.threshold?' ↓':''),s.hostBusyPct+'%',s.freeMiB.join(' → '),s.p99,s.max,s.over25].join(' | ')+' |');
  writeFileSync(dest+'/fps.md',['# 观星台 · 批六交互帧率','',
    report.passed+'/12 项达到 59 FPS。原 48 项、4 个空白对照和批五 12 项另列。原始时间戳与输入见 [fps.json](fps.json)。','',
    report.begin+' 至 '+report.end+'。Chrome '+report.chrome+'，'+report.cpu+'，'+report.cores+' 逻辑核。',
    '桌面 1440 × 900 @1x，触屏模拟 390 × 844 @2x。构建 sw.js SHA-256 `'+report.hash+'`。','',
    '连续原生 rAF。蓄势含释放，解码依次触发八签，静止从输入计时至四景出现，电台从启动到八境结束，视觉境观梅，画质从均衡切轻盈、精细再回均衡。','',
    '| 设备 | 场景 | 开始 UTC | 窗口 ms | FPS | CPU 忙碌 | 可用 MiB | P99 ms | 最长 ms | >25 ms |',
    '|---|---|---|---:|---:|---:|---:|---:|---:|---:|',...rows,''].join('\n'));
  assert.deepEqual(slow.map(s=>[s.device,s.scene,s.fps]),[]);
}finally{save();await browser.close();server.close()}
