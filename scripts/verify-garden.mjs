import {chromium} from 'playwright';
import {preview} from './serve.mjs';
import {once} from 'node:events';
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {festivalAt} from '../src/components/starmap/festival-date.ts';
import {terms,patterns,lodges} from '../src/components/starmap/catalog.ts';
import {verseAt} from '../src/components/starmap/verses.ts';
import {visit,out} from './garden-visit.mjs';

const cases=[['2026-02-16','除夕'],['2026-03-03','元宵'],['2026-09-25','中秋'],['2026-12-31','跨年'],['2027-02-05','除夕'],['2027-02-20','元宵']];
for(const [date,event] of cases){
 for(const [h,name] of [[17,undefined],[18,event],[23,event],[24,event],[28,event],[29,undefined]]){
   const instant=new Date(date+'T17:59:59');instant.setHours(h);
   assert.equal(festivalAt(instant),name,date+' '+h);
 }
}
for(const [i] of patterns.entries()){
 const variants=terms.map((_,j)=>verseAt(j,i));
 assert.equal(new Set(variants).size,24);
 assert.ok(variants.every(line=>line?.endsWith('。')||line?.endsWith('？')));
}
const names=JSON.parse(gunzipSync(readFileSync('dist/sky/names.bin')));
const sky=gunzipSync(readFileSync('dist/sky/hyg4.bin'));
assert.equal(names.length,3000);
names.forEach(([name,mag],i)=>assert.ok(name&&Math.abs(mag-(sky.readUInt8(6+i*6+4)/24-2))<.027));
const lines=JSON.parse(sky.toString('utf8',6+3000*6));
const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
const results=[];
async function verify(phone){
 const {p,name,url,errors,set,wait,hit,text,attr,shot,ready,enter,back,period,festival,play,post,descend,ascend,inspect,lodge,pick}=await visit(browser,server,phone);
 const report={name,errors,tracks:[],observed:[],checks:[],layout:[]};
 results.push(report);
 const pass=s=>{console.log('PASS',name,s);report.checks.push(s)};
 try{
  await p.goto(url+'#stage');await ready();
  assert.ok(await p.locator('#watch-hint').isVisible());
  assert.equal(await p.evaluate(()=>window.probe.contexts),0);
  await shot('hint');
  await p.reload();await ready();
  assert.ok(await p.locator('#watch-hint').isHidden());
  await hit('#replay');await hit('#opening-sound');await hit('#ignite');
  await p.waitForFunction(()=>window.probe.bells===1);
  await hit('#skip');await p.waitForSelector('[data-mode=explore]');
  assert.ok(await p.locator('#watch-hint').isHidden());
  pass('初见仅一次、默认关闭、点星单次钟鸣');
  for(const id of ['day','dusk','night']){
    await period(id);
    assert.ok(await p.locator('#watch-words').isVisible());
    if(id==='day')await shot('day');
  }
  const start=await text('#term');
  await set('2026-12-22T20:10:00+08:00');
  assert.notEqual(await text('#term'),start);
  assert.equal(await attr('[data-id=sound]','aria-description'),verseAt(18,5));
  await p.evaluate(()=>{
    const samples=window.samples=[];
    function tick(){
      const stage=document.querySelector('main');
      if(stage.dataset.world==='sound'){
        const opacity=+document.querySelector('#micro').style.opacity;
        if(opacity>0&&opacity<1)samples.push([opacity,+document.querySelector('#verse').style.opacity]);
        if(stage.dataset.arrived)return;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
  await enter('sound');
  const samples=await p.evaluate(()=>window.samples);
  assert.ok(samples.length&&samples.every(([a,b])=>Math.abs(a-b)<.001),JSON.stringify(samples));
  report.synchronousFrames=samples.length;
  pass('四态回应、节气换诗与场景同帧');
  for(let i=0;i<3;i++){
    await play(i?'[data-track="'+i+'"]':'#play-disc');
    console.log('playing',i,await p.evaluate(()=>[probe.contexts,probe.mix(),probe.level()]));
    await p.waitForFunction(()=>window.probe.mix()<.16&&window.probe.music()>.026&&window.probe.level()>.026);
    await wait(1100);
    const state=await p.evaluate(()=>({
      elapsed:document.querySelector('#elapsed').textContent,
      progress:parseFloat(getComputedStyle(document.querySelector('#turntable .needle')).strokeDashoffset),
      title:document.querySelector('#track-title').textContent,
      music:window.probe.music(),level:window.probe.level(),mix:window.probe.mix()
    }));
    console.log('audio',i,state);
    assert.ok(state.progress<100&&state.progress>0);
    assert.ok(Math.abs(state.mix-.14)<.001&&state.music>0&&state.level>0);
    assert.equal(await attr('[data-track="'+i+'"]','aria-pressed'),'true');
    report.tracks.push(state);
    if(i===1)await shot('sound');
    await hit('#play-track');
    const time=await text('#elapsed');await wait(1200);
    assert.equal(await text('#elapsed'),time);
    state.restored=await p.evaluate(()=>window.probe.mix());
    assert.ok(state.restored>.95);
  }
  await play('#play-track');await back();
  assert.ok(await p.evaluate(()=>window.probe.mix()<.16));
  await hit('#soundscape');await p.waitForFunction(()=>window.probe.level()<.0001);
  pass('三曲输出、唱片点击、进度暂停、跨境混音与恢复');
  await festival('中秋');
  assert.equal(await attr('#stage','data-festival'),'中秋');
  assert.ok((await text('#watch-words small')).includes('中秋'));
  await wait(480);await shot('festival');
  await festival('auto');assert.equal(await attr('#stage','data-festival'),null);
  for(const [date,event] of cases){
    await set(date+'T18:00:00+08:00');assert.equal(await attr('#stage','data-festival'),event);
  }
  await set('2027-02-06T05:00:00+08:00');assert.equal(await attr('#stage','data-festival'),null);
  await set('2026-09-23T20:16:00+08:00');
  pass('四节自动灯会、模拟与退出');
  await inspect();await lodge('角');await pick();
  assert.ok((await text('#magnitude')).includes('视星等'));
  await lodge('角');await shot('telescope');
  for(const s of lodges){
    await lodge(s);
    const i=lines[s][0][0];
    assert.equal(await text('#scope-name'),names[i][0]);
    assert.ok((await text('#magnitude')).includes(names[i][1].toFixed(2)));
    await hit('#scope-stamp');
    assert.ok(await p.locator('#scope-stamp').isDisabled());
    report.observed.push(names[i][0]);
  }
  assert.equal(await text('#scope-count'),'28 / 28');
  await hit('#close-sky');await p.reload();await ready();await hit('#atlas-button');
  assert.equal(await p.locator('.mansion-group .observed').count(),28);
  await hit('[data-group=east]');assert.equal(await p.locator('#mansion-leaf .observed').count(),7);
  await hit('#collection-close');pass('望远镜、星等、28 宿打卡与刷新图鉴');
  await enter('life');
  const line='愿山里的每一盏灯，都有归人。';
  await post('留在自己的窗边',false);
  assert.equal(await p.locator('.paper-lamp').count(),0);
  await post(line);
  const lamps=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('observatory:lamps:v1:life')));
  assert.deepEqual((await lamps()).map(l=>l.wall===true),[true,false]);
  assert.equal(await p.locator('.paper-lamp').count(),1);
  await back();
  await descend();await p.locator('#wish-rack').evaluate(e=>e.scrollIntoView({block:'center'}));
  await hit('.paper-lamp');assert.equal(await text('#wall-letter p'),line);
  await shot('wall');await hit('#wall-letter button');
  await p.waitForFunction(()=>!document.querySelector('#wall-letter p').textContent);
  await ascend();await enter('life');await hit('.wish-star:first-child');
  await hit('.wall-toggle input >> nth=0');
  assert.equal(await p.locator('.paper-lamp').count(),0);
  assert.ok((await lamps()).every(l=>!l.wall));
  await hit('#wish-close');await back();
  await p.reload();await ready();
  assert.equal(await p.locator('.paper-lamp').count(),0);
  assert.equal((await lamps()).length,2);
  pass('默认私藏、长按上墙、灯笼重读、取下与穿云往返');
  await p.emulateMedia({reducedMotion:'reduce'});await period('dawn');await enter('sound');
  assert.ok(await p.locator('#passage').isHidden());
  for(const [width,height] of [[320,568],[360,640],[375,667],[390,844],[412,915],[667,375],[844,390],[768,1024],[1280,720],[1440,900]]){
    await p.setViewportSize({width,height});await wait(230);
    const bad=await p.evaluate(()=>{
      const hidden=[];
      for(const button of document.querySelectorAll('header button,#play-disc,.player-strip button,.pin,#back')){
        const r=button.getBoundingClientRect();if(!r.width)continue;
        if(r.x<0||r.y<0||r.right>innerWidth+.5||r.bottom>innerHeight||!button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))hidden.push([button.id||button.textContent,r.x,r.y]);
      }
      return hidden;
    });
    report.layout.push({width,height,bad});
    if(width<=375&&!bad.length){
      await play('#play-track');
      await hit('#play-track');
      assert.equal(await attr('#turntable','data-playing'),'false');
      if(width===320)await shot('compact');
    }
  }
  assert.deepEqual(report.layout.filter(row=>row.bad.length),[]);
  await hit('#soundscape');await back();await festival('元宵');await wait(300);
  const hash=()=>p.locator('#festival-sky').evaluate(el=>el.toDataURL());
  const image=await hash();await wait(280);assert.ok(image.length>1000&&image===await hash());
  await descend();assert.ok(await p.locator('#cloud-crossing').isHidden());await ascend();
  assert.deepEqual(errors,[]);pass('十档视口、小屏播放实点与减弱动态直达');
 }catch(e){await shot('error').catch(()=>{});throw e}
 finally{
  writeFileSync(out+'/acceptance/garden.json',JSON.stringify(results,null,2));
  await p.close();
 }
}
try{
 if(!process.argv.includes('--mobile'))await verify(false);
 if(!process.argv.includes('--desktop'))await verify(true);
}finally{await browser.close();server.close()}
