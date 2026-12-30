// 实际 rAF 采样，期间不截帧，不开屏幕录制。保留每一帧的相对时间，便于检查长帧。
import {chromium} from 'playwright';
import {once} from 'node:events';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {calendar} from './local-calendar.mjs';
import {preview} from './serve.mjs';

const out=process.env.WATCH_CAPTURE||'.cache/companions';
mkdirSync(out,{recursive:true});
const server=preview(0);
await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/observatory/#stage';
const browser=await chromium.launch({channel:'chrome'});
const rates=[],layout=[],errors=[];
async function measure(phone){
  const device=phone?'mobile':'desktop';
  const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},
    hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?2:1,timezoneId:'Asia/Shanghai'});
  p.setDefaultTimeout(90000);
  p.on('pageerror',e=>errors.push(e.message));
  const hit=q=>phone?p.locator(q).tap():p.locator(q).click();
  await calendar(p,'2026-07-31T21:00:00+08:00');
  async function sample(scene){
    // 让进场和卷轴预热结束，单独留出 5 秒连续的稳定窗口。
    await p.waitForTimeout(3500);
    const frames=await p.evaluate(()=>new Promise(done=>{
      const times=[];
      requestAnimationFrame(function tick(t){
        times.push(t);
        if(t-times[0]<5000)requestAnimationFrame(tick);
        else done(times.map(v=>+(v-times[0]).toFixed(2)));
      });
    }));
    const deltas=frames.slice(1).map((t,i)=>t-frames[i]);
    const fps=+(1000*deltas.length/frames.at(-1)).toFixed(2);
    const result={device,scene,fps,worstMs:+Math.max(...deltas).toFixed(2),over25:deltas.filter(t=>t>25).length};
    console.log(result);rates.push({...result,frames});
  }
  await sample('空白页对照');
  await p.goto(url);
  await p.waitForFunction(()=>document.querySelector('#seed').hidden);
  assert.equal(await p.locator('#stage').getAttribute('data-renderer'),'webgl2');
  await hit('#keeper');await sample('守夜人');
  await hit('#guide');await p.waitForSelector('#town-scene .fireflies i');
  await sample('小镇猫与流萤');
  await hit('.to-map');await p.waitForFunction(()=>scrollY===0);
  await hit('#index');await hit('[data-target=life]');
  await p.waitForSelector('[data-arrived=life]');await p.waitForSelector('#artwork .fireflies i');
  await sample('生活境夏夜');
  await p.emulateMedia({reducedMotion:'reduce'});await hit('#back');
  await p.waitForSelector('#stage:not([data-world])');
  for(const [width,height] of phone?[[390,844],[320,568],[360,800],[375,667],[430,932],[844,390]]:
    [[1440,900],[1366,768],[1280,720],[768,1024],[1024,768],[1920,1080]]){
    await p.setViewportSize({width,height});await p.waitForTimeout(350);await hit('#keeper');
    const record=await p.evaluate(()=>{
      const box=q=>document.querySelector(q).getBoundingClientRect();
      const overlap=(a,b)=>Math.min(a.right,b.right)>Math.max(a.left,b.left)&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top);
      const faults=[],boxes={};
      for(const q of ['#keeper','#time-star','#watch-words','.pavilion','footer','.tools']){
        const b=box(q);
        boxes[q]=[b.x,b.y,b.width,b.height].map(Math.round);
        if(q==='.pavilion')continue;
        if(b.x<0||b.y<0||b.right>innerWidth||b.bottom>innerHeight)faults.push(q+' clipped');
        if(q==='#keeper'||q==='#time-star'){
          const n=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
          if(!n.closest(q))faults.push(q+' covered by '+n.id);
          for(const other of ['#guide','.calendar','.tools','.pavilion',...Array.from(document.querySelectorAll('.label'),a=>'[data-id='+a.dataset.id+']')]){
            if(overlap(b,box(other)))faults.push(q+' × '+other);
          }
        }
      }
      return {boxes,faults};
    });
    console.log(width,height,record.faults);layout.push({width,height,...record});
  }
  await p.close();
}
try{
  await measure(false);await measure(true);
  assert.deepEqual(errors,[]);
  assert.ok(rates.every(r=>r.fps>=59),'有稳定段低于 59 FPS');
  assert.deepEqual(layout.flatMap(r=>r.faults),[]);
  console.log('FPS + LAYOUT PASS');
}finally{
  writeFileSync(join(out,'measure.json'),JSON.stringify({chrome:browser.version(),rates,layout,errors},null,2));
  await browser.close();server.close();
}
