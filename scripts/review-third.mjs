import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import sharp from 'sharp';
import {chromium} from 'playwright';
import {dest as third} from './third-visit.mjs';
const fourth=process.argv.includes('--fourth');
const fifth=process.argv.includes('--fifth');
const sixth=process.argv.includes('--sixth');
const count=sixth?10:fifth?18:8;
const dest=sixth?(process.env.SIXTH_CAPTURE||'artifacts/batch6/local'):fifth?(process.env.FIFTH_CAPTURE||'artifacts/batch5/local'):fourth?(process.env.FOURTH_CAPTURE||'artifacts/batch4/local'):third;
const label=sixth?'批六':fifth?'批五':fourth?'批四':'批三';
const index=['desktop','mobile'].map(name=>JSON.parse(readFileSync(dest+'/'+name+'.json','utf8')));
const history={artist:'pub.kk',files:{},chapters:[],layouts:[]};
const hash=file=>{history.files[file]={bytes:statSync(dest+'/'+file).size,sha256:createHash('sha256').update(readFileSync(dest+'/'+file)).digest('hex')}};
const save=()=>writeFileSync(dest+'/review.json',JSON.stringify(history,null,2));
const chapters=[];
const figures=[];
for(const info of index){
  const {name,scenes,capture,media}=info;
  assert.ok(info.passed&&scenes.length===count&&capture.length===count);
  const video=media.streams.find(s=>s.codec_type==='video');
  const audio=media.streams.find(s=>s.codec_type==='audio');
  const gap=Math.abs(+video.duration-Number(audio.duration));
  assert.ok(gap<.06);assert.equal(media.chapters.length,count);
  assert.ok(info.source.codec_name.startsWith('pcm_'));
  execFileSync('ffmpeg',['-nostdin','-v','error','-xerror','-i',dest+'/'+name+'.mp4','-map','0:v','-map','0:a','-f','null','-'],{windowsHide:true});
  hash(name+'.mp4');
  if(sixth){
    assert.deepEqual(info.worlds,['life','make','research','visual','image','sound','text','far']);
    assert.deepEqual(scenes.map(s=>s.id),['entry','charge','decode','still','cruise','plum','lotus','osmanthus','pine','quality']);
    assert.ok(scenes.every(s=>s.error<5));
    assert.equal(new Set(info.resolution).size,3);
  }else if(fifth){
    assert.ok(info.seal&&info.ink&&scenes.every(s=>s.error<5));
    assert.equal(new Set(scenes.map(s=>s.id)).size,count);
    assert.deepEqual(scenes.slice(0,12).map(s=>s.id),Array.from({length:12},(_,i)=>'tour-'+i));
  }else if(!fourth){
    hash(name+'-constellation.png');
    const card=await sharp(dest+'/'+name+'-constellation.png').metadata();
    assert.deepEqual([card.width,card.height],[1080,1620]);
  }else{
    assert.ok(info.gate.isolated&&info.offline&&scenes.every(s=>s.error<5));
    hash(name+'-update.png');
    assert.equal(info.gate.url,'https://2427272221.github.io/lung-immune-atlas/');
  }
  const links=[];
  for(const [i,item] of capture.entries()){
    const src=item.screenshot;
    hash(src);
    const img=sharp(dest+'/'+src),{width,height}=await img.metadata();
    assert.equal(width,video.width);assert.equal(height,video.height);
    const stats=await img.stats();
    assert.ok(stats.channels[0].stdev>5,src+' 画面接近空白');
    const {title,seconds}=scenes[i];
    const chapter=media.chapters[i];
    assert.equal(chapter.tags.title,title);
    assert.ok(Math.abs(+chapter.start_time-seconds)<.02);
    assert.ok(item.at>=+chapter.start_time&&item.at<+chapter.end_time,src+' 截图越过成片章节边界');
    const time=Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
    links.push('<button data-time="'+seconds+'"><small>'+time+'</small> '+title+'</button>');
    figures.push('<figure><a href="'+src+'"><img width="'+width+'" height="'+height+'" src="'+src+'" alt="'+title+'"></a><figcaption>'+title+'</figcaption></figure>');
  }
  history.chapters.push({device:name,width:video.width,height:video.height,seconds:video.duration,frames:info.frames,chapterCount:scenes.length,audio:audio.codec_name,gapMs:gap*1000});
  const extra=sixth||fifth?'':fourth?'<a href="'+name+'-update.png">守夜人更新提示 ↗</a>':'<a href="'+name+'-constellation.png">渡月舟 · 原尺寸卡片 ↗</a>';
  chapters.push('<section><h2>'+(name==='desktop'?'桌面':'触屏模拟')+'<small>'+video.width+' × '+video.height+'</small></h2><video controls muted playsinline preload="metadata" src="'+name+'.mp4"></video><nav>'+links.join('')+'</nav>'+extra+'</section>');
}
writeFileSync(dest+'/index.html',`<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>观星台 · ${label}验收 · pub.kk</title>
<style>
*{box-sizing:border-box}body{background:#071324;color:#ffe6ba;font:16px/1.75 STSong,SimSun,serif;margin:5vh auto;width:min(95%,1290px)}
h1,h2{font-weight:400;letter-spacing:.12em}h1{border-top:1px solid #f1bb7a66;padding-top:18px}small{letter-spacing:.04em;color:#c29c64;font:13px monospace;margin:0 8px}
p{color:#d4ddea}main{display:grid;grid-template-columns:1.65fr 1fr;gap:24px}video{background:#010719;width:100%;height:min(42vw,530px);object-fit:contain}
nav,.gallery{display:grid;grid-template-columns:repeat(2,1fr);gap:6px;margin:12px 0}
button,a{background:none;border:0;color:inherit;text-align:left;line-height:1.6;cursor:pointer}
button{padding:8px 0;border-bottom:1px solid #ebba6844}button:hover,a:hover{color:#fff9df;background:#374257}section{min-width:0}figure{margin:0}
.gallery{grid-template-columns:repeat(4,1fr);gap:24px 12px}.gallery img{display:block;width:100%;height:auto}
@media(max-width:860px){main{grid-template-columns:1fr}.gallery{grid-template-columns:1fr 1fr}video{height:auto;max-height:72vh}}
</style><h1>观星台 <small>${label}　/　pub.kk</small></h1><p>点选章节跳转，播放器默认静音。${sixth?'开启声音可听星潮、守夜人报幕与八境声景。四季采用本地月份模拟。':'打开音量可听守夜人报幕与三首曲子。'}</p><main>${chapters.join('')}</main>
<h2>${sixth?'十':fifth?'十八':'八'}章留影</h2><div class="gallery">${figures.join('')}</div>
<script>document.querySelectorAll('section').forEach(s=>{const v=s.querySelector('video');s.querySelectorAll('button').forEach(b=>b.onclick=()=>{v.currentTime=Number(b.dataset.time);v.play()});v.onplay=()=>document.querySelectorAll('video').forEach(o=>{if(o!==v)o.pause()})})</script></html>`);
const browser=await chromium.launch({channel:'chrome'});
try{
  for(const width of [1440,390]){
    const p=await browser.newPage({viewport:{width,height:900}});
    await p.goto(pathToFileURL(resolve(dest,'index.html')).href);
    await p.waitForFunction(()=>[...document.querySelectorAll('video')].every(v=>v.readyState>0));
    const l=await p.evaluate(async()=>{
      await Promise.all([...document.images].map(im=>im.decode()));
      return {width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,muted:[...document.querySelectorAll('video')].every(v=>v.muted),
        shots:[...document.images].filter(i=>i.naturalWidth===+i.getAttribute('width')&&i.naturalHeight===+i.getAttribute('height')).length};
    });
    assert.ok(l.muted&&l.overflow===0&&l.shots===2*count,JSON.stringify(l));history.layouts.push(l);
    l.seeks=0;
    for(const [i,s] of (await p.locator('section').all()).entries()){
      for(const [j,b] of (await s.locator('button').all()).entries()){
        await b.click();
        const time=await s.locator('video').evaluate(v=>{v.pause();return v.currentTime});
        assert.ok(Math.abs(time-index[i].scenes[j].seconds)<.5,'章节跳转失败 '+i+' / '+j);
        l.seeks++;
      }
    }
    assert.equal(l.seeks,2*count);
    await p.close();
  }
  history.passed=true;console.log('PASS',history.chapters,history.layouts);
}finally{save();await browser.close()}
