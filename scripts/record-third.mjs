// 按 Chrome 合成时间戳录制，页面实际的立体声总输出单独收录。采样脚本不使用此录制器。
import {chromium} from 'playwright';
import {once} from 'node:events';
import {mkdirSync,writeFileSync} from 'node:fs';
import {savePCM,mux} from './audio-review.mjs';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {preview} from './serve.mjs';
import {encode} from './encode-3c.mjs';
import {visit} from './garden-visit.mjs';
import {tracks} from '../src/components/starmap/music.ts';

import {controls,dest} from './third-visit.mjs';
import {fourthTour} from './fourth-tour.mjs';
import {fifthTour} from './fifth-tour.mjs';
const sixth=process.argv.includes('--sixth');
const fifth=process.argv.includes('--fifth');
const fourth=process.argv.includes('--fourth');
const out=sixth?(process.env.SIXTH_CAPTURE||'artifacts/batch6/local'):fifth?(process.env.FIFTH_CAPTURE||'artifacts/batch5/local'):fourth?(process.env.FOURTH_CAPTURE||'artifacts/batch4/local'):dest;
const raw=out+'/capture';
mkdirSync(raw,{recursive:true});
mkdirSync(out+'/screenshots',{recursive:true});
mkdirSync('.cache',{recursive:true});

const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
async function record(phone){
  const v=await visit(browser,server,phone,'record');
  const {p,name,url,viewport,errors,ready,hit,wait,enter,back,period,post,attr,set}=v;
  const {command,draw,mine,remove,waitFor}=controls(v,true);
  const cd=await p.context().newCDPSession(p),frames=[],scenes=[],windows=[];
  const info={name,viewport,chrome:browser.version(),errors,scenes,windows};
  const save=()=>writeFileSync(out+'/'+name+'.json',JSON.stringify(info,null,2));
  const elapsed=()=>+(Date.now()/1000-frames[0].time).toFixed(3);
  const still=()=>{scenes.at(-1).frame=frames.length-1};
  function mark(id,title){
    const seconds=scenes.length?elapsed():0;
    console.log(name,seconds,title);scenes.push({id,title,seconds});save();
  }
  // 阅读和迷路两页在第二个本地标签中展示，首个标签的实时总线一直在录音。
  async function capture(session){
    session.on('Page.screencastFrame',({data,metadata,sessionId})=>{
      session.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
      frames.push({time:metadata.timestamp,data:Buffer.from(data,'base64')});
    });
    const count=frames.length;
    await session.send('Page.startScreencast',{format:'jpeg',quality:90,everyNthFrame:1});
    for(let i=0;frames.length===count&&i<200;i++)await wait(50);
    assert.ok(frames.length>count);
  }
  let matchFrames;
  try{
    if(sixth){
      const {sixthTour}=await import('./sixth-tour.mjs');
      matchFrames=await sixthTour(v,{cd,capture,mark,info,elapsed,frames,scenes,windows});
    }else if(fifth){
      matchFrames=await fifthTour(v,{cd,capture,mark,info,elapsed,frames,scenes,windows});
    }else if(fourth){
      await fourthTour(v,{cd,capture,mark,info,elapsed,frames,scenes,windows});
    }else{
    await p.goto(url+'#stage');await ready();await set('2027-01-01T20:16:00+08:00');await period('night');
    if(await attr('#meteor-toggle','aria-pressed')==='true')await hit('#meteor-toggle');
    await hit('#soundscape');await hit('#soundscape');await p.waitForFunction(()=>probe.level()<.0001);
    await hit('#replay');await waitFor('#opening-sound');await capture(cd);
    mark('opening','点星 · 粒子签名');await wait(600);
    await p.evaluate(()=>window.audioStart());await wait(400);await hit('#opening-sound');await wait(500);await hit('#ignite');
    await waitFor('#gold-dust[data-phase=hold]');await wait(360);still();
    await p.waitForSelector('#gold-dust[data-phase=scatter]',{state:'attached'});await wait(1500);
    if(await p.locator('#skip').isVisible())await hit('#skip');
    await waitFor('[data-mode=explore]');await wait(1000);
    mark('constellation','连星 · 渡月舟');await draw();await wait(740);
    await hit('#own-list button:first-child');await wait(550);await hit('#own-list button:first-child');await wait(460);
    await hit('#own-list button:nth-child(2)');await wait(850);still();
    const file=p.waitForEvent('download');await hit('#own-save');
    await (await file).saveAs(out+'/'+name+'-constellation.png');await wait(760);
    await hit('#own-close');await hit('#collection-close');await wait(1400);await mine();await remove();await wait(680);
    mark('radio','守夜人电台 · 三曲报幕');
    for(const [i,{title}] of tracks.entries()){
      await hit(i?'#radio-next':'#radio-play');
      await p.waitForSelector('#turntable[data-playing=true]',{state:'attached',timeout:180000});
      await waitFor('#broadcast');assert.ok((await p.locator('#broadcast').innerText()).includes(title));
      const start=elapsed();
      if(i===0)await enter('sound');
      if(i===1){await wait(1200);still();await back()}
      if(i===2)await enter('text');
      await p.waitForSelector('#broadcast',{state:'hidden'});
      await wait(1350);
      windows.push({title,start,end:elapsed()});save();
    }
    await hit('#radio-play');await wait(700);await hit('#radio-play');await wait(900);
    mark('meteor','流星雨模拟 · 点灯入册');await hit('#meteor-toggle');await wait(1850);still();
    await post('愿海上每一盏灯都有归船。',false);await wait(1950);await back();
    await hit('#atlas-button');await hit('#view-book');await p.locator('#album-lamps').scrollIntoViewIfNeeded();await wait(1900);
    assert.match(await p.locator('#album-lamps').innerText(),/流星/);await hit('#collection-close');await hit('#meteor-toggle');
    mark('command','命令面板 · 找一颗星');
    await command('不存在的星',false);await wait(850);await p.locator('#query').fill('星');await wait(500);
    await p.keyboard.press('ArrowDown');await wait(450);still();await wait(800);
    await p.locator('#query').fill('星门');await wait(500);
    // 驿站滚动到位后可能一直是同一帧，必须在触发跳转之前立章。
    assert.equal(await attr('#matches [aria-selected=true]','data-tool'),'gates');
    mark('gates','小镇驿站 · 跨站星门');
    if(phone)await hit('#matches [aria-selected=true]');else await p.keyboard.press('Enter');
    await waitFor('#station:focus');await wait(240);
    if(phone)await p.keyboard.press('Tab');else await p.locator('.portal').first().hover();
    await wait(1250);
    // 静态页的最后一次合成回调可能仍是命令面板。用当前视口核对原始帧，
    // 截图仅作参照，不将其或任何补帧塞进录屏。
    const thumbnail=data=>sharp(data).resize(156,156,{fit:'fill'}).removeAlpha().raw().toBuffer();
    const target=await thumbnail(await p.screenshot({scale:'css'}));
    const delta=async i=>{
      const frame=await thumbnail(frames[i].data);
      return frame.reduce((sum,x,j)=>sum+Math.abs(x-target[j]),0)/target.length;
    };
    let gate=frames.length-1;
    if(await delta(gate)>5){
      await p.keyboard.press('Tab');await wait(450);
      gate=frames.length-1;
    }
    info.gateDifference=await delta(gate);
    assert.ok(info.gateDifference<=5,'驿站合成帧与当前视口不符 '+info.gateDifference);
    scenes.at(-1).frame=gate;
    await wait(620);
    await p.locator('.portal').first().click();await wait(1250);await hit('#stay');
    await p.locator('.portal').nth(1).click();await wait(1250);await hit('#stay');await wait(640);
    await command('橘子',false);await wait(650);
    const article=await attr('#matches [aria-selected=true]','href');
    await cd.send('Page.stopScreencast');
    await p.keyboard.press('Escape');
    const reader=await p.context().newPage();
    reader.on('pageerror',e=>errors.push(e.message));
    await reader.goto(new URL(article,url).href);await reader.evaluate(()=>document.fonts.ready);
    const second=await reader.context().newCDPSession(reader);
    const press=q=>phone?reader.locator(q).tap():reader.locator(q).click();
    mark('reading','宣纸阅读 · 六点的橘子');await capture(second);
    await wait(950);await press('#read-mode');await wait(680);
    await press('[data-size="0"]');await wait(670);await press('[data-size="2"]');await wait(1000);still();
    await reader.evaluate(()=>scrollBy({top:innerHeight*.59,behavior:'smooth'}));await wait(1750);
    mark('lost','迷路星图 · 404');
    const response=await reader.goto(url+'stars/lost/');assert.equal(response.status(),404);
    await reader.evaluate(()=>document.fonts.ready);await wait(1800);still();
    await p.evaluate(()=>document.getElementById('soundscape').click());await p.waitForFunction(()=>probe.level()<.0001);await wait(950);
    await second.send('Page.stopScreencast');await reader.close();
    }
    const end=Date.now()/1000;

    const audio=await savePCM(p,raw+'/'+name+'.webm');
    await p.close();
    info.source=audio;
    console.log(name,'原始音轨',audio);
    info.codec=audio.codec;
    info.delayMs=Math.round((audio.at-frames[0].time)*1000);
    info.duration=end-frames[0].time;info.frames=frames.length;
    if(matchFrames)await matchFrames();
    info.capture=scenes.map(({id,seconds,frame},i)=>{
      const stop=scenes[i+1]?.seconds??info.duration;
      const screenshot='screenshots/'+name+'-'+String(i+1).padStart(2,'0')+'-'+id+'.jpg';
      const at=frames[frame].time-frames[0].time;
      assert.ok(at>=seconds&&at<stop,id+' 截图不在本章');
      writeFileSync(out+'/'+screenshot,frames[frame].data);
      const times=frames.map(f=>f.time-frames[0].time).filter(t=>t>=seconds&&t<stop);
      const bounds=[seconds,...times,stop];
      return {id,screenshot,at,frames:times.length,maxGapMs:Math.round(1000*Math.max(...bounds.slice(1).map((t,j)=>t-bounds[j])))};
    });
    save();
    encode(raw,name,frames,end,scenes);frames.length=0;
    mux(info,out,sixth?10:fifth?18:8);
    assert.deepEqual(info.capture.filter(s=>!s.frames),[]);
    assert.deepEqual(errors,[]);
    info.passed=true;
    console.log('PASS',name,info.frames,'实收帧',info.duration,'秒',scenes.length,'章');
  }catch(e){await p.screenshot({path:out+'/'+name+'-error.png'}).catch(()=>{});throw e}finally{save();if(!p.isClosed())await p.close()}
}
try{
  const failures=[];
  for(const phone of [false,true]){
    if(process.argv.includes(phone?'--desktop':'--mobile'))continue;
    try{await record(phone)}catch(error){console.error(error);failures.push(error)}
  }
  if(failures.length)throw new AggregateError(failures,'录制未全部通过');
}finally{await browser.close();server.close()}
