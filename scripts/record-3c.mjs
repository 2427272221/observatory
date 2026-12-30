// 先跑 npm run build。双端取自回环地址，单独构建的阅读样张只在片尾出现。
// 可复用本轮 verify-content 创建的 FIXTURE_DIST，避免重复编译样张。
import { chromium } from 'playwright';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { patterns } from '../src/components/starmap/catalog.ts';
import { fixture } from './reading-fixture.mjs';
import { preview } from './serve.mjs';

const out='artifacts/3c';
mkdirSync(out,{recursive:true});
mkdirSync('.cache',{recursive:true});
const sample=realpathSync(process.env.FIXTURE_DIST||fixture().dist);
assert.equal(dirname(dirname(sample)),realpathSync('.cache'));
const servers=[];
async function host(dist){
  const s=preview(0,dist);
  servers.push(s);
  await once(s,'listening');
  return 'http://127.0.0.1:'+s.address().port+'/observatory/';
}
const site=await host(),updated=await host(sample);
const browser=await chromium.launch({channel:'chrome',args:['--disable-renderer-backgrounding','--disable-background-timer-throttling']});
const errors=[];

// 按 Chrome 的合成时间戳编码。弹窗静止时不一定有新帧，必须保留静止帧的实际时长。
function encode(name,frames,end){
  assert.ok(frames.length>100);
  const temp=mkdtempSync(resolve('.cache','3c-'+name+'-'));
  const mp4=join(out,name+'.mp4'),list=join(temp,'frames.txt');
  const items=[];
  let previous=0;
  for(const [i,{data}] of frames.entries()){
    const file=i+'.jpg';
    writeFileSync(join(temp,file),data);
    const next=frames[i+1]?.time??end;
    const stop=Math.max(previous+1,Math.round((next-frames[0].time)*1000));
    items.push("file '"+file+"'","option framerate 1000","duration "+((stop-previous)/1000).toFixed(3));
    previous=stop;
  }
  items.push("file '"+(frames.length-1)+".jpg'","option framerate 1000");
  writeFileSync(list,items.join('\n')+'\n');
  const length=Math.round((end-frames[0].time)*60);
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',list,
    '-vf','fps=60,format=yuv420p,tpad=stop_mode=clone:stop_duration=1','-frames:v',String(length),
    '-c:v','libx264','-preset','veryfast','-threads','4','-crf','15','-movflags','+faststart',mp4],{windowsHide:true});
  const info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','format=duration:stream=width,height,codec_name,avg_frame_rate,nb_frames','-of','json',mp4],{windowsHide:true,encoding:'utf8'}));
  assert.equal(info.streams.length,1);
  assert.equal(info.streams[0].avg_frame_rate,'60/1');
  assert.equal(Number(info.streams[0].nb_frames),length);
  assert.ok(Math.abs(+info.format.duration-(end-frames[0].time))<.1);
  assert.equal(dirname(temp),resolve('.cache'));
  rmSync(temp,{recursive:true,force:true});
  return info;
}

async function record(phone){
  const name=phone?'mobile':'desktop';
  const viewport=phone?{width:390,height:844}:{width:1440,height:900};
  const p=await browser.newPage({viewport,hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?2:1,
    reducedMotion:'reduce',timezoneId:'Asia/Shanghai'});
  const cd=await p.context().newCDPSession(p);
  const wait=ms=>p.waitForTimeout(ms);
  const hit=q=>phone?p.locator(q).tap():p.locator(q).click();
  const open=async url=>{
    await p.goto(url,{timeout:90000});
    await p.waitForFunction(()=>document.querySelector('#seed').hidden,null,{timeout:90000});
    assert.equal(await p.locator('#soundscape').getAttribute('aria-pressed'),'false');
  };
  const frames=[],marks={},links=[],downloads=[],stills={};
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
  await p.clock.setFixedTime(new Date('2026-12-22T12:00:00+08:00'));
  // 用页面操作积累七境与三图鉴。第八境、青龙、节气印在录屏期间获得。
  await open(site+'#stage');
  assert.equal(await p.locator('.town-fire,.timeline').count(),0);
  for(const {id} of patterns){
    if(id==='visual')continue;
    await hit('#index');await hit('[data-target='+id+']');
    await p.waitForSelector('[data-arrived='+id+']');
    if(id==='life'){
      await p.locator('#light-lamp').press('Enter');
      await p.locator('#wish-line').fill('愿每一盏星灯，都照见归途。');
      await hit('#wish-send');
    }
    await hit('#back');await p.waitForSelector('#stage:not([data-world])');
  }
  await hit('#atlas-button');
  for(const id of ['south','west','north']){
    await hit('[data-animal='+id+']');await hit('#beast-close');
  }
  await hit('#collection-close');
  await p.emulateMedia({reducedMotion:'no-preference'});
  await open(site+'#stage');
  await wait(1100);
  const capture=({data,metadata,sessionId})=>{
    cd.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
    frames.push({time:metadata.timestamp,data:Buffer.from(data,'base64')});
  };
  cd.on('Page.screencastFrame',capture);
  await cd.send('Page.startScreencast',{format:'jpeg',quality:95,everyNthFrame:1});
  const mark=id=>{
    marks[id]=+(Date.now()/1000-frames[0].time).toFixed(2);
    console.log(name,id,marks[id]);
  };
  async function scene(id,ms=1450){
    await wait(410);mark(id);
    await wait(ms-410);
    // 取自该场景结束前的实际浏览器画面，避免另外请求截图占用合成器。
    stills[id]=frames.length-1;
  }
  async function share(kind,id){
    await hit('#share-'+kind);
    await p.waitForSelector('#save-png[href]');
    await scene('share-'+id,1850);
    const download=p.waitForEvent('download');
    await hit('#save-png');
    const file=await download;
    downloads.push(file.suggestedFilename());
    await file.saveAs(join(out,name+'-'+file.suggestedFilename()));
    const input=p.locator('#share-url');
    await input.selectText();
    const link=await input.inputValue();
    assert.equal(link,site+'?'+kind+'='+id);
    links.push(new URL(link).search);
    await wait(900);
    mark('load-'+id);
    await open(link);
    if(kind==='card')await p.locator('#beast-art img').evaluate(im=>im.decode());
    else await p.waitForSelector('[data-arrived='+id+']');
    await scene('direct-'+id,1700);
  }
  // 桌面发滚轮，手机发连续触点。收尾对齐到整屏，让截图不受触屏惯性误差影响。
  async function descend(key){
    mark('start-'+key);
    const h=viewport.height;
    if(phone){
      const touch=(type,y)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:164,y}]:[]});
      for(const top of [662,650]){
        const remain=h-await p.evaluate(()=>scrollY);
        if(remain<=0)break;
        await touch('touchStart',top);
        const length=Math.min(remain+18,496);
        for(let n=1;n<=32;n++){
          const t=n/32;
          await touch('touchMove',top-length*(1-Math.cos(Math.PI*t))/2);
        }
        await wait(115);await touch('touchEnd');await wait(120);
      }
    }else{
      await p.mouse.move(590,625);
      for(let i=0;i<72;i++)await p.mouse.wheel(0,h/72);
    }
    await wait(280);
    const distance=await p.evaluate(()=>scrollY);
    assert.ok(distance>h*.8,'实际滚动距离 '+distance);
    await p.evaluate(h=>scrollTo(0,h),h);
    await p.waitForFunction(()=>document.querySelector('#cloud-crossing').hidden);
    await scene(key,2050);
  }

  await wait(1200);
  await hit('#atlas-button');await scene('wall',2000);
  await hit('[data-group=east]');await scene('mansions');
  await hit('#related-animal');
  await p.locator('#beast-art img').evaluate(im=>im.decode());
  await scene('dragon',1800);
  await share('card','east');
  await hit('#beast-close');await wait(750);
  await hit('#atlas-button');await wait(820);await hit('#view-book');
  assert.equal(await p.locator('#world-count').textContent(),'7 / 8');
  await scene('seven',1750);
  await hit('#book-seasons');await scene('solstice',1450);
  await hit('#stamp-today');
  assert.equal(await p.locator('#stamp-today').textContent(),'今日已盖印');
  await scene('stamped',1500);
  await hit('#wall-back');await wait(900);await hit('#collection-close');await wait(650);
  await hit('#index');await wait(950);await hit('[data-target=visual]');
  await p.waitForSelector('[data-arrived=visual]');
  await wait(1350);
  await share('world','visual');
  await hit('#back');await p.waitForSelector('#stage:not([data-world])');await wait(700);
  await hit('#atlas-button');await wait(780);await hit('#view-book');
  await p.waitForSelector('#night-seal');
  await scene('album',2600);
  await hit('#collection-close');await wait(800);
  await descend('empty');
  await hit('.to-map');await wait(780);
  mark('fixture');
  await open(updated+'#stage');await wait(780);
  await descend('updates');
  assert.equal(await p.locator('.town-fire:visible').count(),6);
  if(!phone){await p.locator('.town-fire:visible').first().hover();await wait(1050)}
  await hit('#town-next');await wait(1100);await hit('#town-next');await scene('updates-last');
  await hit('#town-next');await wait(600);
  await p.evaluate(()=>document.querySelector('.timeline').scrollIntoView({behavior:'smooth'}));
  await wait(900);await scene('timeline',1600);
  const end=Date.now()/1000;
  await cd.send('Page.stopScreencast');
  cd.off('Page.screencastFrame',capture);
  await p.close();
  assert.deepEqual(errors,[]);
  for(const [id,i] of Object.entries(stills)){
    await sharp(frames[i].data).png().toFile(join(out,name+'-'+id+'.png'));
  }
  const video=encode(name,frames,end);
  const report={name,viewport,phone,chrome:browser.version(),day:'2026-12-22 Asia/Shanghai',links,downloads,
    marks,stills,frames:frames.length,video,errors};
  writeFileSync(join(out,name+'.json'),JSON.stringify(report,null,2));
  console.log('PASS',name,video);
}
try{
  if(process.argv[2]!=='mobile')await record(false);
  if(process.argv[2]!=='desktop')await record(true);
}finally{
  await browser.close();
  servers.forEach(s=>s.close());
}
