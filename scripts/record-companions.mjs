// 录制前通过真实页面操作积累月度记录。只模拟日历，停留、动作和导出均用真实时间。
import {chromium} from 'playwright';
import {once} from 'node:events';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {patterns} from '../src/components/starmap/catalog.ts';
import {preview} from './serve.mjs';
import {calendar} from './local-calendar.mjs';
import {encode} from './encode-3c.mjs';

const out='artifacts/3c-companions';
mkdirSync(out,{recursive:true});
mkdirSync('.cache',{recursive:true});
const server=preview(0);
await once(server,'listening');
const site='http://127.0.0.1:'+server.address().port+'/observatory/#stage';
const browser=await chromium.launch({channel:'chrome',args:['--disable-renderer-backgrounding','--disable-background-timer-throttling']});
async function record(phone){
  const name=phone?'mobile':'desktop';
  const viewport=phone?{width:390,height:844}:{width:1440,height:900};
  const p=await browser.newPage({viewport,hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?2:1,
    reducedMotion:'reduce',timezoneId:'Asia/Shanghai'});
  p.setDefaultTimeout(90000);
  const cd=await p.context().newCDPSession(p);
  const wait=ms=>p.waitForTimeout(ms);
  const hit=q=>phone?p.locator(q).tap():p.locator(q).click();
  const read=q=>p.locator(q).textContent();
  const errors=[],scenes=[],frames=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
  const set=await calendar(p,'2026-01-06T12:00:00+08:00');
  const time=date=>set('2026-'+date+':00+08:00');
  async function ready(){
    await p.waitForFunction(()=>document.querySelector('#seed').hidden);
    assert.equal(await p.locator('#soundscape').getAttribute('aria-pressed'),'false');
    assert.equal(await read('#signature'),'pub.kk');
    assert.equal(await p.locator('.town-fire,.timeline,.debug,#debug,[data-debug]').count(),0);
  }
  const light=async line=>{
    await p.locator('#light-lamp').press('Enter');
    await p.locator('#wish-line').fill(line);
    await hit('#wish-send');
  };
  const back=async()=>{await hit('#back');await p.waitForSelector('#stage:not([data-world])')};
  await p.goto(site);await ready();
  const wishes=['春信来时，记得开窗。','留一盏灯，照着归途。','风过竹林。','山外有山。','草木深深。','听雨。','小舟过桥。','愿远方也有好风。'];
  for(const [i,{id}] of patterns.entries()){
    await time('0'+(1+Math.floor(i*.75))+'-12T15:00');
    await hit('#index');await hit('[data-target='+id+']');
    await p.waitForSelector('[data-arrived='+id+']');
    await light(wishes[i]);
    if(id==='far'){
      console.log(name,'远方前台停留 62 秒');
      await wait(62000);
    }
    await back();
  }
  await time('06-21T14:00');
  await hit('#atlas-button');await hit('#season-door');
  assert.equal(await read('#day-name'),'夏至');await hit('#stamp-today');await hit('#collection-close');
  const past=await p.evaluate(()=>JSON.parse(localStorage.getItem('observatory:visit:v1')));
  assert.ok(past.places.far>=60000);
  await time('07-07T06:30');await p.emulateMedia({reducedMotion:'no-preference'});
  await p.reload();await ready();
  assert.equal(await read('#watch-words span'),'上次你在远方停了很久。');
  cd.on('Page.screencastFrame',({data,metadata,sessionId})=>{
    cd.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
    frames.push({time:metadata.timestamp,data:Buffer.from(data,'base64')});
  });
  await cd.send('Page.startScreencast',{format:'jpeg',quality:96,everyNthFrame:1});
  await wait(480);
  for(let i=0;!frames.length&&i<100;i++)await wait(50);
  const elapsed=()=>+(Date.now()/1000-frames[0].time).toFixed(2);
  const mark=async(id,title,ms,details='',seconds=scenes.length?elapsed():0)=>{
    assert.ok(frames.length);
    console.log(name,seconds,title);
    await wait(ms);
    const index=frames.length-1;
    const stillSeconds=+(frames[index].time-frames[0].time).toFixed(3);
    scenes.push({id,title,seconds,details,index,stillSeconds});
  };
  await mark('return','回访 · 远方',2550);
  for(const [hour,id,title] of [['06','sweep','清晨扫阶'],['14','read','午后读书'],['18','tea','傍晚煮茶'],['21','lantern','夜里提灯望星'],['23','sleep','深夜打盹']]){
    await time('07-07T'+hour+':30');
    await hit('#keeper');await wait(210);
    assert.equal(await p.locator('#keeper').getAttribute('data-shift'),id);
    if(id==='lantern'){
      await wait(2350);await hit('#keeper');await wait(250);
      assert.equal(await read('#watch-words span'),'灯芯剪短一分，夜色便深了一寸。');
    }
    await mark(id,hour+' 时 · '+title,id==='lantern'?4350:3650,await read('#watch-words'));
    if(id==='read'){
      // 同一时段的第三句是节气。给翻页动画留足时间。
      await hit('#keeper');await wait(2600);await hit('#keeper');await wait(250);
      assert.ok((await read('#watch-words span')).includes('小暑'));
      await mark('term','小暑 · 节气小语',3600,await read('#watch-words'));
    }
  }
  await hit('#guide');await p.waitForFunction(()=>scrollY>=innerHeight-2);
  const layer='#town-scene .summer-town';
  await p.waitForSelector(layer+' .fireflies i');
  await mark('summer','七月小镇 · 屋檐猫与萤火',1550);
  const fly=p.locator(layer+' .fireflies i').nth(3);
  const [x,y]=await fly.evaluate(n=>{const b=n.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]});
  if(phone)await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  else await p.mouse.move(x,y);
  await mark('scatter','靠近流萤 · 猫伸懒腰',1140);
  if(phone)await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  else await p.mouse.move(x+65,y+42,{steps:18});
  // 章节从起跳前开始，静帧选在猫落到另一边之后。
  await p.waitForFunction(layer=>{
    const a=document.querySelector(layer+' .cat-route').getAnimations()[0];
    return a&&a.currentTime%27000>=7300;
  },layer);
  const leap=elapsed();
  await p.waitForFunction(layer=>{
    const n=document.querySelector(layer+' .cat-route');
    return parseFloat(getComputedStyle(n).getPropertyValue('--x0'))>0&&n.getBoundingClientRect().x<n.offsetWidth*.23;
  },layer);
  await wait(640);await mark('roof','换一处屋脊',1600,'',leap);
  await hit('.to-map');await p.waitForFunction(()=>scrollY===0);
  await time('07-31T21:10');await wait(790);
  await hit('#time-star');await wait(540);
  const write=elapsed();
  await p.locator('#capsule-line').fill('下一个月末，记得抬头看一看。');
  await hit('#bury input[value="6"]');await wait(1100);
  await hit('#bury input[value="12"]');await wait(1100);
  await hit('#bury input[value="1"]');await mark('write','七月三十一日 · 写信选期',1850,'',write);
  const bury=elapsed();
  await hit('#bury-send');await wait(1380);
  assert.equal(await read('#time-star span'),'已寄存');
  await mark('buried','埋进暗星',1520,'',bury);
  await time('08-31T21:10');await wait(410);
  assert.equal(await read('#time-star span'),'有信可拆');
  await mark('due','八月三十一日 · 暗星亮起',1880);
  await hit('#time-star');await mark('letter','到期来信',1530);
  const unseal=elapsed();
  await hit('.unseal');await wait(380);
  assert.equal(await read('#capsule-list p'),'下一个月末，记得抬头看一看。');
  await mark('opened','亲手拆信',2400,'',unseal);
  await hit('#capsule-close');
  await time('12-22T18:20');
  await hit('#atlas-button');await wait(740);await hit('#view-book');
  await mark('album','集星册 · 来访足迹',2100);
  await hit('#book-seasons');await wait(740);await hit('#stamp-today');await mark('stamp','冬至打卡',1520);
  await hit('#wall-back');await wait(710);await hit('#book-years');
  assert.equal(await read('#year-summary'),'2026 年 · 点灯 8　打卡 2　盖印 1');
  await mark('ring','年轮星环 · 十二月',1960);
  await hit('#year-months button:nth-child(6)');await mark('month','六月 · 点灯、打卡与盖印',1700);
  await hit('#share-year');await p.waitForSelector('#save-png[href]');await wait(380);
  await mark('share','年终分享卡 · pub.kk',2200);
  const download=p.waitForEvent('download');await hit('#save-png');
  const file=await download;await file.saveAs(join(out,name+'-year.png'));
  await wait(900);
  const end=Date.now()/1000;
  await cd.send('Page.stopScreencast');await p.close();
  assert.deepEqual(errors,[]);
  for(const scene of scenes)await sharp(frames[scene.index].data).png().toFile(join(out,name+'-'+scene.id+'.png'));
  const video=encode(out,name,frames,end,scenes);
  writeFileSync(join(out,name+'.json'),JSON.stringify({name,viewport,chrome:browser.version(),scenes,
    frames:frames.length,video,errors,farMs:past.places.far},null,2));
  console.log('PASS',name,scenes.length,video);
}
try{
  if(process.argv[2]!=='mobile')await record(false);
  if(process.argv[2]!=='desktop')await record(true);
}finally{
  await browser.close();server.close();
}
