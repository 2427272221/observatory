// 批三专项。只访问回环站点，星门在浏览器请求离开本机之前由路由拦截。
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {writeFileSync,readFileSync,readdirSync} from 'node:fs';
import sharp from 'sharp';
import {preview} from './serve.mjs';
import {visit} from './garden-visit.mjs';
import {controls,dest} from './third-visit.mjs';
import {patterns} from '../src/components/starmap/catalog.ts';

const files=readdirSync('dist',{recursive:true}).filter(x=>/\.(html|css|js|json|txt|svg|xml|webmanifest)$/i.test(x));
const pages=files.filter(x=>x.endsWith('.html'));
const report={pages:pages.length,privacy:{scanned:files.length,hits:[]},devices:[]};
const save=()=>writeFileSync(dest+'/third.json',JSON.stringify(report,null,2));
const forbidden=/姓[名氏]|学[校院号籍]|[导教]师|研究生|[报备]考|招[生考]|大学|考[研博]|(?<![\d.])(?:1[3-9]\d{9})(?!\d)|[\w.%-]+@[\w.-]+\.[A-Za-z]{2,}|(?:[A-Za-z]:[\\/][Uu]sers|\/(?:home|Users))[\\/][^\s\\/"'<>]+[\\/]|gh[pousr]_[a-zA-Z0-9]{25,}|sk-[a-zA-Z0-9_-]{24,}|BEGIN [A-Z ]*PRIVATE KEY/;
for(const path of files){
 const data=readFileSync('dist/'+path,'utf8');
 if(forbidden.test(data))report.privacy.hits.push(path);
 if(path.endsWith('.html'))assert.ok(data.includes('pub.kk'),path);
}
save();assert.equal(pages.length,28);
for(const pattern of patterns){
 const articles=pages.filter(file=>file.split(/[\\/]/)[0]===pattern.id);
 assert.equal(articles.length,3);
 for(const path of articles){
   const html=readFileSync('dist/'+path,'utf8');
   assert.match(html,/示例·待园主替换/);assert.match(html,/图源|出处|原创图文/);
 }
}
const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
async function test(phone){
 const v=await visit(browser,server,phone);
 const {p,name,url,ready,wait,hit,attr,errors,enter,post,set}=v;
 const {draw,exportCard,command,mine,remove,waitFor}=controls(v);
 const r={name,checks:[],errors};report.devices.push(r);
 const pass=text=>{r.checks.push(text);save();console.log(name,text)};
 const shot=id=>p.screenshot({path:dest+'/'+name+'-'+id+'.png'});
 p.setDefaultTimeout(15000);
 try{
  await p.goto(url);await ready();assert.equal(await p.evaluate(()=>probe.contexts),0);
  await set('2027-01-01T21:00:00+08:00');
  await p.evaluate(()=>{
    const dust=document.getElementById('gold-dust');window.phases=[];
    new MutationObserver(()=>{
      if(!dust.hidden)phases.push({id:dust.dataset.phase,time:performance.now()});
    }).observe(dust,{attributes:true,attributeFilter:['data-phase']});
  });
  await hit('#ignite');
  await waitFor('#gold-dust[data-phase=hold]');
  await shot('sign');
  await p.waitForFunction(()=>phases.some(p=>p.id==='scatter'));
  r.phases=await p.evaluate(()=>phases);
  assert.deepEqual(r.phases.map(s=>s.id),['gather','hold','scatter']);
  assert.ok(r.phases[2].time-r.phases[1].time>=850);
  if(await p.locator('#skip').isVisible())await hit('#skip');await waitFor('[data-mode=explore]');
  assert.equal(await p.locator('#gold-dust').isVisible(),false);
  await shot('map');pass('静音点星、汇字、散开与跳过');
  await draw();await shot('album');
  const file=dest+'/'+name+'-card.png';await exportCard(file);
  const {width,height}=await sharp(file).metadata();
  assert.deepEqual([width,height],[1080,1620]);
  const gold=()=>attr('#gilding','d');
  const before=await gold();assert.match(before,/M.*L/);
  await hit('#plus');await wait(520);assert.notEqual(await gold(),before);
  await hit('#home');await p.goto(url+'#stage');await p.reload();await ready();
  await waitFor('#threads');await mine();await hit('#own-list button:first-child');await hit('#collection-close');
  await p.waitForSelector('#threads',{state:'hidden'});
  await mine();await hit('#own-list button:first-child');await remove();
  pass('连星、单星与空名拦截、八字、分享、缩放跟随、本地重载、显隐与二次删除');
  r.header=await p.evaluate(()=>{
    const buttons=[...document.querySelectorAll('header button,header h1,#sky-strip button,.tools button')];
    return buttons.flatMap(b=>{
      const r=b.getBoundingClientRect();
      if(!r.width||getComputedStyle(b).visibility==='hidden')return [];
      const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      return b.tagName==='BUTTON'&&!b.contains(hit)?[b.id+' 被 '+hit?.id+' 遮挡']:[];
    });
  });
  assert.deepEqual(r.header,[]);
  await command('故意找不到的词',false);
  assert.equal(await p.locator('#no-stars').innerText(),'此星未亮');
  await p.keyboard.press('Escape');await command('',false);
  assert.equal(await p.locator('#matches [data-world-link]').count(),8);
  assert.equal(await p.locator('#matches em').count(),24);
  await p.keyboard.press('ArrowDown');assert.equal(await attr('[aria-selected=true]','data-world-link'),'make');
  await p.keyboard.press('ArrowUp');await p.keyboard.press('Enter');await waitFor('[data-arrived=life]');
  await command('文字');await waitFor('#passage[data-scene=text]');await waitFor('[data-arrived=text]');
  pass('八境、24 篇、空结果、方向键、回车、Esc、跨境与泼墨');
  await hit('#back');await waitFor('#stage:not([data-world])');
  await command('灯会');await waitFor('#festival-options');await hit('[data-feast=off]');
  await command('望远镜');await waitFor('#almanac[data-scope]');await hit('#close-sky');
  await command('时间胶囊');await waitFor('dialog[open]');await p.keyboard.press('Escape');
  await command('星语墙');await p.waitForFunction(()=>document.activeElement.id==='wish-rack');
  await command('星门');await shot('gates');
  assert.ok(await p.locator('.portal').last().isDisabled());
  for(const [i,expected] of ['https://2427272221.github.io/lung-immune-atlas/','https://github.com/2427272221'].entries()){
    const door=p.locator('.portal').nth(i);
    await door.click();assert.equal(await attr('#depart-link','href'),expected);
    assert.equal(await v.text('#gate-confirm small'),expected);
    assert.equal(await attr('#depart-link','target'),'_blank');
    assert.match(await attr('#depart-link','rel'),/noopener/);
    await hit('#stay');assert.equal(p.context().pages().length,1);
    await p.context().route(expected,route=>route.fulfill({body:'拦截外站验收',contentType:'text/html'}));
    await door.click();const popup=p.waitForEvent('popup');await hit('#depart-link');
    const tab=await popup;await tab.waitForLoadState();assert.equal(tab.url(),expected);
    assert.equal(await tab.evaluate(()=>!!opener),false);await tab.close();
  }
  pass('功能直达、星门取消与确认、目的地址、新标签隔离、未通门禁用');
  await p.goto(url+'#stage');await p.reload();await ready();await set('2027-01-05T21:00:00+08:00');
  assert.equal(await attr('#meteor-toggle','aria-pressed'),'true');
  await set('2027-01-01T15:00:00+08:00');
  assert.equal(await attr('#meteor-toggle','aria-pressed'),'false');
  await hit('#meteor-toggle');await waitFor('#stage[data-shower]');await enter('text');await wait(600);
  await shot('shower');await post('愿远行的人今夜有星。',false);await command('集星册');
  assert.match(await p.locator('#album-lamps').innerText(),/流星/);await hit('#collection-close');
  await hit('#meteor-toggle');await p.emulateMedia({reducedMotion:'reduce'});await hit('#meteor-toggle');
  const tails=()=>p.locator('#shower i').first().evaluate(e=>e.getBoundingClientRect().x);
  const x=await tails();await wait(480);assert.equal(await tails(),x);
  await hit('#back');await waitFor('main:not([data-world])');await hit('#connect-stars');
  await waitFor('#beads circle:first-child');await hit('#stop-line');
  assert.equal(await p.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length),0);
  pass('流星入册、减弱动态静帧与离散点击');
  await command('橘子',false);await shot('command');await p.keyboard.press('Enter');
  await waitFor('#read-mode');await hit('#read-mode');
  for(const [i,px] of [18,21,25].entries()){
    await hit('[data-size="'+i+'"]');
    assert.equal(await p.locator('.prose').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)),px);
  }await p.reload();
  await waitFor('html[data-paper]');
  r.type=await p.locator('article .prose p').first().evaluate(el=>{
    const s=getComputedStyle(el);return [s.fontSize,s.lineHeight,s.color];
  });
  assert.deepEqual(r.type.slice(0,2),['25px','47.5px']);await shot('paper');
  await p.emulateMedia({media:'print'});assert.equal(await p.locator('article').evaluate(e=>getComputedStyle(e).borderTopStyle),'double');
  await p.emulateMedia({media:'screen'});await command('Now');
  await waitFor('#term-date');await p.waitForFunction(()=>document.querySelector('#term-date').textContent.includes('天'));
  r.sky=await p.locator('.forecast').innerText();assert.match(r.sky,/小寒/);await shot('now');
  pass('阅读三档与记忆、卷轴打印、Now 实时天象');
  assert.deepEqual(errors,[]);
  const response=await p.goto(url+'unmapped/lost/');assert.equal(response.status(),404);
  await waitFor('main a');await shot('lost');await hit('main a');await ready();await waitFor('[data-mode=explore]');
  assert.ok(errors.every(e=>Array.isArray(e)?e[0]===404&&e[1].endsWith('unmapped/lost/'):e.includes('404')),JSON.stringify(errors));
  r.expected404=errors.splice(0);pass('真实 404 与返回');
 }catch(e){await shot('error').catch(()=>{});console.error(errors);throw e}
 finally{save();await p.close()}
}
try{
 for(const phone of [false,true])await test(phone);
 assert.deepEqual(report.privacy.hits,[],'扫描命中，须复核');
}finally{save();await browser.close();server.close()}
