// 与既有两组采样共用原生五秒窗口。单场失败保留原始时间戳，禁止从不同轮次取数。
import {chromium} from 'playwright';
import {once} from 'node:events';
import {writeFileSync} from 'node:fs';
import {cpus,freemem} from 'node:os';
import assert from 'node:assert/strict';
import {preview} from './serve.mjs';
import {visit} from './garden-visit.mjs';
import {dest,controls} from './third-visit.mjs';
const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
const report={chrome:browser.version(),samples:[],threshold:59,errors:[]};
const save=()=>writeFileSync(dest+'/fps.json',JSON.stringify(report,null,2));
const host=()=>cpus().reduce((a,c)=>[a[0]+c.times.idle,a[1]+Object.values(c.times).reduce((s,n)=>s+n,0)],[0,0]);
try{
 for(const phone of [false,true]){
  const v=await visit(browser,server,phone,'measure');
  const {p,name,wait,hit,url,ready,errors,set}=v;
  const {draw,command}=controls(v);
  const sample=async scene=>{
    await wait(2500);
    const started=new Date().toISOString(),since=host();
    const times=await p.evaluate(()=>new Promise(done=>{
      const times=[];
      requestAnimationFrame(function tick(t){
        times.push(t);
        if(t-times[0]<5000)requestAnimationFrame(tick);else done(times.map(x=>x-times[0]));
      });
    }));
    const now=host();
    const result={device:name,scene,fps:+((times.length-1)*1000/times.at(-1)).toFixed(2),
      hostBusyPct:+(100*(1-(now[0]-since[0])/(now[1]-since[1]))).toFixed(1),freeMiB:Math.round(freemem()/1048576)};
    console.log(JSON.stringify(result));report.samples.push({...result,started,times});save();
  };
  await p.goto(url+'#stage');await ready();await set('2027-01-01T15:00:00+08:00');
  await draw();await hit('#collection-close');await sample('constellation');
  await hit('#meteor-toggle');await sample('meteor');
  await hit('#meteor-toggle');await hit('#radio-play');
  await p.waitForSelector('#turntable[data-playing=true]',{state:'attached'});await sample('radio');
  await hit('#soundscape');await command('星门');await sample('station');
  report.errors.push(...errors);await p.close();
 }
 assert.deepEqual(report.errors,[]);assert.equal(report.samples.length,8);
 assert.deepEqual(report.samples.filter(s=>s.fps<59).map(s=>[s.device,s.scene,s.fps]),[]);
}finally{save();await browser.close();server.close()}
