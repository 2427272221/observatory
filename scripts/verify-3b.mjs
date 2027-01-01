// 观察真实浏览器的绘制与命中。读回只发生在取样帧，帧率窗口不做截图或读回。
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import {gunzipSync} from 'node:zlib';
import sharp from 'sharp';
import {preview} from './serve.mjs';
import {controller,ready,sides} from './3b-scenes.mjs';
import {observeOpening} from './3b-opening.mjs';

const dir='dist/art/guardians/';
const config=JSON.parse(readFileSync('src/components/starmap/beasts.json'));
const manifest=JSON.parse(readFileSync(dir+'manifest.json'));
const ids=Object.keys(sides);
assert.deepEqual(readdirSync(dir).sort(),['manifest.json',...ids.map(id=>id+'-full.webp')].sort());
for(const [id,number] of Object.entries({east:11,south:29,west:7,north:null})){
  const m=manifest[id],source=config[id];
  assert.equal(m.number,number);assert.equal(m.sha256,source.sha256);
  assert.equal(m.card,source.card);assert.equal(m.name,sides[id][0]);
  assert.ok(!('scene' in m));
  const {width,height}=await sharp(dir+m.card).metadata();
  assert.deepEqual([width,height],[m.width,m.height]);
  if(id==='north'){
    assert.match(m.source,/7da9e41160cfeb8c400d7d5054e0a8b7\.png$/);
    assert.deepEqual(source.cardBox,[.1,0,.9,1]);
  }
}
const bytes=gunzipSync(readFileSync('dist/sky/hyg4.bin'));
const lines=JSON.parse(bytes.toString('utf8',6+bytes.readUInt16LE(4)*6));
const server=preview(0);
await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/observatory/';
const browser=await chromium.launch({channel:'chrome'});
const errors=[],reports=[];
const resultDir=process.env.BEAST_CAPTURE||'.cache/3b-b';
mkdirSync(resultDir,{recursive:true});

function instrument(){
  const g=CanvasRenderingContext2D.prototype,gl=WebGL2RenderingContext.prototype;
  const clear=g.clearRect,draw=g.drawImage,stroke=g.stroke,line=g.lineTo;
  g.clearRect=function(...args){
    if(this.canvas.id==='guardians')window.flow={clouds:[],paths:[],edges:0};
    return clear.apply(this,args);
  };
  g.drawImage=function(...args){
    if(this.canvas.id==='guardians')window.flow.clouds.push(this.globalAlpha);
    return draw.apply(this,args);
  };
  g.lineTo=function(...args){
    if(this.canvas.id==='guardians')window.flow.edges++;
    return line.apply(this,args);
  };
  g.stroke=function(...args){
    if(this.canvas.id==='guardians'&&this.lineWidth===4){
      window.flow.paths.push(window.flow.edges);window.flow.edges=0;
    }
    return stroke.apply(this,args);
  };
  const read=ctx=>{
    const w=ctx.drawingBufferWidth,h=ctx.drawingBufferHeight,p=new Uint8Array(w*h*4);
    ctx.readPixels(0,0,w,h,ctx.RGBA,ctx.UNSIGNED_BYTE,p);
    return p;
  };
  const layer=gl.drawArraysInstanced;
  gl.drawArraysInstanced=function(...args){
    const target=window.probe,check=Number.isInteger(target)&&this.canvas.id==='sky'&&args[3]===8&&window.cloudAlpha?.[target*2]>.89;
    const old=check?read(this):null;
    layer.apply(this,args);
    if(old){
      const after=read(this),w=this.drawingBufferWidth,h=this.drawingBufferHeight;
      let pixels=0,peak=0,r=0,g=0,b=0;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const u=x/w,v=1-y/h;
        if(!(target===0?u>.75:target===1?v>.66&&u>.23&&u<.76:target===2?u<.24:v<.3&&u>.25&&u<.75))continue;
        const k=(w*y+x)*4,dr=after[k]-old[k],dg=after[k+1]-old[k+1],db=after[k+2]-old[k+2];
        const d=Math.max(dr,dg,db);
        if(d>12){pixels++;peak=Math.max(peak,d);r+=dr;g+=dg;b+=db}
      }
      window.nebula={pixels,peak,r,g,b};window.probe=null;
    }
    if(window.water||!this.canvas.closest('#artwork')||!document.querySelector('[data-arrived=life]'))return;
    const w=this.drawingBufferWidth,h=this.drawingBufferHeight,p=read(this);
    let gold=0,peak=0;
    for(let j=0;j<h*.225;j++){
      const t=(1-j/h-.564)/.436,x=.506-.071*Math.sin(t*6.13)+.054*t,r=(.012+.207*t**1.43)*.7;
      for(let i=Math.ceil((x-r)*w);i<(x+r)*w;i++){
        const k=(j*w+i)*4;
        if(p[k]>12&&p[k]>p[k+2]*1.35){gold++;peak=Math.max(peak,p[k])}
      }
    }
    window.water={gold,peak};
  };
  const render=gl.drawArrays;
  gl.drawArrays=function(...args){
    if(window.moonlight||this.canvas.id!=='sky'||!document.querySelector('[data-arrived=visual]'))return render.apply(this,args);
    const key=this.getUniformLocation(this.getParameter(this.CURRENT_PROGRAM),'gleam');
    if(!key)return render.apply(this,args);
    // 同一帧重画山谷，唯一区别是月光强度。只统计雾、近山合成后仍可见的笔画。
    const [scale,value]=this.getUniform(this.getParameter(this.CURRENT_PROGRAM),key);
    this.uniform2f(key,scale,0);render.apply(this,args);const before=read(this);
    this.uniform2f(key,scale,value);render.apply(this,args);const after=read(this);
    let pixels=0,peak=0;
    for(let i=2;i<after.length;i+=4){
      const d=after[i]-before[i];
      if(d>4){pixels++;peak=Math.max(peak,d)}
    }
    window.moonlight={pixels,peak};
  };
}
async function rate(page){
  return page.evaluate(async()=>{
    const frames=[];
    await new Promise(resolve=>requestAnimationFrame(function tick(t){
      frames.push(t);
      if(t-frames[0]<3000)requestAnimationFrame(tick);else resolve();
    }));
    const ms=frames.at(-1)-frames[0],n=frames.length-1;
    return {frames:n,ms:+ms.toFixed(1),fps:+(n*1000/ms).toFixed(2)};
  });
}
async function verifySide(page,id){
  const result=await page.evaluate(id=>{
    const el=document.getElementById('summon-'+id),r=el.getBoundingClientRect();
    const text=[...el.querySelectorAll('span>span')];
    const ordered=text.length===5&&text.every((letter,i)=>!i||letter.getBoundingClientRect().top>text[i-1].getBoundingClientRect().top);
    const hit=ordered&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el;
    const overlaps=[...document.querySelectorAll('header,.calendar,footer,.tools,#motto,#luna,.label')]
      .filter(n=>{
        const b=n.getBoundingClientRect();
        return b.width&&b.height&&Math.min(r.right,b.right)>Math.max(r.left,b.left)&&Math.min(r.bottom,b.bottom)>Math.max(r.top,b.top);
      }).map(n=>n.id||n.className);
    const canvas=document.querySelector('#guardians'),w=canvas.width,h=canvas.height;
    const p=canvas.getContext('2d').getImageData(0,0,w,h).data;
    let pixels=0;
    for(let j=3;j<p.length;j+=4)if(p[j]>12)pixels++;
    if(window.cloudAlpha)window.flow.clouds=window.cloudAlpha;
    return {nebula:window.nebula,label:el.textContent,vertical:getComputedStyle(el).writingMode,hit,overlaps,pixels,...window.flow};
  },id);
  const [beast,side,stars]=sides[id];
  console.log('side',id,result.label,result.paths.join('/'),result.pixels,result.nebula?.pixels??'canvas');
  assert.equal(result.label,side+'方·'+beast);assert.equal(result.vertical,'vertical-rl');
  assert.ok(result.hit&&result.pixels>100);assert.deepEqual(result.overlaps,[]);
  assert.deepEqual(result.paths,[...stars].map(s=>lines[s].reduce((n,p)=>n+p.length-1,0)));
  assert.equal(result.clouds.length,8);
  result.clouds.forEach((alpha,i)=>assert.equal(alpha>.6,Math.floor(i/2)===ids.indexOf(id)));
  return result;
}

async function run(phone,reduced=false,weak=false){
  const viewport=phone?{width:390,height:844}:{width:1440,height:900};
  const page=await browser.newPage({viewport,isMobile:phone,hasTouch:phone,deviceScaleFactor:phone?2:1,
    reducedMotion:reduced?'reduce':'no-preference'});
  const requests=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,650))}});
  page.on('request',r=>{if(r.url().includes('/guardians/'))requests.push(r.url().split('/').pop())});
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  if(weak)await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:original.call(this,type,...args)};
  });
  await page.addInitScript(observeOpening);
  await page.addInitScript(instrument);
  await page.goto(url,{timeout:90000});
  await page.waitForSelector('main[data-mode=explore]',{timeout:60000});
  assert.equal(await page.locator('main').getAttribute('data-renderer'),weak?'canvas':'webgl2');
  assert.equal(await page.locator('#soundscape').getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('#signature').textContent(),'pub.kk');
  assert.equal(await page.locator('[data-debug],#debug,.debug,#river-veil,.guardian-fallback').count(),0);
  assert.deepEqual(requests,[]);
  const c=controller(page,phone),report={phone,reduced,weak,views:{},rates:{},opening:await page.evaluate(()=>window.flashes)};
  reports.push(report);
  console.log('3B',JSON.stringify(report));
  assert.deepEqual(Object.keys(report.opening),reduced?[]:ids);
  for(const flash of Object.values(report.opening)){
    assert.ok(flash.alpha>.84&&flash.rgba.every(value=>value>150));
  }
  for(const id of ids){
    if(!weak)await page.evaluate(index=>{window.nebula=null;window.probe=index},ids.indexOf(id));
    await c.summon(id);
    assert.equal(await page.locator('#bestiary[open]').count(),0);
    if(!reduced)await page.waitForTimeout(420);
    report.views[id]=await verifySide(page,id);
    if(!weak){
      const m=report.views[id].nebula;
      assert.ok(m?.pixels>1500&&m.peak>35);
      if(id==='east')assert.ok(m.g>m.r&&m.b>m.r);
      if(id==='south')assert.ok(m.r>m.b&&m.r>m.g);
      if(id==='north')assert.ok(m.b>m.g&&m.g>m.r);
    }
    assert.equal(requests.length,ids.indexOf(id));

    await c.card(id,id==='west'||id==='north');
    await c.close();
  }
  assert.deepEqual(requests,ids.map(id=>id+'-full.webp'));
  if(!phone){
    for(const id of ids){
      await page.focus('#summon-'+id);
      await ready(page,id);
    }
    await page.keyboard.press('Enter');
    await page.waitForSelector('#bestiary[open]');
    await c.close();
    if(!reduced){
      await c.click('#pause');await c.summon('east');await c.card('east');
      await c.close();await c.click('#pause');
    }
    await c.click('#inspect-sky');
    await page.locator('#mansions [aria-label="奎宿"]').focus();
    await page.keyboard.press('Escape');await ready(page,'west');
  }
  const beforeWorlds=requests.length;
  await c.visit('life');await c.water();
  if(!weak){
    report.views.life=await page.evaluate(()=>window.water);
    assert.ok(report.views.life?.gold>200&&report.views.life.peak>=32,JSON.stringify(report.views.life));
  }

  await c.back();await c.visit('visual');
  if(!weak){
    report.views.visual=await page.evaluate(()=>window.moonlight);
    assert.ok(report.views.visual?.pixels>200&&report.views.visual.peak>16,JSON.stringify(report.views.visual));
  }else assert.ok(await page.locator('#moon-trace').isVisible());

  await c.back();
  assert.equal(requests.length,beforeWorlds);
  console.log('views',report.views.life,report.views.visual);
  await page.close();
}
// 原生帧率另开页面，禁用所有测试探针和读回，等待转场结束再连续采 3 秒。
async function benchmark(report){
  const {phone,rates}=report;
  const page=await browser.newPage({
    viewport:phone?{width:390,height:844}:{width:1440,height:900},
    isMobile:phone,hasTouch:phone,deviceScaleFactor:phone?2:1,reducedMotion:'no-preference'
  });
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url,{timeout:90000});
  await page.waitForFunction(()=>document.getElementById('seed').hidden,null,{timeout:90000});
  await page.locator('#skip').click();
  await page.waitForSelector('[data-mode=explore][data-renderer=webgl2]');
  const c=controller(page,phone);
  await c.summon('east');await page.waitForTimeout(1000);
  assert.equal(await page.locator('dialog[open]').count(),0);
  rates.map=await rate(page);
  await c.visit('life');await c.water();await page.waitForTimeout(650);
  rates.life=await rate(page);
  await c.back();await c.visit('visual');await page.waitForTimeout(700);
  rates.visual=await rate(page);
  console.log('native',phone?'mobile':'desktop',rates);
  await page.close();
}
try{
  await run(false);await run(true);await run(true,true);await run(false,true);await run(false,true,true);
  for(const report of reports)if(!report.reduced)await benchmark(report);
  assert.deepEqual(errors,[]);
  for(const {rates} of reports)for(const [key,r] of Object.entries(rates))assert.ok(r.fps>=59,key+' '+r.fps+' FPS');
  console.log('3B PASS');
}finally{
  writeFileSync(resultDir+'/verify.json',JSON.stringify({chrome:browser.version(),reports,errors},null,2));
  await browser.close();server.close();
}
