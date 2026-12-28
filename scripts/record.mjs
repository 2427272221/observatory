// 仅从 Chrome 的 Page.startScreencast 视频流录制本地构建。全程不用截图或补间。
import {chromium} from 'playwright';
import {skyClock,skyControls,checkTour} from './sky-tour.mjs';
import sharp from 'sharp';
import {spawn} from 'node:child_process';
import {appendFileSync,mkdirSync,unlinkSync,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {preview} from './serve.mjs';
import {captureSound,phoneControls,watchGravity} from './acceptance.mjs';

const server=preview(0);
await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/';
const browserArgs=['--disable-background-timer-throttling','--disable-renderer-backgrounding'];
const sync=process.argv.includes('--sync');
const out=process.env.CAPTURE_DIR||'artifacts/review';
const fps=Number(process.env.CAPTURE_FPS||60);
mkdirSync(out,{recursive:true});
mkdirSync('.cache/review',{recursive:true});
// 2A 只录制空山景的往返，单独命名，保留此前的作品录屏与采集日志。
const empty=process.argv.includes('--empty');
const complete=process.argv.includes('--all-worlds');
const skyReview=process.argv.includes('--sky');
const acceptance=skyReview||process.argv.includes('--acceptance');
const tour=!skyReview&&(complete||acceptance||process.argv.includes('--worlds'));
const worlds=complete?['life','make','research','visual','image','sound','text','far']:acceptance?['life','far']:['make','research','image','sound'];
const leg=9.25;
const lead=acceptance?3:0;
const reviewDuration=lead+leg*worlds.length+2;
const rate=48000;
const movies=skyReview?[
  {name:'08-sky-desktop',duration:26,interactive:true,acceptance:true},
  {name:'09-sky-mobile',duration:26,interactive:true,phone:true,acceptance:true},
]:acceptance?[
  {name:'06-3a-desktop',duration:reviewDuration,interactive:true,acceptance:true},
  {name:'07-3a-mobile',duration:reviewDuration,interactive:true,phone:true,acceptance:true},
]:tour?[{name:complete?'04-tour':'05-worlds',duration:leg*worlds.length,interactive:true}]:empty?[{name:'03-empty-visual',duration:12,interactive:true}]:[
  {name:'01-opening',duration:11.25},
  {name:'02-visual',duration:14.5,interactive:true},
  {name:'03-mobile',duration:11.25,phone:true},
];
const errors=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function encode(name,data,duration,spool,audio){
  const dest=out+'/'+name+'.mp4';
  const enc=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-threads','2','-vcodec','mjpeg','-i',spool||'pipe:0',
    ...(audio?['-f','f32le','-ar',String(rate),'-ac','1','-i',audio]:[]),
    '-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
    '-c:v','libx264','-preset','fast','-crf',complete?'18':'15','-threads','4','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
    '-movflags','+faststart',...(audio?['-c:a','aac','-b:a','160k']:['-an']),dest],{windowsHide:true,stdio:['pipe','ignore','inherit']});
  const exit=once(enc,'exit');
  let k=0;
  for(let i=0;!spool&&i<Math.round(duration*fps);i++){
    // 实时模式按采集时间戳取最近画面，固定时钟模式与浏览器提交的画面一一对应。
    if(sync)k=i;
    else while(k+1<data.length&&data[k+1].t<=i/fps)k++;
    if(!enc.stdin.write(data[k].buf))await once(enc.stdin,'drain');
  }
  enc.stdin.end();
  const [code]=await exit;
  assert.equal(code,0);
  console.log('Saved',dest);
}
async function movie(browser,{name,duration,phone=false,interactive=false,acceptance=false}){
  const width=phone?390:Number(process.env.CAPTURE_WIDTH||(sync?1440:1280));
  const height=phone?844:width*5/8;
  const page=await browser.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone,deviceScaleFactor:phone?2:1,reducedMotion:'no-preference'});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  if(skyReview){assert.ok(sync);await page.addInitScript(skyClock)}
  if(acceptance){
    await page.addInitScript(captureSound,{duration,rate});
    await page.addInitScript(watchGravity);
  }
  if(sync)await page.addInitScript(()=>{
    // 当采集端跟不上时，等到上一帧交付再走下一帧。保留原站的动画回调、时间线、着色器和事件处理。
    const native=window.requestAnimationFrame.bind(window);
    const queue=new Map();let number=0;
    // 逐帧采集会跨越更长的墙钟时间。探索页的 3 秒闲置计时也按成片时间走。
    const schedule=window.setTimeout.bind(window),cancel=window.clearTimeout.bind(window);
    const idle=new Map();let clock=0,token=0;
    window.setTimeout=(fn,delay,...args)=>{
      if(delay!==3000||!document.getElementById('seed')?.hidden)return schedule(fn,delay,...args);
      const id=--token;
      idle.set(id,{due:clock+delay,run:()=>fn(...args)});
      return id;
    };
    window.clearTimeout=id=>{if(!idle.delete(id))cancel(id)};
    window.requestAnimationFrame=fn=>{if(!document.getElementById("seed")?.hidden)return native(fn);queue.set(++number,fn);return number};
    window.cancelAnimationFrame=n=>queue.delete(n);
    window.tick=ms=>new Promise(resolve=>native(()=>{
      clock=ms;
      window.trackCapture?.(ms);
      for(const [id,job] of idle)if(clock>=job.due){idle.delete(id);job.run()}
      const jobs=[...queue.values()];queue.clear();
      for(const fn of jobs)fn(1000+ms);
      resolve();
    }));
  });
  await page.goto(url,{timeout:90000});
  await page.waitForFunction(()=>document.querySelector('#stage')?.dataset.renderer==='webgl2'&&document.querySelector('#seed').hidden,undefined,{polling:50,timeout:60000});
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all([...document.images].map(im=>im.decode()));
    document.querySelector('#skip').click();
  });
  const tick=t=>page.evaluate(ms=>window.tick(ms),1000*t);
  if(sync)await tick(-.05);
  await page.waitForTimeout(550);
  if(interactive){
    // 浏览器录屏流没有系统指针。只在本次录制的标签页里跟随真实鼠标事件绘制指针和按下反馈。
    await page.evaluate(touch=>{
      const cursor=document.createElement('div');
      cursor.style.cssText='position:fixed;top:0;left:0;width:19px;height:25px;z-index:99999;pointer-events:none;filter:drop-shadow(0 1px 2px #0009)';
      cursor.innerHTML='<svg width="19" height="25" viewBox="0 0 19 25"><path d="M1 1L17 15H10L14 22L10 24L6 16L1 21Z" fill="#fff9e9" stroke="#171615" stroke-width="1.25" stroke-linejoin="round"/></svg>';
      const feedback=document.createElement('div');
      feedback.style.cssText='position:absolute;left:-15px;top:-15px;width:32px;height:32px;border-radius:50%;box-shadow:0 0 0 1px #ffe5a4,0 0 22px #d9aa4c;opacity:0';
      if(touch)cursor.replaceChildren();
      cursor.append(feedback);
      document.body.append(cursor);
      window.onpointermove=e=>cursor.style.transform='translate3d('+e.clientX+'px,'+e.clientY+'px,0)';
      window.onpointerdown=e=>{window.onpointermove(e);feedback.style.opacity='1'};
      window.onpointerup=()=>feedback.style.opacity='0';
    },phone);
    if(!phone)await page.mouse.move(width*.8,height*.62);
  }
  if(skyReview)await page.evaluate(duration=>{
    const cursor=document.body.lastElementChild;
    const dialog=document.querySelector('#almanac');
    // 静态模态窗口里也要交付每一帧，底边的细线只表示录屏进度。
    const line=document.createElement('div');
    line.style.cssText='position:fixed;z-index:99999;left:0;bottom:0;height:2px;background:#e4c88bc4;pointer-events:none;transform-origin:left;width:100vw';
    window.trackCapture=ms=>{
      const root=dialog.open?dialog:document.body;
      if(cursor.parentElement!==root)root.append(cursor);
      if(line.parentElement!==root)root.append(line);
      line.style.transform='scaleX('+ms/(duration*1000)+')';
    };
  },duration);
  const session=await page.context().newCDPSession(page);
  const frames=[];
  // 八世界巡游有 4440 帧。JPEG 流先顺序落盘，内存中只留时间戳。
  const spool=complete||acceptance?'.cache/review/'+name+'-'+process.pid+'.mjpeg':'';
  if(spool)writeFileSync(spool,'',{flag:'wx'});
  let pending;
  session.on('Page.screencastFrame',({sessionId,data,metadata})=>{
    session.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
    const frame={buf:Buffer.from(data,'base64'),t:metadata.timestamp};
    if(!sync)frames.push(frame);
    else if(pending){const cb=pending;pending=null;cb(frame)}
  });
  await session.send('Page.startScreencast',{format:'jpeg',quality:sync?97:89,everyNthFrame:1});
  await sleep(240);
  const start=await page.evaluate(interactive=>{
    if(!interactive)document.getElementById('replay').click();
    return (performance.timeOrigin+performance.now())/1000;
  },interactive);
  if(!interactive&&sync){await tick(0);await sleep(750)}
  const marks=[];
  const mark=async t=>marks.push(await page.evaluate(t=>{
    const stage=document.querySelector('main');
    const pos=Array.from(document.querySelectorAll('.label')).map(e=>{
      const b=e.getBoundingClientRect();return [e.dataset.id,Math.round(b.x+b.width/2),Math.round(b.y+b.height/2),Number(e.style.opacity).toFixed(2)];
    });
    const work=[...document.querySelectorAll('.work-note')].find(n=>getComputedStyle(n).opacity==='1')?.querySelector('strong').textContent;
    const verse=document.getElementById('verse').innerText;
    return {t,...stage.dataset,hover:document.querySelector('.label.active')?.dataset.id,work,verse,labels:pos,seal:document.querySelector('#chop').style.opacity,ranges:document.getElementById('mountains').style.opacity,
      sound:document.querySelector('#soundscape').ariaPressed,gravity:window.gravity,
      dialog:document.querySelector('#almanac')?.open,lodge:document.querySelector('#mansions [aria-pressed=true]')?.textContent,
      dragging:document.getElementById('field').classList.contains('dragging')};
  },t));
  const center=async q=>{const r=await page.locator(q).boundingBox();assert.ok(r);return [r.x+r.width/2,r.y+r.height/2]};
  const visual=interactive?await center('[data-id=visual]'):[0,0];
  const steps=[
    [0,[.80*width,.62*height]],[.66,[.81*width,.42*height]],[1.64,visual],[3.58,visual],
    [5.15,[.698*width,.498*height]],[6.28,[.698*width,.498*height]],
    [6.97,[.365*width,.392*height]],[7.99,[.365*width,.392*height]],
    [8.48,[width*.5,height*.93]],[8.92,[width*.5,height*.93]],
    [10.57,[.82*width,.61*height]],[10.94,[.82*width,.61*height]],
    [12.05,[.645*width,.68*height]],[13.38,[.82*width,.61*height]],[duration,[.82*width,.61*height]],
  ];
  const actions=[[3.19,'down'],[3.33,'up'],[8.57,'down'],[8.73,'up'],[10.83,'down'],[13.58,'up']];
  const backSteps=[];
  const touch=acceptance&&phone?phoneControls(session,center,lead,leg,duration):null;
  if(tour){
    assert.ok(sync,'巡游使用 --sync 逐帧采集');
    if(!acceptance)assert.ok(await page.evaluate(()=>JSON.parse(document.querySelector('#catalog').textContent).every(g=>!g.length)));
    steps.length=actions.length=0;
    const rest=[width*.8,height*.62];
    const back=[width*.5,height*.93];
    const sound=acceptance?await center('#soundscape'):null;
    if(acceptance){
      steps.push([0,rest],[.62,sound],[1.05,sound],[1.8,[width*.41,height*.38]],[2.28,[width*.32,height*.57]]);
      actions.push([.72,'down'],[.9,'up']);
    }
    for(const [i,id] of worlds.entries()){
      const at=lead+i*leg;
      const target=await center('[data-id='+id+']');
      const aim=id==='text'?[.394*width,.37*height]:id==='research'?[.442*width,.528*height]:id==='make'?[.392*width,.337*height]:id==='life'?[.565*width,.49*height]:id==='far'?[.535*width,.67*height]:rest;
      const end=id==='text'?[.573*width,.49*width]:id==='research'?[.629*width,.43*height]:id==='make'?[.572*width,.497*height]:id==='life'?[.63*width,.53*height]:id==='far'?[.62*width,.64*height]:rest;
      backSteps.push(steps.length+8);
      steps.push([at,rest],[at+.34,rest],[at+1.19,target],[at+2.19,target],
        [at+3.72,aim],[at+3.99,aim],[at+5.59,end],[at+5.85,end],
        [at+6.49,back],[at+6.96,back],[at+8.41,rest],[at+9.18,rest]);
      actions.push([at+1.85,'down'],[at+1.99,'up']);
      if(id==='research')actions.push([at+3.89,'down'],[at+5.76,'up']);
      actions.push([at+6.61,'down'],[at+6.75,'up']);
    }
    if(acceptance){
      steps.push([duration-1.35,sound],[duration-.7,sound]);
      actions.push([duration-1.12,'down'],[duration-.94,'up']);
    }
    steps.push([duration,rest]);
  }else if(empty){
    assert.equal(await page.locator('.lantern,.work-note,.timeline').count(),0);
    steps.splice(11,steps.length-11,[duration,[.82*width,.61*height]]);
    actions.splice(4);
  }
  const skyPointer=skyReview?skyControls(page,session,center,phone,width,height):null;
  let destination=false;
  async function pointer(t){
    if(skyPointer)return skyPointer(t);
    if(touch)return touch(t);
    if(tour&&!destination&&t>lead+4.2){
      const back=await center('#back');
      for(const i of backSteps)steps[i][1]=steps[i+1][1]=back;
      destination=true;
    }else if(!tour&&t>5.38&&!destination){
      steps[8][1]=steps[9][1]=await center('#back');
      destination=true;
    }
    const index=steps.findIndex(([ts])=>ts>t);
    if(index<1)return;
    const [a,[x,y]]=steps[index-1],[b,[u,v]]=steps[index];
    const s=.5-.5*Math.cos(Math.PI*(t-a)/(b-a));
    if(u!==x||v!==y)await page.mouse.move(x+(u-x)*s,y+(v-y)*s);
    while(actions.length&&t>=actions[0][0]){
      const [,kind]=actions.shift();
      if(kind==='down')await mark(t);
      await page.mouse[kind]();
    }
  }
  const wallStart=performance.now();
  if(sync){
    for(let i=0;i<fps*duration;i++){
      const t=i/fps;
      if(acceptance)await page.evaluate(t=>{window.filmMs=t*1000;return window.audioFrame(t)},t);
      if(interactive)await pointer(t);
      // 只接收本次提交之后合成的帧，避免将独立的鼠标事件当作动画帧。
      let timer;
      const received=new Promise((resolve,reject)=>{
        pending=resolve;
        timer=setTimeout(()=>reject(Error('No compositor frame at '+t)),15000);
      });
      await tick(t);
      const frame=await received;clearTimeout(timer);
      if(acceptance&&i===0){
        const first=await sharp(frame.buf).metadata();
        const dpr=phone?2:1;
        assert.deepEqual([first.width,first.height],[width*dpr,height*dpr],name+' 录屏流物理尺寸不符');
      }
      if(spool){
        appendFileSync(spool,frame.buf);
        frames.push({t});
      }else frames.push({...frame,t});
      if(i%Math.round(fps/4)===0)await mark(t);
      if(i%fps===0)console.log(name,t,frames.length);
    }
  }else{
    const elapsed=()=>Date.now()/1000-start;
    let next=0;
    while(elapsed()<duration+.12){
      const t=elapsed();
      if(interactive)await pointer(t);
      if(t>=next){await mark(t);next+=.25}
      await sleep(interactive?10:28);
    }
    for(const frame of frames)frame.t-=start;
    while(frames.length&&frames[0].t<.002)frames.shift();
  }
  const captureSeconds=(performance.now()-wallStart)/1000;
  await session.send('Page.stopScreencast');
  await mark(duration);
  const audio=acceptance?spool+'.f32':'';
  if(audio){
    const pcm=Buffer.from(await page.evaluate(()=>window.finishAudio()),'base64');
    assert.equal(pcm.length,rate*duration*4);
    writeFileSync(audio,pcm,{flag:'wx'});
  }
  await page.close();
  assert.ok(frames.length>duration*8);
  const gaps=frames.slice(1).map((s,i)=>s.t-frames[i].t).sort((a,b)=>a-b);
  console.log(name,frames.length,'frames, start',frames[0].t,'p95/max gap s',gaps[Math.floor(.95*gaps.length)],gaps.at(-1));
  const captureFps=+(frames.length/captureSeconds).toFixed(2);
  console.log('capture fps',captureFps,'output fps',fps);
  writeFileSync('.cache/review/'+name+'.json',JSON.stringify({sync,captureSeconds,captureFps,width,height,marks,times:frames.map(x=>x.t)},null,2));
  assert.equal(marks.at(-1).mode,'explore');
  if(sync&&!skyReview)assert.ok(marks.every(m=>m.idle===undefined),'录屏中没有持续 3 秒的探索静置');
  if(skyReview)checkTour(marks,assert);
  else if(tour){
    if(acceptance){
      assert.equal(marks[0].sound,'false');
      assert.ok(marks.filter(m=>m.t>=1&&m.t<duration-1).every(m=>m.sound==='true'));
      assert.equal(marks.at(-1).sound,'false');
      const positions=marks.filter(m=>m.t>1.3&&m.t<lead&&m.gravity?.[3]===1).map(m=>m.gravity[0]);
      assert.ok(Math.max(...positions)-Math.min(...positions)>.2,'引力位置没有随指针移动');
    }
    assert.deepEqual(marks.filter((m,i)=>m.arrived&&!marks[i-1]?.arrived).map(m=>m.arrived),worlds);
    for(const [i,id] of worlds.entries()){
      const part=marks.filter(m=>m.t>=lead+leg*i&&m.t<lead+leg*(i+1));
      if(!touch)assert.ok(part.some(m=>m.hover===id&&!m.world));
      if(!acceptance)assert.ok(part.some(m=>m.arrived===id&&m.verse==='此星未亮'&&m.empty!==undefined));
      else assert.ok(part.some(m=>m.arrived===id));
      assert.ok(!part.at(-1).world&&part.at(-1).empty===undefined);
    }
  }else if(interactive){
    assert.ok(marks.some(m=>m.hover==='visual'&&!m.world));
    if(empty){
      assert.ok(marks.some(m=>m.arrived==='visual'&&m.empty!==undefined&&m.verse==='此星未亮'));
      assert.ok(marks.every(m=>!m.work));
      assert.equal(marks.at(-1).empty,undefined);
    }else assert.equal(new Set(marks.map(m=>m.work).filter(Boolean)).size,2);
    assert.ok(marks.some(m=>m.world==='visual'&&m.ranges==='1'));
    assert.equal(marks.at(-1).world,undefined);
    assert.ok(marks.some(m=>m.arrived==='visual'));
    if(!empty)assert.ok(Math.abs(marks.find(m=>m.t===12).labels[3][1]-visual[0])>60);
  }else assert.equal(marks[0].mode,'opening');
  assert.deepEqual(errors,[]);
  await encode(name,frames,duration,spool,audio);
  if(audio)unlinkSync(audio);
  if(spool)unlinkSync(spool);
}
try{
  for(const m of movies){
    if(process.env.ONLY&&!m.name.includes(process.env.ONLY))continue;
    // Chrome 录屏流按宿主缩放比输出。只设置触屏页面 DPR 2 会被缩回 CSS 尺寸。
    const args=m.acceptance&&m.phone?[...browserArgs,'--force-device-scale-factor=2']:browserArgs;
    const browser=await chromium.launch({channel:'chrome',args});
    try{await movie(browser,m)}finally{await browser.close()}
  }
}finally{
  server.close();
}
