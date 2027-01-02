// 探针只用于专项回归，正式原生帧率测量不加载本文件。
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {once} from 'node:events';
import {writeFileSync} from 'node:fs';
import {preview} from './serve.mjs';
import {gestures,dest} from './fifth-visit.mjs';
import {visit} from './garden-visit.mjs';
const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
const rows=[];
try{
  for(const phone of [false,true]){
    const v=await visit(browser,server,phone,'verify');
    const {p,name,ready,hit,wait,url,errors,viewport}=v;
    const {reach,drag,center}=await gestures(v);
    const row={name,errors};rows.push(row);
    await p.addInitScript(()=>{
      window.counts={moving:0,live:0};
      for(const key of ['drawArrays','drawElements','drawArraysInstanced']){
        const proto=WebGL2RenderingContext.prototype,raw=proto[key];
        proto[key]=function(...args){
          const stage=document.getElementById('stage');
          if(stage?.hasAttribute('data-travelling'))window.counts.moving++;
          if(this.canvas.parentElement?.id==='artwork')window.counts.live++;
          return raw.apply(this,args);
        };
      }
    });
    await p.goto(url+'#stage');await ready();
    await hit('#start-tour');await wait(2500);await hit('#tour-rail button:last-child');
    await p.waitForSelector('#journey[data-chapter="4"]');
    row.attached=await p.locator('#artwork canvas').count();
    assert.equal(row.attached,2);
    await hit('#tour-rail button:nth-of-type(3)');await reach(2);
    await p.waitForSelector('#stage:not([data-travelling],[data-writing])');
    const a=await p.evaluate(()=>window.counts);await wait(460);
    row.afterDock=await p.evaluate(n=>window.counts.live-n,a.live);
    row.inTransit=a.moving;
    assert.equal(row.inTransit,0);assert.ok(row.afterDock>0);
    await hit('#tour-rail button:nth-of-type(9)');
    await p.waitForSelector('#journey[data-chapter="5"]');
    await p.setViewportSize({width:viewport.height,height:viewport.width});
    await reach(8);
    row.resized=await p.locator('#artwork canvas').first().evaluate(el=>[el.width,el.height]);
    assert.deepEqual(row.resized,[viewport.height,viewport.width].map(x=>x*(phone?2:1)));
    await hit('#tour-prev');await wait(195);await p.keyboard.press('Escape');
    assert.equal(await p.locator('#artwork canvas,.tour-valley,#stage[data-travelling],#stage[data-tour]').count(),0);
    await p.setViewportSize(viewport);await wait(400);
    await hit('#atlas-button');await hit('#view-ribbon');
    const [x,y]=await center('.silk');
    await drag([x+65,y],[x-125,y]);await wait(1400);
    row.cards=await p.locator('.silk-card:visible').count();
    assert.ok(row.cards>0&&row.cards<10);
    assert.equal(await p.locator('.silk.moving,.silk.held').count(),0);
    await hit('#collection-close');await hit('#night-map');
    await p.evaluate(()=>{for(let j=0;j<80;j++)document.getElementById('night-walk').dispatchEvent(
      new PointerEvent('pointermove',{clientX:innerWidth*.26,clientY:innerHeight*.65,pointerType:'mouse',bubbles:true}))});
    await wait(450);
    row.reveal=await p.locator('.encounter').evaluateAll(els=>els.map(e=>Number(getComputedStyle(e).opacity)));
    assert.deepEqual(row.reveal,[0,1,0,0]);
    assert.ok(await p.locator('.night-glass,.encounter,.hand-lamp').evaluateAll(els=>els.every(e=>getComputedStyle(e).willChange==='auto')));
    await hit('#stop-night');
    await p.evaluate(()=>{for(let i=0;i<5;i++)document.getElementById('touch-moon').click()});
    await p.waitForSelector('#eclipse canvas.corona');await wait(370);
    await p.keyboard.press('Escape');await wait(220);
    assert.equal(await p.locator('#stage[data-eclipsed],#eclipse canvas.corona').count(),0);
    assert.equal(await p.locator('#stage').evaluate(e=>e.style.transform+e.style.opacity),'');
    assert.equal(await p.evaluate(()=>probe.contexts),0);assert.deepEqual(errors,[]);
    console.log(row);await p.close();
  }
}finally{
  writeFileSync(dest+'/motion-checks.json',JSON.stringify(rows,null,2));
  await browser.close();server.close();
}