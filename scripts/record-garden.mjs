// 按 Chrome 合成时间戳录制，页面实际的立体声总输出单独收录。采样脚本不使用此录制器。
import {chromium} from 'playwright';
import {once} from 'node:events';
import {mkdirSync,writeFileSync} from 'node:fs';
import {savePCM,mux} from './audio-review.mjs';
import assert from 'node:assert/strict';
import {preview} from './serve.mjs';
import {encode} from './encode-3c.mjs';
import {out,visit} from './garden-visit.mjs';
import {tracks} from '../src/components/starmap/music.ts';

const raw=out+'/capture';
mkdirSync(raw,{recursive:true});
mkdirSync(out+'/screenshots',{recursive:true});
mkdirSync('.cache',{recursive:true});
const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
async function record(phone){
  const {p,name,url,viewport,errors,ready,hit,wait,enter,back,period,festival,play,inspect,lodge,post,descend,ascend,attr}=await visit(browser,server,phone,'record');
  const cd=await p.context().newCDPSession(p);
  const frames=[],scenes=[],windows=[];
  const info={name,viewport,chrome:browser.version(),errors,scenes,windows};
  const save=()=>writeFileSync(out+'/'+name+'.json',JSON.stringify(info,null,2));
  const elapsed=()=>+(Date.now()/1000-frames[0].time).toFixed(3);
  // 取各章主体稳定后的原始合成帧，不向页面发额外截图请求。
  const still=()=>{scenes.at(-1).frame=frames.length-1};
  function mark(id,title){
    const seconds=scenes.length?elapsed():0;
    console.log(name,seconds,title);scenes.push({id,title,seconds});save();
  }
  try{
    await p.goto(url+'#stage');await ready();
    // 先用原有入口预热三首合成曲，避免同时离线合成、录音与压缩画面。
    // 冷启动和首次播放另由 verify:garden 在全新浏览器上下文验证。
    await enter('sound');
    for(const i of [1,2,0]){
      console.log(name,'预热',tracks[i].title);
      await play('[data-track="'+i+'"]');await hit('#play-track');
    }
    await hit('#soundscape');await back();
    await p.waitForFunction(()=>probe.level()<.0001);
    assert.equal(await attr('#soundscape','aria-pressed'),'false');
    await hit('#replay');
    await p.waitForSelector('#opening-sound');await p.evaluate(()=>document.fonts.ready);
    cd.on('Page.screencastFrame',({data,metadata,sessionId})=>{
      cd.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
      frames.push({time:metadata.timestamp,data:Buffer.from(data,'base64')});
    });
    await cd.send('Page.startScreencast',{format:'jpeg',quality:90,everyNthFrame:1});
    for(let i=0;!frames.length&&i<100;i++)await wait(50);
    assert.ok(frames.length);
    mark('opening','观星台 · 点星与钟声');await wait(550);
    await p.evaluate(()=>window.audioStart());await wait(500);
    await hit('#opening-sound');await wait(440);await hit('#ignite');
    await p.waitForFunction(()=>window.probe.bells===1);await wait(2600);still();
    if(await p.locator('#skip').isVisible())await hit('#skip');
    await p.waitForSelector('[data-mode=explore]');await wait(1150);
    mark('day','白日 · 金环');await period('day');await wait(2000);still();
    mark('night','夜色 · 节气题诗');await period('night');await wait(850);still();await enter('sound');await wait(950);
    for(const [i,{title,name:instrument}] of tracks.entries()){
      mark('track-'+(i+1),instrument+' · '+title);
      await play(i?'[data-track="'+i+'"]':'#play-disc');
      await p.waitForFunction(()=>probe.mix()<.16&&probe.music()>.026&&probe.level()>.01);
      const start=elapsed();await wait(5000);still();
      assert.equal(await attr('#turntable','data-playing'),'true');
      windows.push({title,start,end:elapsed()});
    }
    mark('listen','留声 · 带着星潮回到星图');await back();await wait(1250);still();
    mark('festival','中秋 · 烟花与河灯');await festival('中秋');await wait(4150);still();
    mark('telescope','望远镜 · 角宿与心宿');await inspect();await lodge('角');await wait(1120);
    await hit('#scope-stamp');await wait(700);await lodge('心');await wait(1000);
    await hit('#scope-stamp');await wait(920);still();await hit('#close-sky');
    mark('life','生活 · 长按点灯');await enter('life');await wait(500);
    await post('愿山里的每一盏灯，都有归人。');await wait(2200);still();await back();
    mark('river','穿云 · 小镇灯会');await descend();await wait(2350);still();
    mark('wall','星语墙 · 灯下重读');
    await p.locator('#wish-rack').evaluate(e=>e.scrollIntoView({block:'center',behavior:'smooth'}));
    await wait(1500);await hit('.paper-lamp');await wait(2050);still();await hit('#wall-letter button');
    await p.locator('#town-scene').evaluate(e=>e.scrollIntoView({block:'start',behavior:'smooth'}));await wait(1350);
    mark('return','乘云归来 · 静音');await ascend();await wait(1400);
    await hit('#soundscape');assert.equal(await attr('#soundscape','aria-pressed'),'false');
    await p.waitForFunction(()=>probe.level()<.0001);await wait(950);still();
    const end=Date.now()/1000;
    await cd.send('Page.stopScreencast');
    const audio=await savePCM(p,raw+'/'+name+'.webm');
    await p.close();
    info.source=audio;
    console.log(name,'原始音轨',audio);
    info.codec=audio.codec;
    info.delayMs=Math.round((audio.at-frames[0].time)*1000);
    info.duration=end-frames[0].time;info.frames=frames.length;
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
    mux(info,out,13);
    assert.deepEqual(info.capture.filter(s=>!s.frames),[]);
    assert.deepEqual(errors,[]);
    info.passed=true;
    console.log('PASS',name,info.frames,'实收帧',info.duration,'秒',scenes.length,'章');
  }finally{save();if(!p.isClosed())await p.close()}
}
try{
  const failures=[];
  for(const phone of [false,true]){
    if(process.argv.includes(phone?'--desktop':'--mobile'))continue;
    try{await record(phone)}catch(error){console.error(error);failures.push(error)}
  }
  if(failures.length)throw new AggregateError(failures,'录制未全部通过');
}finally{await browser.close();server.close()}
