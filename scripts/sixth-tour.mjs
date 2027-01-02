import assert from 'node:assert/strict';
import {ids} from '../src/components/starmap/catalog.ts';
import {hold,date,waitForTour} from './sixth-visit.mjs';
import {referencesFor} from './record-references.mjs';

// 实录一条连续时间线。只推进当地民用日期来展示月份，保留页面时钟、音频、交互与镜头原速。
export async function sixthTour(v,{cd,capture,mark,info,elapsed,frames,scenes,windows}){
  const {p,phone,hit,attr,wait,set,url,ready,enter,back,ascend,descend}=v;
  const referenceSession=await p.context().newCDPSession(p);
  const {still,match}=referencesFor({referenceSession,frames,scenes,wait});
  const see=selector=>p.waitForSelector(selector,{state:'attached',timeout:15000});
  const span=title=>{
    const start=elapsed();
    return ()=>windows.push({title,start,end:elapsed()});
  };
  await p.goto(url);await ready();await p.evaluate(()=>document.fonts.ready);
  await set(date(3));await capture(cd);
  mark('entry','入园 · 听一夜星声');
  await still(640,650);
  await hit('#enter-sound');await p.waitForFunction(()=>!!window.audioStart);
  await p.evaluate(()=>window.audioStart());await wait(2930);
  if(await p.isVisible('#skip'))await hit('#skip');
  await see('[data-mode=explore]');await wait(1200);
  if(await attr('#meteor-toggle','aria-pressed')==='true')await hit('#meteor-toggle');
  mark('charge','蓄势 · 星潮回响');
  const chargeEnd=span('星尘聚拢与松手钟声');
  const release=await hold(v);await see('[data-charge=gather]');await wait(1810);
  await release();await see('[data-charge=burst]');
  await still(240,1840);assert.match(await p.textContent('#watch-words'),/星潮/);chargeEnd();
  mark('decode','解码 · 从星宿到题名');
  if(!phone){
    await p.mouse.move(120,160);
    for(const id of ['visual','life']){
      const r=await p.locator('.label[data-id='+id+']').boundingBox();
      await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await wait(730);
    }
  }
  await hit('#index');await wait(550);
  // 解码字形仅存在几百毫秒，点击前开始逐帧观察，避免选择器退避轮询错过整段动画。
  await Promise.all([
    p.waitForFunction(()=>!!document.querySelector('#detail-name .cipher'),null,{polling:'raf',timeout:15000}),
    hit('[data-target=life]'),
  ]);
  await still(67,1270);await see('[data-arrived=life]');
  if(!phone){await p.locator('[data-chart=life] .folio-label').hover();await wait(700)}
  await wait(740);await back();
  mark('still','静夜 · 流星、猫与灯');
  await see('#still-night[data-step="4"]');await still(870,1020);
  await hit('#atlas-button');await wait(560);await hit('#view-book');
  assert.ok(await p.isVisible('#still-mark'));await wait(1500);await hit('#collection-close');await wait(530);
  mark('cruise','守夜人电台 · 八境缓行');
  const tourEnd=span('八境电台与声景交叉淡化');
  await hit('#auto-tour');info.worlds=[];
  for(const id of ids){
    await waitForTour(p,id);await wait(1260);info.worlds.push(id);
    assert.equal(await attr('#stage','data-world'),id);
    if(id==='research')await still(380,460);
  }
  await see('main:not([data-cruise])');tourEnd();await wait(880);
  mark('plum','三月 · 小镇梅枝');
  const gardenEnd=span('四季与画质');
  await descend();await still(920,1250);
  mark('lotus','六月 · 水面风荷');
  await set(date(6));await still(850,1470);
  mark('osmanthus','十月 · 视觉境桂花');
  await set(date(10));await ascend();await wait(560);await enter('visual');await still(770,1200);
  mark('pine','一月 · 山谷松雪');
  await set(date(1));await still(910,1580);await back();await wait(550);
  mark('quality','画质 · 轻盈、均衡与精细');
  info.resolution=[];
  for(const level of ['轻盈','精细','均衡']){
    await hit('#definition');await wait(510);
    await hit('[data-quality="'+level+'"]');
    if(level==='精细')await still(530,620);else await wait(830);
    await hit('#definition-close');await wait(1030);
    info.resolution.push(await p.evaluate(()=>document.getElementById('sky').width));
  }
  assert.equal(new Set(info.resolution).size,3);gardenEnd();await hit('#soundscape');
  await p.waitForFunction(()=>probe.level()<.0001);await wait(980);
  await cd.send('Page.stopScreencast');
  return match;
}
