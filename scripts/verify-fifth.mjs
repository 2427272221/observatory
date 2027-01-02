import {chromium} from 'playwright';
import sharp from 'sharp';
import {AxeBuilder} from '@axe-core/playwright';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {writeFileSync} from 'node:fs';
import {preview} from './serve.mjs';
import {visit} from './garden-visit.mjs';
import {dest,gestures,chapters} from './fifth-visit.mjs';
import {ids} from '../src/components/starmap/catalog.ts';
const report={devices:[],axe:[],sizes:[],errors:[]};
const save=()=>writeFileSync(dest+'/checks.json',JSON.stringify(report,null,2));
const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
async function verify(phone){
  const v=await visit(browser,server,phone,'record');
  const {p,name,wait,hit,attr,text,ready,url,errors,enter,back}=v;
  const {center,drag,glide,reach,light,knock}=await gestures(v);
  const row={name,checks:[],errors};report.devices.push(row);
  const check=label=>{console.log(name,label);row.checks.push(label);save()};
  const shot=id=>p.screenshot({path:dest+'/'+name+'-'+id+'.png'});
  const axe=async view=>{
    const {violations}=await new AxeBuilder({page:p}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
    const issues=violations.map(({id,nodes})=>[id,nodes.map(n=>[n.target,n.failureSummary])]);
    report.axe.push({name,view,issues});console.log(name,view,JSON.stringify(issues));save();
  };
  const press=k=>p.keyboard.press(k);
  p.setDefaultTimeout(11000);
  try{
    await p.goto(url+'#stage');await ready();await p.evaluate(()=>document.fonts.ready);
    await wait(700);
    assert.equal(await p.evaluate(()=>probe.contexts),0);await shot('start');
    check('署名与默认静音');
    await hit('#start-tour');await reach(0);await axe('tour');
    for(const [i,title] of chapters.entries()){
      if(i)await glide();
      await reach(i);
      assert.equal(await text('#tour-title'),title);
      if(i>=2&&i<=9)assert.equal(await attr('#stage','data-world'),ids[i-2]);
      assert.equal(await p.locator('#tour-rail [aria-current]').count(),1);
      if(i===4||i===10)await shot('chapter-'+i);
    }
    await press('ArrowLeft');await reach(10);await press('Escape');
    await p.waitForSelector('#start-tour:focus');
    assert.equal(await attr('#stage','data-world'),null);
    check('真实滚轮或触摸走完十二章、折返与 Esc 焦点恢复');
    await hit('#atlas-button');await hit('#view-ribbon');
    const cards=p.locator('.silk-card');
    assert.equal(await cards.count(),24);
    assert.equal(await p.locator('.silk-card .notice').count(),24);
    const links=await cards.evaluateAll(ns=>ns.map(n=>n.href));
    assert.deepEqual(links,await p.locator('.timeline a').evaluateAll(ns=>ns.map(n=>n.href)));
    await wait(480);await shot('gallery');await axe('ribbon');
    const [x,y]=await center('.silk');
    await drag([x+60,y],[x-(phone?144:315),y]);
    await wait(850);
    assert.ok(!(await text('#silk-position')).startsWith('01'));
    if(!phone){
      const a=await text('#silk-position');
      await p.mouse.move(x,y);await p.mouse.wheel(0,256);await wait(880);
      assert.notEqual(await text('#silk-position'),a);
      await p.locator('.silk-card[data-current]').hover();await wait(450);
      assert.ok(await p.locator('.silk-card[data-current]').evaluate(el=>Number(getComputedStyle(el).scale)>1));
    }
    await press('Home');await wait(1100);await press('ArrowLeft');await wait(980);
    assert.equal(await text('#silk-position'),'24 / 24');
    await press('ArrowRight');await wait(980);assert.equal(await text('#silk-position'),'01 / 24');
    await hit('#view-wall');assert.equal(await p.locator('#card-wall button:visible').count(),9);
    await hit('#view-ribbon');await hit('.silk-card[data-current]');
    await p.waitForSelector('article');assert.equal(p.url(),links[0]);
    await p.goto(url+'#stage');await ready();
    check('九宫格、24 篇顺序与占位、拖行、循环、点入文章');
    await hit('#night-map');await axe('night');
    for(let j=0;j<2;j++){
      for(let i=0;i<4;i++)await light(i);
      await shot('light-'+j);
      if(!j)await hit('#night-switch');
    }
    assert.ok(await p.evaluate(()=>scrollY>=innerHeight-2));
    await hit('#stop-night');
    assert.equal(await p.evaluate(()=>scrollY),0);
    await p.locator('#journal').evaluate(e=>e.scrollIntoView());
    await hit('#night-town');assert.equal(await attr('#night-walk','data-place'),'town');
    await press('Escape');await p.evaluate(()=>scrollTo(0,0));
    check('两处入口、八次照亮、移灯与归位');
    // 旧行为在抵达时才重写整句，导致已显影的题诗再次变淡。记录第一次落笔所在帧。
    await p.evaluate(()=>{
      const stage=document.getElementById('stage'),verse=document.getElementById('verse');
      const strokes=[];
      const observer=new MutationObserver(()=>{
        if(verse.querySelector('.poem-letter'))strokes.push({
          opacity:Number(verse.style.opacity),arrived:stage.hasAttribute('data-arrived')
        });
      });
      observer.observe(verse,{childList:true});
      window.finishInk=()=>{observer.disconnect();return strokes};
    });
    await enter('life');await shot('ink');
    row.ink=await p.evaluate(()=>window.finishInk());
    assert.equal(row.ink.length,1);
    assert.ok(row.ink[0].opacity>0&&row.ink[0].opacity<1&&!row.ink[0].arrived,JSON.stringify(row.ink));
    assert.equal(await p.locator('#detail-name .brush-letter').count(),2);
    assert.ok(await p.locator('#verse .poem-letter').count()>3);
    await back();
    await knock(4);assert.ok(!await p.locator('#eclipse').isVisible());
    await knock(1);await p.waitForSelector('#eclipse[open]');await wait(1850);
    const eclipse=await shot('eclipse');
    // 同一张截图中检查暗核与暖色高光，避免空白画布也能通过盖印检查。
    const {data,info:{width,height}}=await sharp(eclipse).removeAlpha().raw().toBuffer({resolveWithObject:true});
    const mid=(Math.floor(height/2)*width+Math.floor(width/2))*3;
    row.disc={center:[...data.subarray(mid,mid+3)],gold:0};
    for(let i=0;i<data.length;i+=3)if(data[i]>210&&data[i+1]>100&&data[i]-data[i+2]>45)row.disc.gold++;
    assert.ok(row.disc.gold>100&&Math.max(...row.disc.center)<24,JSON.stringify(row.disc));
    await p.waitForSelector('#eclipse',{state:'hidden'});
    assert.equal(await p.locator('#stage').evaluate(e=>e.style.transform),'');
    await p.reload();await ready();await hit('#atlas-button');await hit('#view-book');
    assert.equal(await text('#eclipse-mark b'),'吞星');assert.ok(await p.locator('#eclipse-mark').isVisible());
    await hit('#collection-close');
    check('逐字题字、四击未触发、五击吞星、恢复星图、刷新验印');
    await p.emulateMedia({reducedMotion:'reduce'});await hit('#start-tour');
    await hit('#tour-rail button:nth-of-type(6)');await reach(5);
    assert.equal(await p.locator('#tour-title .brush-letter').count(),0);
    await press('Escape');await enter('text');
    assert.equal(await p.locator('#verse .poem-letter').count(),0);
    await back();await knock();
    await p.waitForSelector('#eclipse [role=status]');assert.ok(await p.locator('#eclipse canvas').isHidden());
    await press('Escape');
    assert.equal(await p.evaluate(()=>probe.contexts),0);
    check('减弱动态跳章、直显诗文、静态印章、无自动开声');
    assert.deepEqual(errors,[]);
  }catch(e){
    await shot('failed').catch(()=>{});throw e;
  }finally{await p.context().close();save()}
}
async function sizes(){
  const p=await browser.newPage({reducedMotion:'reduce',isMobile:true,hasTouch:true});
  await p.goto('http://127.0.0.1:'+server.address().port+'/observatory/#stage');
  await p.waitForFunction(()=>document.getElementById('seed').hidden);
  for(const [width,height] of [[1440,900],[1280,720],[1024,768],[768,1024],[430,932],[390,844],[360,740],[320,640],[844,390],[667,375]]){
    await p.setViewportSize({width,height});await p.waitForTimeout(200);
    const inspect=async query=>p.evaluate(query=>[...document.querySelectorAll(query)].flatMap(el=>{
      const {x,y,width:w,height:h}=el.getBoundingClientRect();
      const hit=document.elementFromPoint(x+w/2,y+h/2);
      return !el.contains(hit)||x<-.5||x+w>innerWidth+.5||y<-.5||y+h>innerHeight+.5?[[el.id||el.className,hit?.id||hit?.className,[x,y,w,h].map(Math.round)]]:[];
    }),query);
    const issues=await inspect('#start-tour,#night-map,#touch-moon,#connect-stars,#keeper,#time-star');
    await p.locator('#start-tour').click();
    issues.push(...await inspect('#tour-rail button,#stop-tour,#tour-next'));await p.keyboard.press('Escape');
    await p.locator('#night-map').click();
    issues.push(...await inspect('#night-switch,.night-note div button,#stop-night'));await p.keyboard.press('Escape');
    console.log(width,height,JSON.stringify(issues));report.sizes.push({width,height,issues});save();
  }
  await p.close();
}
try{
  for(const phone of [false,true])try{await verify(phone)}catch(e){report.errors.push(String(e));console.error(e)}
  await sizes();
  assert.deepEqual(report.errors,[]);
  assert.ok([...report.sizes,...report.axe].every(s=>!s.issues.length));
  report.passed=true;
}finally{save();await browser.close();server.close()}
