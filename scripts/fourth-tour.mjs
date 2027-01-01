// 复用批三的浏览器合成帧、原声总线与逐章校验。录制只发生在正式帧率窗口之外。
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {controls} from './third-visit.mjs';
import {calendar} from './local-calendar.mjs';
import {tracks} from '../src/components/starmap/music.ts';

export async function fourthTour(v,{cd,capture,mark,info,elapsed,frames,scenes,windows}){
  const {p,url,hit,wait,ready,phone,attr,set,back}=v;
  const {command,waitFor}=controls(v,true);
  const ctx=p.context(),key=k=>p.keyboard.press(k);
  const thumb=data=>sharp(data).resize(146,146,{fit:'fill'}).removeAlpha().raw().toBuffer();
  // 只从真实合成帧选图。静态场景还要比对当时视口，防止保留上一页的残帧。
  async function still(tab=p){
    await wait(1000);
    const target=await thumb(await tab.screenshot({scale:'css'}));
    const scene=scenes.at(-1);
    for(let n=0;n<5;n++){
      const i=frames.length-1;
      const actual=await thumb(frames[i].data);
      scene.error=+(actual.reduce((a,v,k)=>a+Math.abs(v-target[k]),0)/target.length).toFixed(3);
      if(scene.error<5&&frames[i].time-frames[0].time>=scene.seconds){
        scene.frame=i;await wait(920);return;
      }
      await wait(300);
    }
    throw Error('留影与合成帧不符 '+JSON.stringify(scene));
  }
  const tabTo=async selector=>{
    for(let i=0;i<45;i++){
      if(await p.evaluate(s=>document.activeElement.matches(s),selector))return;
      await key('Tab');await wait(80);
    }
    throw Error('键盘未到达 '+selector);
  };
  const evening='2027-01-01T20:16:00+08:00';
  await p.goto(url+'#stage');await ready();await set(evening);
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await hit('#soundscape');await hit('#soundscape');await p.waitForFunction(()=>probe.level()<.0001);
  await capture(cd);
  mark('gate','星门 · 肺免疫图谱');
  await wait(600);await p.evaluate(()=>window.audioStart());await wait(420);
  const music=async title=>{
    if(windows.length)windows.at(-1).end=elapsed();
    await hit(windows.length?'#radio-next':'#radio-play');await waitFor('#broadcast');
    const track=tracks[windows.length].title;
    assert.ok((await p.innerText('#broadcast')).includes(track));
    await p.waitForFunction(()=>probe.music?.()>.01||probe.level()>.01);
    windows.push({start:elapsed(),title,track});await wait(1200);
  };
  await music('星门与题字');
  await command('星门');await waitFor('#station:focus');await wait(780);
  await key('Tab');await wait(400);await key('Enter');await waitFor('#gate-confirm[open]');
  const atlas='https://2427272221.github.io/lung-immune-atlas/';
  assert.equal(await attr('#depart-link','href'),atlas);assert.equal(await p.innerText('#gate-confirm small'),atlas);
  await key('Tab');await waitFor('#depart-link:focus');await still();
  await ctx.route(atlas,route=>route.fulfill({contentType:'text/html',body:'<title>核对新标签地址</title>'}));
  const tab=p.waitForEvent('popup');await key('Enter');const external=await tab;
  await external.waitForLoadState();assert.equal(external.url(),atlas);
  info.gate={url:external.url(),isolated:await external.evaluate(()=>!window.opener),intercepted:true};
  assert.ok(info.gate.isolated);await external.close();await p.bringToFront();await wait(650);
  mark('bilingual','中英题字 · 冬至八境');
  await key('Control+Home');await p.waitForFunction(()=>scrollY===0);await wait(450);
  await hit('#index');await wait(840);await hit('#poetry');await wait(500);
  await key('Home');await wait(430);await key('ArrowDown');await wait(430);await key('ArrowDown');
  await waitFor('[data-target=research]:focus');await still();
  mark('keyboard','键盘巡游 · 循光入境');
  await key('Enter');await waitFor('[data-arrived=research]');await wait(780);
  await key('ArrowRight');await wait(420);await key('ArrowUp');await tabTo('#open-notes');
  assert.equal(await p.innerText('#detail-name'),'Inquiry');await still();
  // 将切歌放到键盘巡游结束后，保持 Enter 仍由手记入口接收。
  mark('research','研究 · 视星等与二十八宿');
  await waitFor('#open-notes:focus');await key('Enter');await waitFor('#sky-notes[open]');await still();
  if(phone){await p.locator('.houses').scrollIntoViewIfNeeded();await wait(1300)}
  await key('Escape');await wait(400);await key('Escape');await waitFor('#stage:not([data-world])');
  await key('Alt+l');await wait(550);
  await music('星表与过境');
  mark('far','远方 · 上海过境与流星雨');
  await command('远方');await waitFor('[data-arrived=far]');await wait(700);
  await hit('#open-notes');await waitFor('#passes');await still();
  await p.locator('#showers').scrollIntoViewIfNeeded();await wait(2000);await hit('#close-notes');await back();
  await music('全文检索与离线观星');
  mark('search','全文检索 · 由正文寻星');
  await command('散点如星',false);await wait(750);await p.fill('#query','单细胞 相遇');await wait(980);
  await p.fill('#query','微环境图谱');await still();
  const article=new URL(await attr('#matches [aria-selected=true]','href'),url).href;
  assert.equal(article,url+'research/constellations/');
  await cd.send('Page.stopScreencast');await key('Escape');
  const reader=await ctx.newPage();
  reader.on('pageerror',e=>info.errors.push(e.message));
  await calendar(reader,evening);
  await reader.goto(article);await reader.evaluate(()=>document.fonts.ready);
  await reader.locator('.prose img').first().evaluate(img=>img.decode());
  const second=await ctx.newCDPSession(reader);await capture(second);await wait(1350);
  mark('offline','断网重开 · 离线星图');
  // Chrome 跨页时也会应用录屏会话的网络设置。两个会话保持断网，保留原生离线事件。
  await second.send('Network.enable');
  await ctx.setOffline(true);
  await second.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  const map=await reader.goto(url+'#stage');assert.ok(map.fromServiceWorker());
  await reader.waitForSelector('#offline');await reader.waitForFunction(()=>document.querySelector('#seed').hidden);
  info.offline=await reader.evaluate(()=>!navigator.onLine);assert.ok(info.offline);await still(reader);
  mark('cached','断网重读 · 已访图文');
  await reader.keyboard.press('Control+k');await reader.fill('#query','微环境图谱');await wait(980);
  const cached=reader.waitForResponse(r=>r.url()===article&&r.request().isNavigationRequest());
  await reader.keyboard.press('Enter');await reader.waitForURL(article);
  info.cached=(await cached).fromServiceWorker();assert.ok(info.cached);
  await reader.waitForSelector('#offline');assert.equal(await reader.evaluate(()=>navigator.onLine),false);
  await reader.locator('.prose img').first().evaluate(img=>img.decode());
  assert.match(await reader.innerText('.prose'),/微环境图谱/);
  await still(reader);await reader.evaluate(()=>scrollBy({top:innerHeight*.42,behavior:'smooth'}));await wait(1000);
  windows.at(-1).end=elapsed();
  await p.evaluate(()=>document.getElementById('soundscape').click());
  await p.waitForFunction(()=>probe.level()<.0001);await wait(1120);
  await second.send('Page.stopScreencast');await second.detach();await reader.close();await ctx.setOffline(false);
}
