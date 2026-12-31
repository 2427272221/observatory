// 只替换本地日历，所有点击、飞行和过渡均以实时时钟录制。输出保留 Chrome 原始帧数及章节。
import {chromium} from 'playwright';
import {preview} from './serve.mjs';
import {calendar} from './local-calendar.mjs';
import {encode} from './encode-3c.mjs';
import {once} from 'node:events';
import {mkdirSync,writeFileSync} from 'node:fs';
import {patterns} from '../src/components/starmap/catalog.ts';
import assert from 'node:assert/strict';
const out='artifacts/daylight';
mkdirSync(out,{recursive:true});
const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome',args:['--disable-renderer-backgrounding','--disable-background-timer-throttling']});
async function record(phone){
 const name=phone?'mobile':'desktop',viewport=phone?{width:390,height:844}:{width:1440,height:900};
 const p=await browser.newPage({viewport,hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?2:1,timezoneId:'Asia/Shanghai'});
 p.setDefaultTimeout(90000);
 const cd=await p.context().newCDPSession(p);
 const frames=[],scenes=[],errors=[];
 const set=await calendar(p,'2026-03-22T05:20:00+08:00');
 const wait=ms=>p.waitForTimeout(ms);
 const hit=q=>phone?p.locator(q).tap():p.locator(q).click();
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
 await p.goto('http://127.0.0.1:'+server.address().port+'/observatory/#stage');
 await p.waitForFunction(()=>document.getElementById('seed').hidden);
 assert.equal(await p.locator('#stage').getAttribute('data-renderer'),'webgl2');
 await hit('#weather');await wait(1900);
 cd.on('Page.screencastFrame',({data,metadata,sessionId})=>{
   cd.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
   frames.push({time:metadata.timestamp,data:Buffer.from(data,'base64')});
 });
 await cd.send('Page.startScreencast',{format:'jpeg',quality:93,everyNthFrame:1});
 await wait(450);
 for(let n=0;!frames.length&&n<100;n++)await wait(50);
 function mark(id,title){
   const seconds=scenes.length?+(Date.now()/1000-frames[0].time).toFixed(3):0;
   console.log(name,seconds,title);
   scenes.push({id,title,seconds});
 }
 async function choose(choice){
   await hit('#day-toggle');await wait(560);await hit('#day-options [data-period='+choice+']');
   await p.waitForSelector('main:not([data-fading])');
 }
 mark('spring','春 · 早雾与扫阶');await wait(2100);
 for(const [id,title,date,shift] of [
   ['summer','夏 · 浮云与读书','07-07T12:10','read'],
   ['autumn','秋 · 晚霞与煮茶','10-11T17:36','tea'],
   ['winter','冬 · 星河与提灯','12-22T19:08','lantern'],
   ['sleep','夜深 · 打盹','12-22T23:15','sleep']
 ]){
   mark(id,title);await set('2026-'+date+':00+08:00');
   await p.waitForSelector('main:not([data-fading])');await wait(1750);
   assert.equal(await p.locator('#keeper').getAttribute('data-shift'),shift);
 }
 mark('switch','日晷 · 手动切换');await choose('dusk');await wait(1050);
 for(const {id,name:label} of [...patterns].sort((a,b)=>Number(b.id==='visual')-Number(a.id==='visual'))){
   mark(id,'入境 · '+label);
   await hit('#index');await hit('[data-target='+id+']');await p.waitForSelector('[data-arrived='+id+']');
   if(id==='visual'){
     await wait(1950);mark('valley','桥畔 · 晨光与飞瀑');await choose('dawn');
   }
   await wait(id==='visual'?1950:1420);
   await hit('#back');await p.waitForSelector('#stage:not([data-world])');
 }
 mark('auto','跟随当地时间 · 夏夜');await set('2026-07-07T20:00:00+08:00');await choose('auto');await wait(880);
 mark('town','下沉入镇 · 灯火与流萤');await hit('#guide');await p.waitForFunction(()=>scrollY>=innerHeight-2);
 await wait(2200);await hit('#town-next');await wait(1450);
 assert.equal(await p.locator('#soundscape').getAttribute('aria-pressed'),'false');
 const end=Date.now()/1000;
 await cd.send('Page.stopScreencast');await p.close();
 assert.deepEqual(errors,[]);
 assert.equal(scenes.length,17);
 // 合成器只回传有更新的画面，单独记下各章实收帧与间隔，不拿视频编码帧率代替页面性能。
 const capture=scenes.map(({id,seconds},i)=>{
   const stop=scenes[i+1]?.seconds??end-frames[0].time;
   const times=frames.map(f=>f.time-frames[0].time).filter(t=>t>=seconds&&t<stop);
   assert.ok(times.length>0,id+' 未采集到画面');
   const bounds=[seconds,...times,stop];
   const maxGapMs=Math.round(Math.max(...bounds.slice(1).map((t,j)=>t-bounds[j]))*1000);
   return {id,frames:times.length,maxGapMs};
 });
 const video=encode(out,name,frames,end,scenes);
 const info={name,viewport,chrome:browser.version(),scenes,frames:frames.length,capture,video,errors};
 writeFileSync(out+'/'+name+'.json',JSON.stringify(info,null,2));
 console.log('PASS',name,scenes.length,frames.length,video.streams[0]);
}
try{
 if(process.argv[2]!=='mobile')await record(false);
 if(process.argv[2]!=='desktop')await record(true);
}finally{await browser.close();server.close()}
