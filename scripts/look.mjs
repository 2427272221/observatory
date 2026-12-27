import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
import sharp from 'sharp';
mkdirSync('artifacts',{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true});
const url=process.env.DEMO||'http://127.0.0.1:4321/';
async function scene(w,h,mode,skip=true){
  const p=await b.newPage({viewport:{width:w,height:h},isMobile:w<600,hasTouch:w<600,reducedMotion:mode==='reduce'?'reduce':'no-preference'});
  p.on('pageerror',e=>console.log('error',e.message));
  p.on('console',m=>{if(m.type()!=='debug')console.log(m.type(),m.text().slice(0,1200))});
  p.on('requestfailed',r=>console.log('failed',r.url(),r.failure()));
  await p.goto(url);
  const state=()=>p.evaluate(()=>[...document.querySelectorAll('#stage,#motto,#luna,#guide,.label,#detail,.tools')].filter(x=>x.clientWidth).map(e=>{const v=e.getBoundingClientRect();return [e.id||e.textContent,Math.round(v.x),Math.round(v.y),Math.round(v.width),Math.round(v.height),getComputedStyle(e).opacity].join(' ')}));
  const snap=async n=>{
    const path='artifacts/'+n+'.png';
    await p.screenshot({path});
    const raw=sharp(path);const thumb=await raw.resize(180,92,{fit:'fill'}).greyscale().raw().toBuffer();
    const v=[...thumb].sort((a,b)=>a-b);
    console.log(n,await p.locator('main').evaluate(s=>({...s.dataset})),[.01,.25,.50,.9,.99,1].map(x=>v[Math.round((v.length-1)*x)]));
    if(n==='desktop'||n==='phone')console.log(await state());
  };
  await p.waitForFunction(()=>document.querySelector('#stage').dataset.renderer,undefined,{timeout:10000});
  if(!skip){
    await p.waitForTimeout(550);await snap('intro');
    await p.waitForTimeout(2950);await snap('life');
    await p.waitForTimeout(1850);await snap('wide');
  }else if(mode!=='reduce')await p.locator('#skip').click();
  await p.waitForSelector('[data-mode="explore"]');
  await p.waitForTimeout(900);await snap(mode);
  if(mode==='desktop'){
    await p.locator('[data-id="visual"]').hover();await p.waitForTimeout(550);await snap('hover');
    await p.locator('[data-id="visual"]').click();await p.waitForTimeout(1400);await snap('visual');console.log(await state());
    await p.keyboard.press('Escape');await p.waitForTimeout(1450);
    await p.locator('#index').click();await snap('directory');
  }
  await p.close();
}
try{await scene(1440,900,'desktop',false);await scene(390,844,'phone');await scene(1366,768,'reduce');}finally{await b.close()}
