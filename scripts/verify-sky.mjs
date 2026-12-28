// 只在本地构建上替换墙钟。帧率另用 measure.mjs 原生采样，不混入此处的读回和截图。
import {chromium} from 'playwright';
import {once} from 'node:events';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {preview} from './serve.mjs';
import {lodges} from '../src/components/starmap/catalog.ts';

const out=process.env.SKY_REPORT||'.cache/sky-test';
mkdirSync(out,{recursive:true});
const bytes=gunzipSync(readFileSync('dist/sky/hyg4.bin'));
const n=bytes.readUInt16LE(4),lines=JSON.parse(bytes.toString('utf8',6+n*6));
const members=new Set(Object.values(lines).flat(2));
assert.equal(bytes.toString('ascii',0,4),'HYG4');
assert.equal(n,3000);assert.equal(members.size,162);
assert.deepEqual(Object.keys(lines).sort(),[...lodges].sort());
assert.ok([...members].every(i=>Number.isInteger(i)&&i>=0&&i<n));
const server=preview(0);await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/';
const b=await chromium.launch({channel:'chrome'});
const result={chrome:b.version(),n,members:members.size,errors:[],devices:[]};
async function load(phone,reduce=false,timezoneId='Asia/Shanghai',weak=false){
  const p=await b.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},hasTouch:phone,isMobile:phone,
    deviceScaleFactor:phone?2:1,reducedMotion:reduce?'reduce':'no-preference',timezoneId});
  p.setDefaultTimeout(20000);
  p.on('pageerror',e=>result.errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')result.errors.push(m.text())});
  p.on('response',r=>{if(r.status()>=400||!r.url().startsWith(url))result.errors.push(r.url()+' '+r.status())});
  await p.addInitScript(weak=>{
    window.sample={geo:0,audio:0,bells:0,draw:0};
    for(const method of ['watchPosition','getCurrentPosition'])navigator.geolocation[method]=()=>++sample.geo;
    if(weak){
      const ctx=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){return type.startsWith('webgl')?null:ctx.call(this,type,...args)};
    }
    const gl=WebGL2RenderingContext.prototype,lookup=gl.getUniformLocation,send=gl.uniform4f;
    const keys=new Map();
    gl.getUniformLocation=function(prog,name){
      const key=lookup.call(this,prog,name);
      if(this.canvas.id==='sky')keys.set(key,name);
      return key;
    };
    gl.uniform4f=function(key,...args){
      const name=keys.get(key);
      if(name==='climate')sample.draw++;
      if(['celestial','air','weather','climate','gravity'].includes(name))sample[name==='weather'?'precipitation':name]=args;
      return send.call(this,key,...args);
    };
    const original=AudioNode.prototype.connect,play=OscillatorNode.prototype.start;
    AudioNode.prototype.connect=function(to,...args){
      if(to===this.context.destination){
        sample.audio++;
        const m=this.context.createAnalyser();original.call(this,m);
        window.level=()=>{const x=new Float32Array(2048);m.getFloatTimeDomainData(x);return Math.max(...x.map(Math.abs))};
      }
      return original.call(this,to,...args);
    };
    OscillatorNode.prototype.start=function(...args){
      if(this.frequency.value===174)sample.bells++;
      return play.apply(this,args);
    };
  },weak);
  await p.clock.setFixedTime(new Date('2026-12-28T12:59:59.600Z'));
  await p.goto(url);
  await p.waitForFunction(()=>document.getElementById('seed').hidden,null,{polling:100,timeout:90000});
  if(!reduce)await p.locator('#skip').click();
  await p.waitForSelector('main[data-mode=explore]');
  await p.waitForSelector('#celestial[data-stars="3000"][data-lodges="28"]',{state:'attached'});
  assert.equal(await p.locator('main').getAttribute('data-renderer'),weak?'canvas':'webgl2');
  assert.equal(await p.evaluate(()=>sample.audio+sample.geo),0);
  return p;
}
const get=p=>p.evaluate(()=>({...sample,level:window.level?.(),...document.querySelector('main').dataset}));
const snap=(p,id)=>p.screenshot({path:out+'/'+id+'.png'});
async function test(phone){
  const p=await load(phone,phone),dev=phone?'mobile':'desktop';
  const click=q=>phone?p.locator(q).tap():p.locator(q).click();
  const report={dev,weather:[],lodgeChecks:0};result.devices.push(report);
  await click('#soundscape');await p.waitForFunction(()=>window.level?.()>.0002);
  await p.clock.setFixedTime(new Date('2026-12-28T13:00:00.100Z'));
  await p.waitForFunction(()=>sample.bells===1);
  await p.waitForTimeout(800);
  report.chime=await get(p);assert.equal(report.chime.bells,1);
  await click('#inspect-sky');
  await p.waitForSelector('#almanac[open]');
  report.observer=await p.locator('#observer').textContent();
  assert.match(report.observer,/北纬 35°.*东经 120°.*不请求定位/);
  report.planets=await p.locator('#transits span').allTextContents();
  assert.ok(report.planets.length>0);
  for(const name of lodges){
    await click('#mansions button[aria-label="'+name+'宿"]');
    assert.equal(await p.locator('#lodge-count').textContent(),name+'宿 · '+new Set(lines[name].flat()).size+' 星');
    assert.equal(await p.locator('#mansions [aria-pressed=true]').count(),1);
    report.lodgeChecks++;
  }
  await click('#mansions button[aria-label="参宿"]');
  await p.locator('#almanac').evaluate(e=>e.scrollTop=0);
  report.dialog=await p.locator('#almanac').evaluate(e=>[e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight]);
  assert.equal(report.dialog[0],report.dialog[1]);
  await snap(p,dev+'-chart');
  await click('[data-sky-weather=clear]');
  await click('#close-sky');
  for(const state of ['clear','rain','snow','fog','auto']){
    if(state!=='clear')await click('#weather');
    await p.waitForTimeout(phone?180:950);
    const s=await get(p);
    report.weather.push(s);
    if(state!=='auto')assert.equal(s.weather,state);
    if(state==='rain')assert.ok(s.precipitation[0]>.9&&s.air&&s.climate[2]>.2);
    if(state==='fog')assert.ok(s.climate[2]>.92);
    if(state==='snow')assert.ok(s.precipitation[1]>.9&&s.climate[2]>.15);
    if(state!=='auto')await snap(p,dev+'-'+state);
    assert.ok(s.level>1e-5);
  }
  if(!phone){
    await click('#weather');await click('#weather');
    await p.mouse.move(1270,552);await p.waitForTimeout(850);
    const a=await get(p);
    await p.mouse.move(125,430);await p.waitForTimeout(950);
    const z=await get(p);
    report.wind=[a.precipitation[2],z.precipitation[2],a.air[3],z.air[3]];
    assert.ok(a.weather==='rain'&&z.weather==='rain');
    assert.ok(report.wind[0]>.28&&report.wind[1]<-.28);
    const box=await p.locator('[data-id=life]').boundingBox();
    await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();
    await p.mouse.move(935,499,{steps:18});await p.waitForTimeout(160);
    assert.equal(await p.locator('#detail').isVisible(),false);
    assert.equal(await p.locator('.label.active').count(),0);
    assert.equal(await p.locator('#labels .label').count(),8);
    await snap(p,'drag');await p.mouse.up();
    assert.equal(await p.locator('main[data-world]').count(),0);
    await click('#home');
    await click('#pause');
  }
  await p.waitForTimeout(300);
  const a=await get(p);await p.waitForTimeout(330);
  assert.equal((await get(p)).draw,a.draw);
  await click('#weather');await p.waitForTimeout(160);
  assert.ok((await get(p)).draw>a.draw);
  await click('#soundscape');await p.waitForTimeout(1900);
  const muted=await get(p);
  assert.ok(muted.level<.00001);
  report.muted=muted.level;
  report.seasons=[];
  for(const [month,hour,season,phase] of [[3,4,'春','昼'],[6,16,'夏','夜'],[9,4,'秋','昼'],[12,16,'冬','夜']]){
    await p.clock.setFixedTime(new Date(Date.UTC(2026,month-1,22,hour)));
    await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await p.waitForTimeout(150);
    const s=await get(p);assert.equal(s.season,season);assert.equal(s.light,phase);
    assert.equal(s.geo,0);assert.equal(s.bells,1);
    report.seasons.push({season,phase,celestial:s.celestial,climate:s.climate});
  }
  const first=await get(p);
  await p.clock.setFixedTime(new Date('2026-12-22T17:00:00Z'));
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await p.waitForTimeout(220);
  const next=await get(p);
  const [, ,x,y]=first.celestial,[, ,u,v]=next.celestial;
  report.degreesPerHour=Math.atan2(y*u-x*v,x*u+y*v)*180/Math.PI;
  assert.ok(Math.abs(report.degreesPerHour-15.041)<.01);
  console.log(dev,report.lodgeChecks,report.dialog,report.planets,report.degreesPerHour);
  await p.close();
}
try{
  await test(false);await test(true);
  const weak=await load(true,true,'America/New_York',true);
  await weak.locator('#inspect-sky').tap();
  assert.match(await weak.locator('#observer').textContent(),/西经 75°/);
  await weak.locator('[data-sky-weather=snow]').tap();await weak.keyboard.press('Escape');
  await weak.waitForSelector('#almanac',{state:'hidden'});
  assert.equal((await get(weak)).weather,'snow');await weak.close();
  assert.deepEqual(result.errors,[]);
  result.passed=true;
  console.log('PASS 二十八宿、行星、旋转、天气、静态交互、声景与整点钟、Canvas 降级');
}finally{
  writeFileSync(out+'/sky.json',JSON.stringify(result,null,2));
  console.log(result.errors);
  await b.close();server.close();
}
