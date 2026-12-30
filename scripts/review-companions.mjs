// 生成可双击打开的本地验收页。章节取自录屏时间戳，播放和图片不依赖网络。
import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {chromium} from 'playwright';

const out='artifacts/3c-companions',audit={devices:{},site:{}};
const records=['desktop','mobile'].map(name=>JSON.parse(readFileSync(join(out,name+'.json'),'utf8')));
assert.deepEqual(records[0].scenes.map(s=>s.id),records[1].scenes.map(s=>s.id));
// 汇总同一份构建的原生采样。没有测量记录时只渲染录屏，不能据编码帧率推定达标。
const fileText=file=>existsSync(join(out,file))?readFileSync(join(out,file),'utf8'):'';
const steps=fileText('acceptance/steps.log');
const measurement=fileText('acceptance/measure-final/measure.json');
const previous=fileText('acceptance/measure/measure.json');
const links=[
  ['守夜人句库.md','守夜人句库'],['HANDOFF.md','交接记录'],
  ['acceptance/verify-final.log','完整验收日志'],['acceptance/measure-final/measure.json','原始帧时间'],
  ['acceptance/dist.sha256','构建校验值']
].filter(([file])=>existsSync(join(out,file))).map(([file,title])=>`<a target="_blank" href="${file}">${title}</a>`).join('');
function frameSummary(){
  if(!measurement)return '';
  const {rates,layout,errors}=JSON.parse(measurement);
  const old=previous?JSON.parse(previous).rates:[];
  const scenes=['守夜人','小镇猫与流萤','生活境夏夜','空白页对照'];
  const devices=['desktop','mobile'];
  const rate=(rows,device,scene)=>rows.find(r=>r.device===device&&r.scene===scene);
  const values=scenes.flatMap(s=>devices.map(d=>rate(rates,d,s)));
  assert.ok(values.every(r=>r&&r.frames.at(-1)>=5000&&Number.isFinite(r.fps)));
  const lowest=Math.min(...values.map(r=>r.fps));
  const passing=layout.filter(row=>!row.faults.length).length;
  const rows=scenes.map(s=>`<tr><th>${s}</th>${devices.map(d=>{
    const r=rate(rates,d,s);
    return `<td>${r.fps.toFixed(2)}<small>最长 ${r.worstMs} ms · 超 25 ms 共 ${r.over25} 帧</small></td>`;
  }).join('')}</tr>`).join('');
  const oldDesktop=scenes.slice(0,3).map(s=>rate(old,'desktop',s)?.fps);
  const history=oldDesktop.every(Number.isFinite)?
    `<p>此前构建的桌面三段分别为 ${oldDesktop.join('、')} FPS，保留在<a href="acceptance/measure/measure.json">历史采样</a>中。</p>`:'';
  let transitions='';
  const worlds=fileText('acceptance/worlds-final/native-fps.json');
  if(worlds){
    const {runs}=JSON.parse(worlds);
    const peak=form=>Math.max(...runs.filter(r=>r.form===form).map(r=>r.entryGap));
    transitions=`<p>另测<a href="acceptance/worlds-final/native-fps.json">七境往返</a>。进场最长帧为桌面 ${peak('desktop')} ms、手机模拟 ${peak('phone')} ms，单独记录。</p>`;
  }
  const verified=/verify-final exit=0\s/.test(steps+'\n')&&fileText('acceptance/verify-final.log').includes('COMPANIONS PASS');
  const passed=lowest>=59&&!errors.length;
  audit.measurement={lowest,passed,passing,total:layout.length,verified};
  return `<details><summary>帧率与验收　·　${passed?'达到':'未达到'} 59 FPS　·　${passing} / ${layout.length} 视口${verified?'　·　完整验收通过':''}</summary>
  <p>Chrome 原生计时，每段连续采样 5 秒，期间关闭录屏。单位为 FPS。</p>
  <table><thead><tr><th>场景</th><th>桌面</th><th>手机触控模拟</th></tr></thead><tbody>${rows}</tbody></table>${transitions}${history}</details>`;
}
const markup=`<!doctype html>
<html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>守夜人 · 观星台本地验收</title>
<style>
  :root{color-scheme:dark;--gold:#ebcf99;--line:#cdaf7944;--muted:#a4b7d1}
  *{box-sizing:border-box}
  body{margin:0 auto;padding:24px 4vw 32px;max-width:1620px;color:#fceecd;background:radial-gradient(ellipse at 28% 15%,#132c47,#071225 65%,#030b17);font:16px/1.7 'Songti SC',SimSun,serif}
  header,.tabs,footer,.links,.caption{display:flex;align-items:center;justify-content:space-between;gap:15px;flex-wrap:wrap}
  header{padding-bottom:18px;border-bottom:1px solid var(--line)}
  section{min-width:0}
  h1{font:normal clamp(28px,3vw,40px)/1.2 KaiTi,serif;letter-spacing:.16em;margin:6px 0 12px}
  p{margin:0;color:var(--muted);font:14px/1.65 system-ui,sans-serif}
  a,button{cursor:pointer;color:var(--gold);text-decoration:none}
  a:hover{text-decoration:underline}
  button{background:none;border:0;font:inherit;letter-spacing:.07em;padding:10px}
  .tabs button{border-bottom:1px solid transparent}
  .tabs [aria-pressed=true]{border-color:var(--gold);color:#fff3cf}
  main{display:grid;grid-template-columns:minmax(0,1fr) 310px;gap:24px;margin:22px 0}
  #screen{display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:center;height:min(70vh,59vw);background:#020714}
  video{display:block;width:100%;height:100%;min-height:0;object-fit:contain}
  #chapters{max-height:min(70vh,59vw);overflow:auto;scrollbar-width:thin;border-block:1px solid var(--line)}
  #chapters button{display:grid;grid-template-columns:62px 1fr;align-items:center;width:100%;min-height:47px;text-align:left;color:#ccd8e6;border-bottom:1px solid #af98611a;font-size:15px}
  #chapters button[aria-current=true],#chapters button:hover{color:#ffe8b5;background:#ecd08d16}
  time{color:var(--gold);font:14px monospace}
  .caption{margin-top:14px;font-size:18px}
  .links{justify-content:start;margin-top:8px;font-size:14px;row-gap:3px}
  details{margin:12px 0 18px;border-top:1px solid var(--line);padding-top:14px}
  summary{cursor:pointer;color:var(--gold);font-size:15px}
  details p{margin-top:10px}
  table{width:100%;border-collapse:collapse;table-layout:fixed;margin-top:8px}
  td,th{text-align:left;padding:7px 4px;border-bottom:1px solid var(--line);font-weight:normal}
  td{font:16px/1.5 system-ui,sans-serif;font-variant-numeric:tabular-nums}
  td small{display:block;font-size:12px;color:var(--muted)}
  footer{border-top:1px solid var(--line);padding-top:14px}
  em{font:italic 19px Georgia}
  @media(max-width:920px){body{padding-top:14px}main{grid-template-columns:1fr;gap:14px}#chapters{max-height:34vh}#screen{height:55vw}body.phone #screen{height:56vh}.tabs{gap:10px}header{gap:5px}}
</style>
<header><section><h1>守夜人 · 观星台</h1><p>3C 第二批　/　仅供本地验收　/　模拟日历 · 实际页面操作</p></section>
<div class="tabs"><button id="desktop">桌面</button><button id="mobile">手机触控模拟</button></div></header>
<main><section><div id="screen"><video aria-label="观星台分章录屏" controls muted playsinline preload="auto"></video></div>
<div class="caption"><span id="now"></span><a id="still" target="_blank">本章截图 ↗</a></div>
<div class="links"><a id="movie" download>下载分章 MP4</a><a id="year" target="_blank">年轮分享卡</a>${links}</div></section>
<nav id="chapters" aria-label="录屏章节"></nav></main>
${frameSummary()}
<footer><p>两端都在「远方」实际停留超过一分钟后刷新。七月演示五个时段，八月底拆信，冬至打卡后导出年轮。<br>
手机使用 Chrome 390 × 844 触控模拟。原声关闭，录屏的编码帧率不代表网页帧率。</p><em>pub.kk</em></footer>
<script>
const records=${JSON.stringify(records.map(r=>({name:r.name,scenes:r.scenes.map(({id,title,seconds})=>({id,title,seconds}))})))};
const get=q=>document.getElementById(q),video=document.querySelector('video');
const stamp=s=>Math.floor(s/60).toString().padStart(2,'0')+':'+Math.floor(s%60).toString().padStart(2,'0');
let current,index=0;
function highlight(i){
  index=i;const scene=current.scenes[i];get('now').textContent=scene.title;
  get('still').href=current.name+'-'+scene.id+'.png';
  const list=get('chapters');
  for(const [j,b] of Array.from(list.children).entries())b.setAttribute('aria-current',String(i===j));
  const item=list.children[i].getBoundingClientRect(),area=list.getBoundingClientRect();
  if(item.bottom>area.bottom||item.top<area.top)list.scrollTop+=item.top-area.top;
}
function select(record){
  const t=index,playing=!video.paused;
  current=record;document.body.classList.toggle('phone',record.name==='mobile');
  for(const r of records)get(r.name).setAttribute('aria-pressed',String(r===record));
  get('chapters').replaceChildren(...record.scenes.map(({title,seconds},i)=>{
    const b=document.createElement('button'),time=document.createElement('time');time.textContent=stamp(seconds);
    b.append(time,title);b.onclick=()=>{video.currentTime=seconds;highlight(i);video.play().catch(()=>{})};return b;
  }));
  video.poster=record.name+'-'+record.scenes[t].id+'.png';
  video.src=get('movie').href=record.name+'.mp4';get('year').href=record.name+'-year.png';
  if(t)video.currentTime=record.scenes[t].seconds;
  highlight(t);
  if(playing)video.play().catch(()=>{});
}
video.ontimeupdate=()=>{
  const next=Math.max(0,current.scenes.findLastIndex(s=>s.seconds<=video.currentTime+.06));
  if(index!==next)highlight(next);
};
for(const record of records)get(record.name).onclick=()=>select(record);
select(records[0]);
</script></html>`;
const player=join(out,'index.html');writeFileSync(player,markup);
const browser=await chromium.launch({channel:'chrome'});
try{
  const p=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push('external request')});
  await p.goto(pathToFileURL(player).href);
  for(const {name,scenes,video,errors:recordErrors,farMs} of records){
    assert.deepEqual(recordErrors,[]);assert.ok(farMs>=60000);
    const stream=video.streams[0];
    assert.equal(stream.codec_name,'h264');assert.equal(stream.avg_frame_rate,'60/1');
    assert.deepEqual(video.chapters.map(c=>c.tags.title),scenes.map(s=>s.title));
    assert.equal(scenes.length,new Set(scenes.map(s=>s.id)).size);
    assert.ok(scenes.find(s=>s.id==='lantern').details.includes('灯芯剪短一分，夜色便深了一寸。'));
    const record=audit.devices[name]={scenes:scenes.length,farMs,stream,images:[],seeks:[]};
    if(name==='mobile')await p.setViewportSize({width:390,height:844});
    await p.locator('#'+name).click();
    await p.waitForFunction(width=>{
      const v=document.querySelector('video');
      return v.readyState>=2&&!v.seeking&&v.videoWidth===width;
    },stream.width);
    assert.equal(await p.locator('#chapters button').count(),scenes.length);
    assert.equal(await p.locator('#still').getAttribute('href'),name+'-'+scenes[name==='mobile'?scenes.length-1:0].id+'.png');
    if(await p.locator('summary').count())await p.locator('details').evaluate(el=>el.open=true);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    await p.screenshot({path:join(out,'acceptance',name+'-review.png'),fullPage:true});
    for(const [i,scene] of scenes.entries()){
      const file=name+'-'+scene.id+'.png';
      const im=sharp(join(out,file));const {width,height}=await im.metadata();
      assert.equal(width,stream.width);assert.equal(height,stream.height);
      const stats=await im.resize(96).stats();
      assert.ok(stats.channels[0].stdev>5,'画面过暗 '+file);
      record.images.push(file);
      await p.locator('#chapters button').nth(i).click();
      await p.waitForFunction(t=>{
        const v=document.querySelector('video');return !v.seeking&&v.readyState>=2&&Math.abs(v.currentTime-t)<1.3;
      },scene.seconds);
      await p.evaluate(()=>document.querySelector('video').pause());
      assert.equal(await p.locator('#still').getAttribute('href'),file);
      assert.equal(await p.locator('#now').textContent(),scene.title);
      record.seeks.push(scene.id);
    }
    const {width,height}=await sharp(join(out,name+'-year.png')).metadata();
    assert.deepEqual([width,height],[1080,1620]);console.log('PASS',name,scenes.length,record.seeks);
  }
  assert.deepEqual(errors,[]);
  const html=readFileSync('dist/index.html','utf8');
  assert.deepEqual(readdirSync('src/content'),['.gitkeep']);
  const groups=JSON.parse(html.match(/<script[^>]+id="catalog"[^>]*>(.*?)<\/script>/s)[1]);
  assert.deepEqual(groups.map(g=>g.length),Array(8).fill(0));
  const js=readdirSync('dist/_astro').filter(f=>f.endsWith('.js')).map(f=>readFileSync(join('dist/_astro',f),'utf8')).join('\n');
  assert.doesNotMatch(html+js,/test-calendar|fixture-date|data-debug|星位测试|时间线测试|只留在本机的信|下一个月末，记得抬头|[A-Za-z]:\\\\Users/i);
  assert.ok(!existsSync('dist/artifacts'));
  audit.site={entries:groups.map(g=>g.length),errors,debug:false};
  writeFileSync(join(out,'acceptance/audit.json'),JSON.stringify(audit,null,2));console.log('REVIEW PASS');
}finally{await browser.close()}
