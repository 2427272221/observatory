// 独立验证 8 境、窄屏、横屏的英文题签和触控点，记录实测字号与叶片清晰度。
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from './serve.mjs';
import {once} from 'node:events';
import {mkdirSync,writeFileSync} from 'node:fs';
import {names,poems} from '../src/components/starmap/english.ts';
import {ids} from '../src/components/starmap/catalog.ts';
import {calendar} from './local-calendar.mjs';
const out=process.env.FOURTH_CAPTURE||'artifacts/batch4/local';
mkdirSync(out,{recursive:true});
const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
const url='http://127.0.0.1:'+server.address().port+'/observatory/#stage';
const data=[];
try{
  for(const [width,height] of [[1440,900],[1280,720],[1024,768],[768,1024],[430,932],[390,844],[360,740],[320,640],[844,390],[667,375]]){
    const touch=width<1024;
    const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:touch?2:1,reducedMotion:'reduce',timezoneId:'Asia/Shanghai'});
    await calendar(p,'2027-01-01T19:30:00+08:00');
    await p.goto(url);await p.waitForFunction(()=>document.getElementById('seed').hidden);
    await p.evaluate(()=>document.fonts.ready);
    const record={width,height,issues:[],worlds:[]};data.push(record);
    record.quality=await p.evaluate(()=>({
      dpr:devicePixelRatio,labels:[...document.querySelectorAll('.label span')].map(el=>getComputedStyle(el).fontSize),
      boughs:[...document.querySelectorAll('#shore :is(.bough,.old-pine,.thicket)')].map(el=>[el.id||el.tagName,el.naturalWidth||el.viewBox.baseVal.width,el.getBoundingClientRect().width,getComputedStyle(el).filter]),
      sky:[document.querySelector('#sky').width,document.querySelector('#sky').height]
    }));
    assert.ok(record.quality.boughs.every(([,w,x,filter])=>w>0&&x>0&&!filter.includes('blur')));
    const inspect=async selectors=>p.evaluate(selectors=>[...document.querySelectorAll(selectors)].flatMap(b=>{
      const r=b.getBoundingClientRect(),s=getComputedStyle(b);
      if(!r.width||!r.height||s.visibility==='hidden'||s.opacity==='0')return [];
      const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      const clipped=r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5;
      const cover=b.matches('button,a')&&!b.contains(hit);
      return clipped||cover?[[b.id||b.dataset.id||b.className,clipped?'clipped':'covered by '+(hit?.id||hit?.className),[r.x,r.y,r.width,r.height].map(Math.round)]]:[];
    }),selectors);
    await p.keyboard.press('Alt+l');await p.waitForSelector('[data-english]');await p.waitForTimeout(100);
    record.issues.push(...await inspect('.label:not([inert]),#index,#radio-play'));
    for(const [i,id] of ids.entries()){
      await p.locator('#index').click();await p.locator('[data-target='+id+']').click();
      await p.waitForSelector('[data-arrived='+id+']');await p.waitForTimeout(50);
      assert.equal(await p.innerText('#detail-name'),names[i]);assert.equal(await p.innerText('#verse'),poems[18][i]);
      const issues=await inspect('#detail-name,#verse,#open-notes,#back,#pins a,.lantern');
      record.worlds.push([id,issues]);
      if(issues.length)record.issues.push([id,issues]);
      if(['research','far'].includes(id)){
        await p.locator('#open-notes').click();await p.waitForSelector('#sky-notes[open]');
        const overflow=await p.locator('.shelf-page').evaluate(el=>el.scrollWidth-el.clientWidth);
        if(overflow>1)record.issues.push([id,'notes overflow',overflow]);
        await p.keyboard.press('Escape');
      }
      await p.keyboard.press('Escape');await p.waitForSelector('main:not([data-world])');
    }
    console.log(width,height,JSON.stringify(record.issues));
    await p.close();
    writeFileSync(out+'/layout.json',JSON.stringify(data,null,2));
  }
  assert.ok(data.every(s=>!s.issues.length),'存在超界或遮挡，详见 layout.json');
}finally{await browser.close();server.close()}
