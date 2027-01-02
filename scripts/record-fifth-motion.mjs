// 单独录制巡游与缎带，不运行性能采样。保留 Chrome 实际投递帧的间隔及章节内长停顿。
import {chromium} from 'playwright';
import {once} from 'node:events';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {preview} from './serve.mjs';
import {visit} from './garden-visit.mjs';
import {gestures,dest,chapters} from './fifth-visit.mjs';
import {encode} from './encode-3c.mjs';
const out=dest+'/motion';
mkdirSync(out);mkdirSync('.cache',{recursive:true});
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const server=preview(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
const report={artist:'pub.kk',chrome:browser.version(),build:hash('dist/sw.js'),audio:false,devices:[]};
async function record(phone){
  const v=await visit(browser,server,phone,'verify');
  const {p,name,url,hit,wait,ready,errors,text}=v;
  const {cd,center,drag,reach}=await gestures(v);
  const frames=[],scenes=[],marks=[];
  cd.on('Page.screencastFrame',({data,metadata,sessionId})=>{
    cd.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
    frames.push({time:metadata.timestamp,data:Buffer.from(data,'base64')});
  });
  const start=title=>scenes.push({title,seconds:frames.length?(Date.now()/1000-frames[0].time):0});
  const stamp=()=>marks.push(Date.now()/1000);
  await p.goto(url+'#stage');await ready();await p.evaluate(()=>document.fonts.ready);
  await hit('#start-tour');await reach(0);await wait(2000);
  assert.equal(await p.locator('.silk-card .notice').count(),24);
  await p.evaluate(()=>{
    const tour=document.getElementById('journey');
    window.route=[tour.dataset.chapter];
    new MutationObserver(()=>window.route.push(tour.dataset.chapter)).observe(tour,{attributeFilter:['data-chapter']});
  });
  start('巡游 · 十二章');
  await cd.send('Page.startScreencast',{format:'jpeg',quality:90,everyNthFrame:1});
  await wait(450);assert.ok(frames.length>0);
  stamp();await hit('#tour-rail button:last-child');await reach(11);stamp();
  assert.deepEqual(await p.evaluate(()=>window.route),chapters.map((_,i)=>String(i)));
  await wait(520);await hit('#stop-tour');
  start('缎带 · 二十四篇');
  await hit('#atlas-button');await hit('#view-ribbon');await wait(1100);
  const [x,y]=await center('.silk'),d=phone?107:346;
  stamp();
  await drag([x+d,y],[x-d,y],31,16);
  await wait(510);assert.notEqual(await text('#silk-position'),'01 / 24');
  if(phone)await drag([x+d,y],[x-d,y],27,16);
  else{
    await p.mouse.move(x,y);
    for(let i=0;i<26;i++){await p.mouse.wheel(0,54);await wait(46)}
  }
  await wait(650);stamp();await wait(340);
  const end=Date.now()/1000;
  await cd.send('Page.stopScreencast');
  assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>probe.contexts),0);
  await p.context().close();
  const times=frames.map(f=>+(1000*(f.time-frames[0].time)).toFixed(3));
  const video=encode(out,name,frames,end,scenes);
  const {width,height}=video.streams[0],duration=+video.format.duration;
  const file=out+'/'+name+'.mp4';
  const device={name,width,height,duration,frames:frames.length,sha256:hash(file),scenes,times};
  const thumbs=[];
  for(const [i,scene] of scenes.entries()){
    const begin=marks[2*i]-frames[0].time,stop=marks[2*i+1]-frames[0].time;
    const segment=times.filter(t=>t>=begin*1000&&t<=stop*1000);
    const gaps=segment.slice(1).map((v,j)=>v-segment[j]).sort((a,b)=>a-b);
    const stats={begin,stop,frames:segment.length,p95:gaps[Math.floor(gaps.length*.95)],max:gaps.at(-1),over100:gaps.filter(x=>x>100).length};
    assert.ok(segment.length>20);scene.input=stats;
    console.log(name,scene.title,JSON.stringify(stats));
    scene.checks=[];
    for(const pct of [.12,.28,.48,.65,.82,.94]){
      const target=(begin+(stop-begin)*pct)*1000;
      const index=times.findLastIndex(t=>t<=target);
      const at=(times[index]+times[index+1])/2000;
      const decoded=execFileSync('ffmpeg',['-v','error','-ss',String(at),'-i',file,'-frames:v','1','-f','image2pipe','-vcodec','png','-'],{windowsHide:true,maxBuffer:16000000});
      const thumb=b=>sharp(b).resize(160,160,{fit:'fill'}).removeAlpha().raw().toBuffer();
      const image=await thumb(decoded);
      let difference=Infinity,matched=-1;
      for(let j=Math.max(0,index-2);j<=Math.min(index+2,frames.length-1);j++){
        const src=await thumb(frames[j].data);
        const error=image.reduce((s,v,k)=>s+Math.abs(v-src[k]),0)/image.length;
        if(error<difference){difference=error;matched=j}
      }
      assert.ok(difference<5,JSON.stringify({at,difference}));
      scene.checks.push({at,matched,difference:+difference.toFixed(3)});
      thumbs.push(await sharp(decoded).resize(phone?185:400).jpeg({quality:93}).toBuffer());
    }
  }
  const {width:w,height:h}=await sharp(thumbs[0]).metadata(),cols=phone?6:3;
  await sharp({create:{width:w*cols,height:h*thumbs.length/cols,channels:3,background:'#030819'}})
    .composite(thumbs.map((input,j)=>({input,left:j%cols*w,top:Math.floor(j/cols)*h}))).jpeg({quality:93}).toFile(out+'/'+name+'.jpg');
  report.devices.push(device);
  writeFileSync(out+'/review.json',JSON.stringify(report,null,2));
}
try{
  await record(false);await record(true);
  assert.equal(report.build,hash('dist/sw.js'));
  const films=report.devices.map(({name,scenes})=>'<section><h2>'+(name==='mobile'?'触屏模拟':'桌面')+'</h2><video controls muted playsinline preload="metadata" src="'+name+'.mp4"></video><div>'+
    scenes.map(s=>'<button onclick="const v=this.parentNode.previousElementSibling;v.currentTime='+s.seconds+';v.play()">'+s.title+'</button>').join('')+
    '</div><a href="'+name+'.jpg">查看解码画面</a></section>');
  writeFileSync(out+'/index.html','<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>观星台 · 动效复核</title><style>body{background:#061125;color:#fff1cc;font:16px/1.6 serif;margin:4vw}main{display:flex;flex-wrap:wrap;gap:2rem}section{flex:1 1 320px;min-width:0}video{width:100%;height:52vh;background:#030715}button,a{font:inherit;color:#ffdb90;padding:.6em;background:none;border:0;cursor:pointer}button:hover{text-decoration:underline}</style><h1>观星台　·　pub.kk</h1><p>长卷巡游与缎带画廊　/　无声实录　/　<a href="review.json">实收帧时间与解码复核</a></p><main>'+films.join('')+'</main></html>');
}finally{await browser.close();server.close()}