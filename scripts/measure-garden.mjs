// 只替换本地日历。保持 Web Audio、rAF 与浏览器调度原样，采样窗口内不录屏、不截图。
import {chromium} from 'playwright';
import {once} from 'node:events';
import {writeFileSync} from 'node:fs';
import {cpus,freemem} from 'node:os';
import assert from 'node:assert/strict';
import {preview} from './serve.mjs';
import {visit,out} from './garden-visit.mjs';

const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
const report={chrome:browser.version(),seconds:5,threshold:59,devices:[]};
const save=()=>writeFileSync(out+'/acceptance/fps.json',JSON.stringify(report,null,2));
// 只在窗口前后读取宿主机计数，以便区分采样期间的整体负载。所有窗口照常计入。
function host(){
  const cores=cpus();
  return {freeMiB:Math.round(freemem()/1048576),idle:cores.reduce((n,c)=>n+c.times.idle,0),
    total:cores.reduce((n,c)=>n+Object.values(c.times).reduce((a,b)=>a+b,0),0)};
}
async function measure(phone){
  const {p,name,errors,viewport,url,ready,hit,wait,attr,enter,play,back,festival,inspect,lodge,descend}=await visit(browser,server,phone,'measure');
  const device={name,viewport,errors,samples:[]};report.devices.push(device);
  async function sample(scene){
    await wait(scene==='control'?800:2500);
    const started=new Date().toISOString(),before=host();
    const times=await p.evaluate(()=>new Promise(done=>{
      const list=[];
      requestAnimationFrame(function tick(t){
        list.push(t);
        if(t-list[0]<5000)requestAnimationFrame(tick);
        else done(list.map(v=>+(v-list[0]).toFixed(2)));
      });
    }));
    const after=host();
    const deltas=times.slice(1).map((n,i)=>n-times[i]).sort((a,b)=>a-b);
    const fps=+(1000*deltas.length/times.at(-1)).toFixed(2);
    const stats={scene,fps,freeMiB:[before.freeMiB,after.freeMiB],
      hostBusyPct:+(100*(1-(after.idle-before.idle)/(after.total-before.total))).toFixed(1),
      p99:+deltas[Math.floor(deltas.length*.99)].toFixed(2),
      max:+deltas.at(-1).toFixed(2),over25:deltas.filter(t=>t>25).length};
    device.samples.push({...stats,started,times});save();
    console.log(name,JSON.stringify(stats));
  }
  try{
    await sample('control');
    await p.goto(url+'#stage');await ready();
    device.renderer=await p.evaluate(()=>{
      const gl=document.querySelector('#sky').getContext('webgl2');
      const ext=gl.getExtension('WEBGL_debug_renderer_info');
      return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    });
    console.log(name,device.renderer);
    await sample('map');
    await enter('sound');
    for(let i=0;i<3;i++){
      await play(i?'[data-track="'+i+'"]':'#play-disc');
      await sample('track-'+(i+1));
      assert.equal(await attr('#turntable','data-playing'),'true');
      assert.equal(await attr('[data-track="'+i+'"]','aria-pressed'),'true');
    }
    await hit('#soundscape');await back();
    await festival('中秋');await sample('festival');
    await festival('off');await inspect();await lodge('角');await sample('scope');
    await hit('#close-sky');await festival('跨年');await descend();await sample('river');
    assert.deepEqual(errors,[]);
  }finally{save();await p.close()}
}
try{
  await measure(false);await measure(true);
  const slow=report.devices.flatMap(({name,samples})=>samples
    .filter(s=>s.scene!=='control'&&s.fps<report.threshold)
    .map(({scene,fps})=>({name,scene,fps})));
  assert.deepEqual(slow,[],'低于 59 FPS '+JSON.stringify(slow));
}finally{save();await browser.close();server.close()}
