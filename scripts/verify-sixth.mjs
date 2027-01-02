// 只在回环静态站运行。用真实触摸、键盘和原生音频时钟核验，不将这些探针装入性能页。
import {chromium} from 'playwright';
import {once} from 'node:events';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {preview} from './serve.mjs';
import {visit} from './garden-visit.mjs';
import {dest,date,hold,waitForTour} from './sixth-visit.mjs';
import {patterns} from '../src/components/starmap/catalog.ts';

const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
const report={chrome:browser.version(),devices:[]};
const save=()=>writeFileSync(dest+'/checks.json',JSON.stringify(report,null,2));
async function run(phone){
  const v=await visit(browser,server,phone);
  const {p,name,wait,hit,text,attr,url,ready,errors,set,descend,ascend,back}=v;
  const record={name,errors,passed:[]};report.devices.push(record);
  const pass=msg=>{record.passed.push(msg);console.log(name,msg);save()};
  const see=selector=>p.waitForSelector(selector,{state:'attached',timeout:13000});
  const shot=id=>p.screenshot({path:dest+'/'+name+'-'+id+'.png'});
  const muted=async()=>assert.equal(await attr('#soundscape','aria-pressed'),'false');
  const entry=()=>p.evaluate(()=>localStorage.getItem('observatory:entrance:v1'));
  const marker=()=>p.evaluate(()=>localStorage.getItem('observatory:album:v1:still'));
  const inspect=async()=>p.evaluate(()=>[...document.querySelectorAll('header button,#sky-strip button,.tools button,.label')].flatMap(b=>{
    const r=b.getBoundingClientRect();
    if(!r.width||getComputedStyle(b).visibility==='hidden')return [];
    const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    return !b.contains(hit)||r.right>innerWidth+1||r.left< -1?[[b.id||b.dataset.id,hit?.id||hit?.tagName]]:[];
  }));
  await p.addInitScript(()=>{
    const ramp=AudioParam.prototype.exponentialRampToValueAtTime,target=AudioParam.prototype.setTargetAtTime;
    window.heard={rises:0,gains:[]};
    AudioParam.prototype.exponentialRampToValueAtTime=function(value,...rest){
      if(value===586)heard.rises++;
      return ramp.call(this,value,...rest);
    };
    AudioParam.prototype.setTargetAtTime=function(value,time,constant){
      if(constant===.09&&value>0)heard.gains.push([time,value]);
      return target.call(this,value,time,constant);
    };
    window.seen=[];
    new MutationObserver(records=>{
      for(const r of records)for(const n of r.addedNodes){
        if(n.classList?.contains('cipher'))seen.push([n.closest('[id]')?.id,n.dataset.code,n.parentElement?.textContent]);
      }
    }).observe(document,{subtree:true,childList:true});
  });
  try{
    await p.goto(url);await ready();await muted();
    assert.equal(await p.evaluate(()=>probe.contexts),0);
    await shot('admission');await hit('#enter-silent');assert.equal(await entry(),'silent');
    await hit('#skip');await see('[data-mode=explore]');await muted();
    assert.equal(await p.evaluate(()=>probe.contexts),0);
    await p.reload();await ready();assert.ok(await p.isHidden('#entry-choice'));
    await hit('#opening-sound');await hit('#ignite');await hit('#skip');
    await see('[data-mode=explore]');assert.equal(await entry(),'sound');
    await p.reload();await ready();await muted();assert.equal(await p.evaluate(()=>probe.contexts),0);
    await hit('#ignite');await hit('#skip');await see('[data-mode=explore]');
    await p.waitForFunction(()=>probe.level?.()>.0005);assert.equal(await attr('#soundscape','aria-pressed'),'true');
    await wait(650);assert.deepEqual(await inspect(),[]);
    assert.equal(await p.locator('.timeline .notice').count(),24);
    pass('默认静音、两种入园偏好、手势恢复、pub.kk 与 24 项占位');
    const cancel=await hold(v);await wait(630);await cancel(true);await wait(210);
    assert.equal(await attr('#stage','data-charge'),null);assert.equal(await attr('#stage','data-world'),null);
    await hit('#home');
    const release=await hold(v);await see('[data-charge=gather]');await wait(1420);
    await shot('gather');await release();await see('[data-charge=burst]');await wait(170);await shot('wave');
    assert.match(await text('#watch-words'),/星潮/);assert.equal(await attr('#stage','data-world'),null);
    assert.ok(await p.evaluate(()=>heard.rises>=2&&probe.bells>=1));
    pass('拖动或取消无爆发，真长按升调、星轨、暗星与守夜人');
    await p.keyboard.press('Shift');await wait(2250);assert.equal(await p.locator('#still-night').count(),0);
    await see('#still-night[data-step="1"]');await see('#still-night[data-step="2"]');
    await see('#still-night[data-step="3"]');await see('#still-night[data-step="4"]');
    await shot('still');assert.ok(await marker());
    await p.mouse.move(42,193);assert.equal(await p.locator('#still-night').count(),0);
    await hit('#atlas-button');await hit('#view-book');assert.ok(await p.isVisible('#still-mark'));
    assert.equal(await text('#still-mark time'),await marker());await hit('#collection-close');
    await descend();await see('#town-scene #still-night[data-step="4"]');await shot('town');
    await ascend();assert.equal(await p.locator('#still-night').count(),0);
    pass('三秒后分四步揭示，星图和小镇移动即隐，静夜印入册');
    await p.mouse.move(30,317);
    await p.evaluate(()=>seen.length=0);
    const r=await p.locator('.label[data-id=life]').boundingBox();
    await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await wait(540);
    assert.ok(await p.evaluate(()=>seen.some(([key])=>key==='labels')));
    assert.equal(await text('.label[data-id=life]'),'生活');
    for(const id of ['life','visual']){
      await p.evaluate(()=>seen.length=0);
      await v.enter(id);await wait(550);
      assert.equal(await text('#detail-name'),patterns.find(p=>p.id===id).name);
      assert.ok(await p.evaluate(()=>seen.some(([key])=>key==='detail-name')));
      if(id==='life')assert.ok(await p.evaluate(()=>seen.some(([key])=>key==='folio')));
      assert.equal(await p.locator('.cipher').count(),0);
      if(id==='life')await back();
    }
    pass('题签悬停、逐字题名与星表解码，原文和阅读顺序不变');
    record.plants=[];
    for(const [month,species] of [[1,'松'],[3,'梅'],[4,'梅'],[6,'荷'],[10,'桂'],[11,'桂'],[12,'松']]){
      await set(date(month));await wait(80);
      const data=await p.evaluate(()=>[...document.querySelectorAll('.botany')].map(box=>{
        const c=box.querySelector('canvas'),r=box.getBoundingClientRect();
        const rgba=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        let coverage=0;for(let j=3;j<rgba.length;j+=4)coverage+=Number(rgba[j]>20);
        return {name:box.dataset.plant,box:r.width*r.height/(innerHeight*innerWidth),ink:coverage*4/rgba.length};
      }));
      assert.equal(data.length,2);assert.ok(data.every(s=>s.name===species&&s.box>0&&s.box<.5&&s.ink>.01&&s.ink<.5),JSON.stringify(data));
      record.plants.push({month,data});
      if([1,3,6,10].includes(month))await shot('garden-'+month);
    }
    await back();pass('七个月份，两处纯代码花木，核验轮廓、墨量与留白');
    await hit('#definition');record.resolution=[];
    for(const [i,q] of ['轻盈','均衡','精细'].entries()){
      await hit('[data-quality="'+q+'"]');await hit('#definition-close');await wait(330);
      const width=await p.evaluate(()=>document.querySelector('#sky').width);
      if(i)assert.ok(width>record.resolution[i-1]);
      record.resolution.push(width);if(i!==2)await hit('#definition');
    }
    await p.goto(url+'#stage');await p.reload();await ready();await muted();
    assert.equal(await attr('#stage','data-quality'),'high');assert.ok(await marker());
    await hit('#definition');await hit('[data-quality="均衡"]');await hit('#definition-close');
    pass('三档真实绘制尺寸、选项和静夜印跨刷新保留');
    await hit('#auto-tour');
    record.worlds=[];
    for(const {id,name:title} of patterns){
      await waitForTour(p,id);await wait(1100);
      assert.equal(await attr('#stage','data-world'),id);
      assert.equal(await text('#tour-title'),title);
      assert.equal(await attr('#turntable','data-playing'),'true');
      const sel=id==='visual'?'#mountains':'#micro';
      const transform=await p.locator(sel).evaluate(el=>el.style.transform);
      await wait(175);assert.notEqual(await p.locator(sel).evaluate(el=>el.style.transform),transform);
      record.worlds.push(id);save();
    }
    record.crossfade=await p.evaluate(()=>heard.gains.some(([t,v],i,a)=>v>.015&&v<.028&&a.slice(i+1,i+6).some(([s,u])=>s===t&&u>.015&&u<.028&&Math.abs(u*u+v*v-.032**2)<1e-6)));
    assert.ok(record.crossfade);
    if(phone)await p.touchscreen.tap(122,222);else await p.mouse.move(250,240);
    await see('main:not([data-cruise])');await muted();assert.equal(await p.isVisible('#journey'),false);
    await hit('#radio-play');await see('#turntable[data-playing=true]');await hit('#auto-tour');await wait(350);
    await p.keyboard.press('Escape');assert.equal(await attr('#radio-play','aria-pressed'),'true');
    await hit('#soundscape');await muted();pass('八境顺序、相机缓移、等功率交叉淡化、中断与原电台恢复');
    if(!phone){
      await p.focus('#home');await p.keyboard.down('Space');await see('[data-charge=gather]');
      await p.keyboard.up('Space');await see('[data-charge=burst]');await p.keyboard.press('Enter');
      await see('main:not([data-charge])');
      await hit('#auto-tour');await wait(500);await p.mouse.wheel(0,126);
      await see('main:not([data-cruise])');await muted();
      pass('空格蓄势后回车归位，滚轮打断自动巡游');
    }
    await p.emulateMedia({reducedMotion:'reduce'});await wait(120);
    await hit('#home');const count=await p.evaluate(()=>heard.rises);
    const finish=await hold(v);await wait(850);assert.equal(await attr('#stage','data-charge'),null);
    await finish();await see('[data-charge=lit]');assert.equal(await p.evaluate(()=>heard.rises),count);
    assert.equal(await p.isVisible('#echo'),false);
    await p.evaluate(()=>seen.length=0);
    await v.enter('life');assert.equal(await p.evaluate(()=>seen.length),0);await back();
    const before=await p.locator('.label').first().evaluate(el=>el.style.transform);
    await hit('#auto-tour');await waitForTour(p,'make');assert.ok(await p.isHidden('#journey'));
    assert.equal(await attr('#turntable','data-playing'),'true');
    assert.equal(await p.locator('.label').first().evaluate(el=>el.style.transform),before);
    await p.keyboard.press('Escape');await muted();
    pass('减弱动态时长按只显结果、题字直显、八境只播声音');
    // 单独的新页面限制帧回调频率，只验证建议界面，不能用于性能计分。
    {
      await p.emulateMedia({reducedMotion:'no-preference'});
      await p.addInitScript(()=>{
        const native=requestAnimationFrame;
        window.requestAnimationFrame=callback=>native(function slow(t){
          if(document.querySelector('main[data-mode="explore"]')&&t<(slow.start??=t)+34)native(slow);
          else callback(t);
        });
      });
      await p.reload();await ready();await v.enter('sound');
      await see('#frame-advice:not([hidden])');
      assert.equal(await attr('#stage','data-quality'),'standard');
      assert.equal(await p.evaluate(()=>localStorage.getItem('observatory:quality:v1')),'standard');
      assert.ok(await p.locator('#frame-advice').evaluate(el=>getComputedStyle(el).pointerEvents==='none'));
      const controls=p.locator('#turntable [data-track]');
      assert.equal(await controls.count(),3);
      assert.ok(await controls.evaluateAll(nodes=>nodes.every(n=>{
        const r=n.getBoundingClientRect();return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      })));
      await hit('#definition');assert.ok(await p.isHidden('#frame-advice'));
      assert.equal(await attr('#stage','data-quality'),'standard');await hit('#definition-close');
      pass('低帧提示可穿透，三曲均可点，未自动改档');
    }
    assert.deepEqual(errors,[]);
  }catch(e){await shot('failure').catch(()=>{});throw e}finally{save();await p.close()}
}
try{
  for(const phone of [false,true])await run(phone);
  report.passed=true;
}finally{save();await browser.close();server.close()}
