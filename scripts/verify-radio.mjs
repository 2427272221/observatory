// 走完整的 Web Audio 播放时钟，真实跨过三次曲尾。
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
import {preview} from './serve.mjs';
import {tracks} from '../src/components/starmap/music.ts';
import {visit} from './garden-visit.mjs';
import {dest} from './third-visit.mjs';

const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'}),results=[];
async function test(phone){
  const {p,url,ready,enter,back,hit,attr,wait,name,errors}=await visit(browser,server,phone);
  const report={name,errors,records:[],transitions:[]};results.push(report);
  const save=()=>writeFileSync(dest+'/radio.json',JSON.stringify(results,null,2));
  await p.addInitScript(()=>{
    const start=AudioBufferSourceNode.prototype.start;
    window.plays=[];
    AudioBufferSourceNode.prototype.start=function(...args){
      const submitted=this.context.currentTime;
      const result=start.apply(this,args);
      if(this.context instanceof AudioContext&&this.buffer.duration>3){
        const a=this.buffer.getChannelData(0);let peak=0;
        for(const x of a)peak=Math.max(peak,Math.abs(x));
        plays.push({seconds:this.buffer.duration,at:args[0]??submitted,submitted,peak,offset:args[1]??0});
      }
      return result;
    };
  });
  try{
    await p.goto(url+'#stage');await ready();assert.equal(await p.evaluate(()=>probe.contexts),0);
    await hit('#radio-play');
    for(let i=0;i<4;i++){
      const title=tracks[i%3].title;
      await p.waitForFunction(title=>document.getElementById('radio-title').textContent===title&&
        !document.getElementById('broadcast').hidden&&probe.mix()<.16&&probe.level()>.01,title,{timeout:85000});
      await p.waitForFunction(()=>Math.abs(probe.mix()-.14)<.001);
      const record=await p.evaluate(i=>({text:document.getElementById('broadcast').textContent,play:plays.slice(i*2,i*2+2),level:probe.level(),mix:probe.mix()}),i);
      report.records.push(record);save();console.log(name,record);
      const [voice,music]=record.play;
      assert.ok(record.text.includes(title)&&voice.seconds>4&&voice.seconds<11&&voice.peak>.05);
      assert.equal(music.seconds,tracks[i%3].seconds);assert.ok(music.peak>.01);
      assert.ok(Math.abs(voice.at-music.at-.12)<.001,'报幕与曲首偏移异常');
      if(i){
        const prev=report.records[i-1].play.at(-1);
        const gapMs=(music.at-prev.at-prev.seconds)*1000;
        report.transitions.push({title,gapMs,leadMs:(music.at-music.submitted)*1000});save();
        assert.ok(Math.abs(gapMs)<1&&music.submitted<music.at&&voice.submitted<voice.at,'轮播未按采样时钟衔接');
      }
      if(i===0){
        await enter('text');await back();await enter('sound');
        assert.equal(await p.evaluate(()=>plays.filter(s=>s.seconds===36).length),1);
        assert.equal(await attr('#turntable','data-playing'),'true');
        report.afterTravel=await p.evaluate(()=>({title:document.getElementById('radio-title').textContent,mix:probe.mix(),level:probe.music()}));
        assert.equal(report.afterTravel.title,title);
        assert.ok(Math.abs(report.afterTravel.mix-.14)<.001&&report.afterTravel.level>0);
      }
    }
    await wait(720);await hit('#radio-play');await wait(1200);
    report.restored=await p.evaluate(()=>probe.mix());save();
    assert.ok(report.restored>.95);
    const count=await p.evaluate(()=>plays.length);
    await hit('#radio-play');await p.waitForFunction(i=>plays.length>i,count);
    report.resumeSeconds=await p.evaluate(i=>plays[i].offset,count);
    assert.ok(report.resumeSeconds>0);
    await hit('#radio-next');await p.waitForFunction(()=>document.getElementById('radio-title').textContent==='檐下夜航');
    assert.equal(await p.locator('#radio-title').textContent(),tracks[1].title);
    await hit('#soundscape');await p.waitForFunction(()=>probe.level()<.0001);
    assert.equal(await attr('#radio-play','aria-pressed'),'false');
    assert.deepEqual(errors,[]);report.passed=true;
  }finally{save();await p.close()}
}
try{await test(false);await test(true)}finally{await browser.close();server.close()}
