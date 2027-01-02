import assert from 'node:assert/strict';
import sharp from 'sharp';
import {tracks} from '../src/components/starmap/music.ts';
import {chapters,gestures} from './fifth-visit.mjs';

// 只截取实收合成帧。另取视口作参照，动态中的月食、浮字也按同一误差门槛处理。
export async function fifthTour(v,{cd,capture,mark,info,elapsed,frames,scenes,windows}){
  const {p,phone,hit,attr,wait,set,url,ready,enter,back}=v;
  const {cd:referenceSession,center,drag,glide,reach,knock,light}=await gestures(v);
  const thumb=data=>sharp(data).resize(160,160,{fit:'fill'}).removeAlpha().raw().toBuffer();
  const references=[];
  async function still(delay=660,after=570){
    await wait(delay);
    const scene=scenes.at(-1);
    // 取独立的合成面参照，避免每章在主录制期间等待字体、压缩整幅 PNG。
    const {data}=await referenceSession.send('Page.captureScreenshot',{format:'jpeg',quality:95,fromSurface:true});
    const reference=Buffer.from(data,'base64');
    references.push({scene,reference,end:frames.length});
    await wait(after);
  }
  // 先收完合成帧和音轨，再解码比对。避免在滚动和报幕期间与页面争抢 CPU。
  async function matchFrame({scene,reference,end}){
    const target=await thumb(reference);
    let best=Infinity,match=-1;
    for(let i=Math.min(frames.length-1,end+3);i>=Math.max(end-14,0);i--){
      const at=frames[i].time-frames[0].time;
      if(at<scene.seconds)break;
      if(at>=(scenes[scenes.indexOf(scene)+1]?.seconds??Infinity))continue;
      const image=await thumb(frames[i].data);
      const difference=image.reduce((s,p,j)=>s+Math.abs(p-target[j]),0)/target.length;
      if(difference<best){match=i;best=difference}
      if(best<.8)break;
    }
    scene.error=+best.toFixed(3);
    assert.ok(best<5&&match>=0,'合成帧与视口偏差 '+JSON.stringify(scene));
    scene.frame=match;
  }
  async function music(title){
    const i=windows.length,track=tracks[i].title;
    // 十二章实录有时超过首曲时长。沿用已自动切入的曲目，按报幕实测时间切分音量窗口。
    if(!i)await hit('#radio-play');
    else await p.evaluate(({i,seconds})=>{
      // 切歌检查和点击在同一任务中完成。临近曲末直接让音频时钟换曲。
      const previous=window.cues[i-1];
      const played=(performance.timeOrigin+performance.now())/1000-previous.at;
      if(window.cues.length===i&&played<seconds-3)document.getElementById('radio-next').click();
    },{i,seconds:tracks[i-1].seconds});
    await p.waitForFunction(i=>window.cues.length>i,i);
    const cue=await p.evaluate(i=>window.cues[i],i);
    assert.ok(cue.text.includes(track),cue.text);
    const start=+(cue.at-frames[0].time).toFixed(3);
    if(i)windows.at(-1).end=start;
    await p.waitForFunction(()=>probe.music?.()>.01||probe.level()>.01);
    windows.push({start,title,track,announcement:cue.text});await wait(1480);
  }
  await p.goto(url+'#stage');await ready();await set('2027-01-01T20:16:00+08:00');
  await p.evaluate(()=>document.fonts.ready);
  if(await attr('#meteor-toggle','aria-pressed')==='true')await hit('#meteor-toggle');
  await hit('#soundscape');await hit('#soundscape');await p.waitForFunction(()=>probe.level()<.0001);
  await p.evaluate(()=>{
    const caption=document.getElementById('broadcast');
    window.cues=[];
    new MutationObserver(()=>{
      if(!caption.hidden)window.cues.push({text:caption.textContent,at:(performance.timeOrigin+performance.now())/1000});
    }).observe(caption,{childList:true});
  });
  await capture(cd);
  mark('tour-0','巡游 · 星图');
  await wait(650);await p.evaluate(()=>window.audioStart());await wait(430);
  await music('长卷巡游');
  await hit('#start-tour');await reach(0);await still();
  for(let i=1;i<chapters.length;i++){
    mark('tour-'+i,'巡游 · '+chapters[i]);
    await glide();await reach(i);
    assert.equal(await p.textContent('#tour-title'),chapters[i]);
    await still(340,480);
  }
  if(phone)await hit('#stop-tour');else await p.keyboard.press('Escape');
  await wait(620);
  mark('ribbon','缎带 · 二十四篇');
  await music('缎带与夜游');
  await hit('#atlas-button');await wait(900);await hit('#view-ribbon');await wait(1000);
  const [x,y]=await center('.silk');
  await drag([x+(phone?95:368),y],[x-(phone?125:330),y],26,17);await wait(890);
  assert.notEqual(await p.textContent('#silk-position'),'01 / 24');
  if(phone){
    await drag([x+110,y],[x-114,y],19,17);await wait(760);
  }else{
    await p.mouse.move(x,y);await p.mouse.wheel(0,434);await wait(1300);
    await p.locator('.silk-card[data-current]').hover();
  }
  await still(630,820);
  await hit('#view-wall');await wait(700);await hit('#collection-close');await wait(490);
  mark('night-map','提灯 · 夜访星图');
  await hit('#night-map');await wait(720);
  await light(0);await still(500,470);
  for(const i of [1,2,3]){await light(i);await wait(780)}
  mark('night-town','提灯 · 小镇寻猫');
  await hit('#night-switch');await wait(810);
  for(const i of [2,0,1]){await light(i);await wait(640)}
  await still(300,680);
  await hit('#stop-night');await wait(600);
  mark('ink','题字 · 字落成诗');
  await music('入境与月食');
  await enter('visual');
  info.ink=await p.locator('#detail-name .brush-letter').count()===2&&await p.locator('#verse .poem-letter').count()>3;
  assert.ok(info.ink);
  await still(260,1580);await back();await wait(720);
  mark('eclipse','月食 · 吞星与归还');
  if(phone)await knock();
  else{
    // 桌面连续叩击同一点，避免在两击之间往返查询布局而错过连击时限。
    const [mx,my]=await center('#touch-moon');
    for(let i=0;i<5;i++){if(i)await wait(82);await p.mouse.click(mx,my)}
  }
  await p.waitForSelector('#eclipse[open]',{timeout:5000});
  await still(1750,420);
  await p.waitForSelector('#eclipse',{state:'hidden'});await wait(680);
  mark('seal','集星册 · 吞星留印');
  await hit('#atlas-button');await wait(500);await hit('#view-book');
  info.seal=await p.locator('#eclipse-mark').isVisible();
  assert.ok(info.seal);await still(680,1250);await hit('#collection-close');await wait(940);
  await hit('#soundscape');
  const stop=elapsed();
  const cues=await p.evaluate(()=>window.cues);
  assert.ok(cues.length>=tracks.length);
  // 超过整张唱片时记录自然循环，三个首播窗口仍逐一检查，第三曲止于首次循环。
  info.reprises=cues.slice(tracks.length).map(({text,at},i)=>{
    const track=tracks[i%tracks.length].title;
    assert.ok(text.includes(track),text);
    return {start:+(at-frames[0].time).toFixed(3),track,announcement:text};
  });
  windows.at(-1).end=info.reprises[0]?.start??stop;
  assert.ok(windows.every(w=>w.end-w.start>=8),'三段音乐须各保留至少八秒 '+JSON.stringify(windows));
  await p.waitForFunction(()=>probe.level()<.0001);await wait(950);
  await cd.send('Page.stopScreencast');
  return async()=>{for(const ref of references)await matchFrame(ref)};
}
