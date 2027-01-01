// 批四的离线验收使用真正的 Cache Storage、两个版本及浏览器断网，不覆写 navigator.onLine。
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFileSync,writeFileSync,cpSync,mkdirSync,mkdtempSync} from 'node:fs';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
import {AxeBuilder} from '@axe-core/playwright';
import sharp from 'sharp';
import {preview} from './serve.mjs';
import {visit} from './garden-visit.mjs';
import {controls} from './third-visit.mjs';
import {poems,names} from '../src/components/starmap/english.ts';
import {skyStats} from '../src/lib/sky-stats.ts';
const out=process.env.FOURTH_CAPTURE||'artifacts/batch4/local';
mkdirSync(out,{recursive:true});mkdirSync('.cache',{recursive:true});
const site=mkdtempSync(resolve('.cache/fourth-'));
cpSync('dist',site,{recursive:true});
const server=preview(0,site);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
const report={chrome:browser.version(),stats:skyStats(),devices:[],axe:[]};
const save=()=>writeFileSync(out+'/fourth.json',JSON.stringify(report,null,2));
const original=readFileSync(site+'/sw.js','utf8');
function version(id){
  writeFileSync(site+'/sw.js',id?original.replace('"version":"','"version":"'+id):original);
}
async function test(phone){
  version('');
  const v=await visit(browser,server,phone,'wall');
  const {p,name,url,hit,attr,ready,set,errors}=v;
  const c=p.context(),{command}=controls(v);
  const r={name,errors,checks:[],path:[]};report.devices.push(r);
  const check=s=>{console.log(name,s);r.checks.push(s);save()};
  const press=k=>p.keyboard.press(k);
  const active=()=>p.evaluate(()=>document.activeElement.id||document.activeElement.getAttribute('data-target')||document.activeElement.className);
  const shot=id=>p.screenshot({path:out+'/'+name+'-'+id+'.png',scale:'device'});
  const axe=async view=>{
    const {violations}=await new AxeBuilder({page:p}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
    const issues=violations.map(x=>({id:x.id,impact:x.impact,nodes:x.nodes.map(n=>[n.target,n.failureSummary])}));
    report.axe.push({name,view,issues});console.log('axe',view,issues.map(v=>v.id));
    save();
  };
  const tabTo=async selector=>{
    for(let i=0;i<80;i++){
      if(await p.evaluate(s=>document.activeElement.matches(s),selector)){
        const ring=await p.evaluate(()=>{const s=getComputedStyle(document.activeElement);return [s.outlineStyle,s.outlineWidth,document.activeElement.matches(':focus-visible')]});
        r.path.push([selector,ring]);
        assert.ok(ring[2]&&ring[0]!=='none'&&ring[1]!=='0px',selector+' 看不见焦点 '+ring);
        return;
      }
      await press('Tab');
    }
    throw Error('Tab 未到达 '+selector+'，当前 '+await active());
  };
  const at=async s=>p.waitForSelector(s+':focus',{timeout:7000});
  const loaded=async()=>{
    await ready();await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:20000});
  };
  try{
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.goto(url+'#stage');await loaded();
    assert.equal(await p.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length),0);
    r.feeds=await p.evaluate(async()=>{
      const feeds={};
      for(const link of document.querySelectorAll('link[rel=alternate]')){
        const file=await fetch(link.href),doc=new DOMParser().parseFromString(await file.text(),'application/xml');
        if(doc.querySelector('parsererror'))throw Error(doc.documentElement.innerHTML.slice(0,200));
        feeds[link.type]=[...doc.querySelectorAll('item,entry')].map(n=>[n.querySelector('title').textContent,n.querySelector('link').getAttribute('href')||n.querySelector('link').textContent,n.querySelector('content,description').textContent]);
      }return feeds;
    });
    const [rss,atom]=Object.values(r.feeds);
    assert.deepEqual(rss,atom);assert.equal(rss.length,25);
    assert.equal(new Set(rss.map(i=>i[1])).size,25);
    assert.ok(rss.every(([t,l,b])=>t.includes('示例·待园主替换')&&l.startsWith('https://2427272221.github.io/observatory/')&&b.length>12));
    assert.ok(rss.some(i=>i[1].endsWith('/now/')&&i[2].includes('星等小图')));
    check('RSS + Atom 同序 25 条，正文、绝对地址、Now 和占位标识');
    await axe('map');
    await press('Control+k');await at('#query');
    for(const [key,path] of [['散点如星','research/constellations'],['微环境图谱','research/constellations'],['单细胞 相遇','research/constellations'],['收进了流星雨历','now']]){
      await p.fill('#query',key);
      const a=p.locator('#matches [aria-selected=true]');
      assert.equal(await a.getAttribute('href'),'/observatory/'+path+'/');
      assert.equal(await attr('#query','aria-activedescendant'),await a.getAttribute('id'));
    }
    await p.fill('#query','微环境图谱');assert.match(await p.innerText('#matches [aria-selected=true] .excerpt'),/微环境图谱/);await shot('search');await axe('commands');
    await press('Enter');await p.waitForURL(url+'research/constellations/');
    await p.waitForSelector('article img');await p.waitForLoadState('load');await axe('article');
    await tabTo('.skip-prose');await press('Enter');await at('#article');
    check('标题、纯正文、标签合搜、Now、回车阅读和正文跳转');
    await p.goto(url+'#stage');await loaded();await set('2027-01-01T20:16:00+08:00');
    r.cache=await p.evaluate(async()=>Promise.all((await caches.keys()).map(async key=>[key,(await (await caches.open(key)).keys()).length])));
    await c.setOffline(true);
    const offline=await p.reload();assert.ok(offline.fromServiceWorker());await loaded();
    await p.waitForSelector('#offline');assert.equal(await p.evaluate(()=>navigator.onLine),false);
    await shot('offline');await command('微环境图谱');
    await p.waitForSelector('#article');
    assert.match(await p.innerText('.prose'),/微环境图谱/);
    assert.ok(await p.locator('.prose img').first().evaluate(async i=>{await i.decode();return i.naturalWidth>0}));
    await shot('cached');
    await p.goto(url+'?world=research');await loaded();await p.waitForSelector('[data-arrived=research]');
    await hit('#open-notes');assert.equal(await p.locator('#sky-notes .lodge').count(),28);
    assert.deepEqual(await p.locator('.mags b').allTextContents(),report.stats.bins.map(x=>String(x.count)));
    await shot('research');await axe('research');await press('Escape');await at('#open-notes');
    await c.setOffline(false);
    check('断网实载星图、已访正文与配图、研究境直达及星等与星宿');
    await p.goto(url);await loaded();await set('2027-01-01T20:16:00+08:00');
    await tabTo('.skip-journal');await shot('skip');await press('Enter');await at('#journal');
    await tabTo('.to-map');await press('Enter');await at('#stage');
    await tabTo('#index');await press('Enter');await p.waitForSelector('#directory[open]');
    await tabTo('#poetry');await press('Space');await press('Home');await at('[data-target=life]');
    assert.deepEqual(await p.locator('#directory strong').allTextContents(),names);
    assert.deepEqual(await p.locator('#directory nav span').allTextContents(),poems[18]);
    await shot('bilingual');await axe('directory');
    await press('ArrowDown');await press('ArrowDown');await at('[data-target=research]');
    await press('Enter');await p.waitForSelector('[data-arrived=research]');await at('#back');
    assert.equal(await p.innerText('#verse'),poems[18][2]);await shot('verse');
    await tabTo('#open-notes');await press('Enter');await at('#close-notes');await press('Escape');await at('#open-notes');
    await press('Escape');await at('[data-id=research]');
    await press('ArrowRight');await at('[data-id=visual]');await shot('keyboard');
    await press('Enter');await p.waitForSelector('[data-arrived=visual]');await press('Escape');
    await p.reload();await loaded();assert.equal(await attr('#poetry','aria-pressed'),'true');
    await press('Alt+l');assert.equal(await attr('#poetry','aria-pressed'),'false');
    check('键盘跳至小镇及返回、目录与题诗、入境和焦点还原、双语记忆');
    await command('连星');await at('#beads circle');await press('Enter');await press('ArrowRight');await press('Enter');
    await tabTo('#finish-line');await press('Enter');await at('#star-name');await press('Escape');await press('Escape');
    await at('#connect-stars');await command('远方');await p.waitForSelector('[data-arrived=far]');
    await set('2027-01-01T20:16:00+08:00');await hit('#open-notes');
    assert.match(await p.innerText('#next-pass'),/下一次过境.*01-02.*05:11/);
    assert.equal(await p.locator('#showers tbody tr').count(),12);
    assert.equal(await p.locator('#showers td:last-child').filter({hasText:'2027.'}).count(),12);await shot('far');await axe('far');
    await press('Escape');await set('2027-01-08T20:00:00+08:00');await hit('#open-notes');assert.match(await p.innerText('#next-pass'),/过期/);
    await press('Escape');await press('Escape');
    check('键盘连星与退出、上海过境提示及失效保护、流星雨 12 群');
    await command('星门');await at('#station');await tabTo('.portal');await press('Enter');await at('#stay');
    const atlas='https://2427272221.github.io/lung-immune-atlas/';
    assert.equal(await p.innerText('#gate-confirm small'),atlas);await shot('gate');
    await press('Escape');await at('.portal');await press('Enter');await tabTo('#depart-link');
    await c.route(atlas,q=>q.fulfill({contentType:'text/html',body:'<title>只验目标地址</title>'}));
    const popup=p.waitForEvent('popup');await press('Enter');const tab=await popup;
    await tab.waitForLoadState();r.gate=tab.url();assert.equal(tab.url(),atlas);
    assert.equal(await tab.evaluate(()=>window.opener),null);await tab.close();await at('.portal');
    check('新星门键盘确认、取消、焦点与新标签隔离');
    assert.deepEqual(errors,[]);
    await p.goto(url+'#stage');await loaded();
    version(name);
    await p.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()});
    await p.waitForSelector('#keeper-update',{timeout:25000});await shot('update');
    await Promise.all([p.waitForEvent('load'),hit('#keeper-update button:first-child')]);
    await loaded();
    assert.ok(await p.evaluate(async name=>(await caches.keys()).some(k=>k.includes(':'+name)),name));
    assert.ok(await p.locator('#keeper-update').isHidden());
    check('第二版等待、守夜人提示、确认激活及重载');
    const extra=await c.newPage();await c.setOffline(true);
    const revisit=await extra.goto(url+'research/constellations/');
    assert.ok(revisit.fromServiceWorker());await extra.waitForSelector('#offline');
    assert.match(await extra.innerText('.prose'),/微环境图谱/);
    await extra.locator('.prose img').first().evaluate(im=>im.decode());
    const miss=await extra.goto(url+'life/market/');
    assert.equal(miss.status(),503);assert.match(await extra.innerText('main'),/尚未收藏/);
    await c.setOffline(false);await extra.close();
    assert.deepEqual(errors,[]);check('更新后离线重读及未访离线提示');
  }catch(e){
    await shot('error').catch(()=>{});console.error('焦点',await active().catch(()=>''),errors);throw e;
  }finally{save();await c.close()}
}
try{
  assert.equal(poems.length,24);assert.ok(poems.every(row=>row.length===8));
  assert.ok(names.every((_,i)=>new Set(poems.map(r=>r[i])).size===24));
  for(const icon of JSON.parse(readFileSync('dist/manifest.webmanifest')).icons){
    const {width,height}=await sharp('dist/'+icon.src).metadata();assert.equal(width+'x'+height,icon.sizes);
  }
  for(const phone of [false,true])await test(phone);
  assert.deepEqual(report.axe.filter(a=>a.issues.length),[]);
  report.passed=true;
}finally{save();await browser.close();server.close()}
