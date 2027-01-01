// 只改浏览器日历。rAF、交互、存储、导出均走实际构建，不向站点加调试入口。
import {chromium} from 'playwright';
import {once} from 'node:events';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {calendar} from './local-calendar.mjs';
import {preview} from './serve.mjs';
import {patterns} from '../src/components/starmap/catalog.ts';
import {afterMonths} from '../src/components/starmap/dates.ts';

for(const [from,n,to] of [
  ['2026-01-31',1,'2026-02-28'],['2028-01-31',1,'2028-02-29'],['2028-02-29',12,'2029-02-28'],
  ['2027-08-31',6,'2028-02-29'],['2026-12-31',1,'2027-01-31']
])assert.equal(afterMonths(new Date(from+'T23:55:00'),n),to);

const out=process.env.WATCH_CAPTURE||'.cache/companions';
mkdirSync(out,{recursive:true});
const server=preview(0);
await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/observatory/';
const browser=await chromium.launch({channel:'chrome'});
const tests=[],errors=[];
async function check(phone){
  const device=phone?'mobile':'desktop';
  const report={device,scenes:[],checks:[],network:0};
  tests.push(report);
  const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},
    hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?2:1,timezoneId:'Asia/Shanghai'});
  p.setDefaultTimeout(45000);
  const cd=await p.context().newCDPSession(p);
  const hit=q=>phone?p.locator(q).tap():p.locator(q).click();
  const read=q=>p.locator(q).textContent();
  const flag=(q,name)=>p.locator(q).getAttribute(name);
  const show=q=>p.locator(q).isVisible();
  const shot=name=>p.screenshot({path:join(out,device+'-'+name+'.png')});
  const mark=message=>{report.checks.push(message);console.log('PASS',device,message)};
  const set=await calendar(p,'2026-07-07T06:30:00+08:00');
  const fixed=date=>set(date+':00+08:00');
  const go=async ()=>{
    if(p.url()===url+'#stage')await p.reload({timeout:90000});
    else await p.goto(url+'#stage',{timeout:90000});
    await p.waitForFunction(()=>document.querySelector('#seed').hidden,null,{timeout:90000});
    assert.equal(await flag('#soundscape','aria-pressed'),'false');
    assert.equal(await read('#signature'),'pub.kk');
    assert.equal(await p.locator('[data-debug],#debug,.debug').count(),0);
    const urls=JSON.parse(await read('#catalog')).flat().map(s=>s.href).sort();
    for(const selector of ['.town-fire','.timeline a']){
      const links=await p.locator(selector).evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href')));
      assert.deepEqual(links.sort(),urls);
    }
    if(urls.length){
      assert.equal(await read('.town-title'),'最近更新');
      assert.equal(await p.locator('.silent').count(),0);
    }else{
      assert.equal(await p.locator('.timeline').count(),0);
      assert.equal(await read('.silent p'),'此星未亮');
    }
  };
  const book=async()=>{await hit('#atlas-button');await hit('#view-book')};
  const expectText=async (q,text)=>assert.equal(await read(q),text);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
  p.on('request',r=>{
    report.network++;
    if(!r.url().startsWith(url)||r.method()!=='GET'||r.postData()||r.url().includes('?'))errors.push('unexpected request '+r.method());
  });
  try{
    await go();
    assert.ok(!await show('#watch-words'));
    const phases=[['06','sweep'],['14','read'],['18','tea'],['21','lantern'],['23','sleep']];
    for(const [hour,pose] of phases){
      await fixed('2026-07-07T'+hour+':30');
      assert.equal(await flag('#keeper','data-shift'),pose);
      const nodes=await p.locator('#keeper .pose').evaluateAll(nodes=>nodes.filter(n=>getComputedStyle(n).display!=='none').map(n=>n.classList[1]));
      assert.deepEqual(nodes,['pose-'+pose]);
      await hit('#keeper');
      const first=await read('#watch-words span');
      await hit('#keeper');assert.notEqual(await read('#watch-words span'),first);
      const info=await read('#watch-words small');
      assert.ok(info.includes(await read('#term'))&&info.endsWith(await read('#weather-name')));
      report.scenes.push({pose,first,info});
      await shot(pose);
    }
    const unique=await p.locator('#keeper').evaluate(button=>{
      const quote=()=>{button.click();return document.querySelector('#watch-words span').textContent};
      return Array.from({length:10},quote);
    });
    assert.equal(new Set(unique).size,9);assert.equal(unique[9],unique[0]);
    assert.ok(unique[0].includes(await read('#term')));
    const sky=new Set();
    for(let i=0;i<4;i++){
      await hit('#weather');await hit('#keeper');sky.add(await read('#weather-name'));
      assert.ok((await read('#watch-words small')).endsWith(await read('#weather-name')));
    }
    assert.equal(sky.size,4);
    mark('五更、节气、四种天气、九句轮换');
    await hit('#pause');
    await p.waitForFunction(()=>{
      const animations=document.getElementById('keeper').getAnimations({subtree:true});
      return animations.length>0&&animations.every(a=>a.playState==='paused');
    });
    await hit('#pause');
    // 缓动尾段会提前进入最后两像素。等穿云完成并交出焦点，再移向萤火，
    // 避免后续 scroll 清空刚设置的散开位移。
    await hit('#guide');
    await p.waitForFunction(()=>scrollY>=innerHeight-2&&document.activeElement===document.getElementById('journal'));
    const layer='#town-scene .summer-town';
    await p.waitForSelector(layer+' .fireflies i');
    // 萤火会漂到文章灯笼上。触摸松手会跟随链接，选取离链接足够远的真实萤火。
    const index=await p.locator(layer+' .fireflies i').evaluateAll(nodes=>{
      const controls=[...document.querySelectorAll('#journal .landing :is(a,button)')]
        .map(el=>el.getBoundingClientRect()).filter(r=>r.width);
      return nodes.findIndex(el=>{
        const b=el.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
        return x>40&&x<innerWidth-40&&y>40&&y<innerHeight-40&&
          controls.every(r=>x<r.left-40||x>r.right+40||y<r.top-40||y>r.bottom+40);
      });
    });
    assert.ok(index>=0,'没有避开文章触点的萤火');
    const fly=p.locator(layer+' .fireflies i').nth(index);
    const position=()=>fly.evaluate(n=>{const b=n.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]});
    const [x,y]=await position();
    if(phone)await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    else await p.mouse.move(x,y);
    await p.waitForFunction(({x,y,layer,index})=>{
      const r=document.querySelectorAll(layer+' .fireflies i')[index].getBoundingClientRect();
      return Math.hypot(r.x+r.width/2-x,r.y+r.height/2-y)>38;
    },{x,y,layer,index},{timeout:3500});
    const [x1,y1]=await position();
    if(phone)await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    report.scatter=Math.hypot(x1-x,y1-y);assert.ok(report.scatter>32,'萤火散开 '+report.scatter);
    await shot('summer');
    assert.equal(new URL(p.url()).hash,'#journal');
    const roof=p.locator(layer+' .cat-route');
    const at=ms=>roof.evaluate((n,ms)=>{
      const a=n.getAnimations()[0];a.pause();a.currentTime=ms;
      const r=n.querySelector('svg').getBoundingClientRect();return [r.x,r.y];
    },ms);
    const [a,b]=await at(0),[c,d]=await at(13000);
    assert.ok(a-c>32&&d-b>32);await shot('roof');
    await fixed('2026-08-31T18:59');assert.ok(!await show(layer+' .fireflies'));
    await fixed('2026-08-31T19:00');assert.ok(await show(layer+' .fireflies'));
    await fixed('2026-09-01T00:00');assert.ok(!await show(layer+' .fireflies'));
    await fixed('2026-07-31T20:00');
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.waitForFunction(layer=>document.querySelector(layer).getAnimations({subtree:true}).length===0,layer);
    assert.ok(!await show(layer+' .fireflies'));await shot('still-cat');
    await hit('.to-map');await p.waitForFunction(()=>scrollY===0);
    assert.equal(await p.locator('#keeper').evaluate(n=>n.getAnimations({subtree:true}).length),0);
    await shot('still-keeper');
    mark('双屋脊、夏夜散开、月份边界、暂停与减弱动态');
    const lines=['八月的风从哪儿来？','留给冬天的灯。','<em>再会</em>'];
    for(const [i,n] of [1,6,12].entries()){
      await hit('#time-star');
      await p.locator('#capsule-line').fill(lines[i]);
      await hit('#bury input[value="'+n+'"]');
      assert.ok((await read('#unseal-day')).startsWith(['2026.08.31','2027.01.31','2027.07.31'][i]));
      await hit('#bury-send');
      assert.ok(!await show('#capsules'));
    }
    await expectText('#time-star span','已寄存');await shot('buried');
    await fixed('2026-08-30T23:59');await go();await hit('#time-star');
    assert.equal(await p.locator('#capsule-list article').count(),3);
    assert.equal(await p.locator('.unseal,#capsule-list p').count(),0);
    for(const line of lines)assert.ok(!(await read('body')).includes(line));
    await fixed('2026-08-31T00:00');await expectText('#time-star span','有信可拆');
    assert.equal(await p.locator('.unseal').count(),1);await hit('.unseal');
    await expectText('#capsule-list p',lines[0]);await shot('opened');await hit('#capsule-close');
    await expectText('#time-star span','已寄存');
    mark('三个期限、跨月到期、手动拆信、刷新重读');
    for(const [i,{id}] of patterns.entries()){
      await hit('#index');await hit('[data-target='+id+']');await p.waitForSelector('[data-arrived='+id+']');
      if(!i){
        assert.ok(await show('#artwork .roof-cat'));
        await p.locator('#light-lamp').press('Enter');await p.locator('#wish-line').fill('一封只留在本机的信。');await hit('#wish-send');
      }
      await hit('#back');await p.waitForSelector('#stage:not([data-world])');
    }
    await book();await hit('#book-years');
    assert.ok(await p.locator('#share-year').isDisabled());
    await expectText('#year-detail','八月　点灯 1　打卡 0　盖印 1');
    await hit('#wall-back');await hit('#book-capsules');await expectText('#capsule-list p',lines[0]);
    await hit('#capsule-close');await hit('#book-seasons');await fixed('2026-12-22T12:00');
    await expectText('#day-name','冬至');await hit('#stamp-today');await hit('#wall-back');await hit('#book-years');
    await expectText('#year-summary','2026 年 · 点灯 1　打卡 1　盖印 1');
    await expectText('#year-detail','十二月　点灯 0　打卡 1　盖印 0');
    await hit('#year-months button:nth-child(8)');
    await expectText('#year-detail','八月　点灯 1　打卡 0　盖印 1');
    await shot('ring');await hit('#share-year');await p.waitForSelector('#save-png[href]');
    assert.ok(!await show('#copy-link')&&!await show('#share-url'));
    await shot('postcard');
    const download=p.waitForEvent('download');await hit('#save-png');
    const file=await download;assert.equal(file.suggestedFilename(),'观星台-2026年轮星环-pub.kk.png');
    const dest=join(out,device+'-year.png');await file.saveAs(dest);
    const {width,height,format}=await sharp(dest).metadata();
    assert.deepEqual([width,height,format],[1080,1620,'png']);
    await hit('#share-close');await hit('#collection-close');
    const before=await p.evaluate(()=>JSON.parse(localStorage.getItem('observatory:visit:v1')));
    assert.equal(Object.keys(before.places).length,8);
    await fixed('2027-12-22T12:00');await go();
    assert.notEqual(before.at,await p.evaluate(()=>JSON.parse(localStorage.getItem('observatory:visit:v1')).at));
    assert.ok(await show('#watch-words'));
    const place=patterns.slice().sort((a,b)=>before.places[b.id]-before.places[a.id])[0];
    assert.ok((await read('#watch-words')).includes(place.name));
    assert.equal((await read('#watch-words')).includes('很久'),before.places[place.id]>=60000);
    await shot('return');await book();assert.ok((await read('#last-visit')).includes('远方'));
    await hit('#book-seasons');await expectText('#day-name','冬至');await hit('#stamp-today');await hit('#wall-back');
    await hit('#book-years');await expectText('#year-summary','2027 年 · 点灯 0　打卡 1　盖印 0');
    await hit('#year-prev');await expectText('#year-summary','2026 年 · 点灯 1　打卡 1　盖印 1');
    await hit('#year-next');await hit('#collection-close');
    mark('点灯、八境盖印、两年冬至、月度汇总、PNG 实际下载、回访');
    await hit('#time-star');await p.locator('.unseal').first().click();
    await p.locator('.unseal').first().click();
    assert.equal(await p.locator('#capsule-list em').count(),0);
    assert.ok((await read('#capsule-list')).includes(lines[2]));
    const remove=p.locator('#capsule-list .forget').first();
    await remove.click();await remove.click();
    assert.equal(await p.locator('#capsule-list article').count(),2);
    await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError')}});
    await p.locator('#capsule-line').fill('手里的字');await hit('#bury-send');
    assert.equal(await p.locator('#capsule-line').inputValue(),'手里的字');
    assert.ok((await read('#capsule-note')).includes('未能保存'));
    await p.evaluate(()=>{Storage.prototype.getItem=()=>{throw new DOMException('blocked','SecurityError')}});
    await hit('#capsule-close');await hit('#time-star');
    assert.ok(await p.locator('#bury-send').isDisabled());await hit('#capsule-close');await hit('#keeper');
    assert.ok(await show('#watch-words'));
    mark('文本原样呈现、二次确认删除、配额与禁用存储');
  }catch(e){await shot('failed').catch(()=>{});throw e}
  finally{await p.close()}
}
try{
  await check(false);await check(true);
  assert.deepEqual(errors,[]);console.log('COMPANIONS PASS');
}finally{
  writeFileSync(join(out,'results.json'),JSON.stringify({chrome:browser.version(),tests,errors},null,2));
  await browser.close();server.close();
}
