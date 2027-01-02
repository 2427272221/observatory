// 依次执行，独立输出，失败原样保留。正式采样只允许用同一次调用的三份完整报告。
import {spawnSync} from 'node:child_process';
import {appendFileSync,closeSync,mkdirSync,openSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {cpus,freemem} from 'node:os';
import assert from 'node:assert/strict';
const sixth=process.argv[2]==='--sixth';
const fifth=sixth||process.argv[2]==='--fifth';
const [name,...steps]=process.argv.slice(fifth?3:2);
assert.match(name,/^[a-zA-Z0-9_-]+$/);
const folder=sixth?'artifacts/batch6':fifth?'artifacts/batch5':'artifacts/batch4';
const root=folder+'/'+name;
mkdirSync(folder,{recursive:true});mkdirSync(root);
const env={...process.env,ASTRO_TELEMETRY_DISABLED:'1'};
for(const key of ['GARDEN','DAYLIGHT','THIRD','FOURTH','BEAST','COLLECTION','WATCH','READING','WORLD']){
  env[key+'_CAPTURE']=root+'/'+key.toLowerCase();
}
env.SKY_REPORT=root+'/sky';
if(sixth)env.SIXTH_CAPTURE=root+'/sixth';
if(fifth)env.FIFTH_CAPTURE=root+'/fifth';
const log=line=>{const msg=new Date().toISOString()+' '+line;console.log(msg);appendFileSync(root+'/run.log',msg+'\n')};
const dist=()=>createHash('sha256').update(readFileSync('dist/sw.js')).digest('hex');
function run(step){
  const path=root+'/'+step.replaceAll(':','-')+'.log';
  const fd=openSync(path,'wx');
  log('BEGIN '+step+' freeMiB '+Math.round(freemem()/1048576));
  const args=step==='profile'?['scripts/profile-garden.mjs',root+'/profile']:
    step==='templates'?['node_modules/astro/bin/astro.mjs','check']:[process.env.npm_execpath,'run',step];
  const child=spawnSync(process.execPath,args,{env,windowsHide:true,stdio:['ignore',fd,fd]});
  closeSync(fd);
  log('END '+step+' exit '+child.status);
  if(child.status!==0)process.exitCode=1;
  return child.status===0;
}
function measure(){
  const begin=new Date().toISOString(),hash=dist(),codes=[];
  for(const group of ['garden','daylight','third'])codes.push(run('measure:'+group));
  assert.equal(dist(),hash);
  const end=new Date().toISOString();
  const read=path=>JSON.parse(readFileSync(root+'/'+path+'.json'));
  const garden=read('garden/acceptance/fps'),daylight=read('daylight/fps'),third=read('third/fps');
  const rows=[];
  const summary={begin,end,hash,codes,chrome:garden.chrome,cpu:cpus()[0].model,cores:cpus().length,renderers:garden.devices.map(d=>d.renderer)};
  for(const [group,data,n] of [['garden',garden,14],['daylight',daylight,26],['third',third,8]]){
    assert.equal(data.chrome,summary.chrome);
    const samples=data.samples||data.devices.flatMap(d=>d.samples.map(s=>({...s,device:d.name})));
    assert.deepEqual(data.errors||data.devices.flatMap(d=>d.errors),[]);
    assert.equal(samples.filter(s=>s.scene!=='control').length,n);
    for(const device of ['desktop','mobile']){
      const scenes=samples.filter(s=>s.device===device&&s.scene!=='control').map(s=>s.scene);
      assert.equal(new Set(scenes).size,n/2);
    }
    for(const s of samples){
      const {device,scene,started,fps,times,hostBusyPct,freeMiB}=s;
      assert.ok(times[0]===0&&times.at(-1)>=5000&&Number.isFinite(hostBusyPct));
      assert.ok(started>=begin&&started<end&&(!rows.length||Date.parse(started)>=Date.parse(rows.at(-1).started)+4950));
      assert.equal(fps,+((times.length-1)*1000/times.at(-1)).toFixed(2));
      const ms=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
      const max=+ms.at(-1).toFixed(2),p99=+ms[Math.floor(ms.length*.99)].toFixed(2);
      rows.push({group,device,scene,started,fps,hostBusyPct,freeMiB,max,p99,over25:ms.filter(t=>t>25).length});
    }
  }
  const scenes=rows.filter(s=>s.scene!=='control'),passed=scenes.filter(s=>s.fps>=59).length;
  assert.equal(scenes.length,48);assert.equal(rows.length,52);
  const groups=['garden','daylight','third'].map(g=>{
    const a=scenes.filter(r=>r.group===g);return g+' '+a.filter(r=>r.fps>=59).length+'/'+a.length;
  });
  writeFileSync(root+'/performance.json',JSON.stringify({...summary,passed,groups,rows},null,2));
  const lines=['# 观星台 · '+(sixth?'批六':fifth?'批五':'批四')+'原生帧率 · '+name,'',
    '**'+passed+'/48** 达到 59 FPS。'+groups.join('，')+'。'+(passed>=44?'达到整轮目标。':'未达到整轮目标。'),
    '',begin+' 至 '+end+'。Chrome '+summary.chrome+'，'+summary.cpu+'，'+summary.cores+' 逻辑核。',
    '','桌面 1440 × 900 @1x，触屏模拟 390 × 844 @2x。每项原生 rAF 连续至少 5 秒，不录屏，不抛弃慢帧。四项空白对照单列。忙碌率来自窗口前后系统累计 CPU 时间，含浏览器。每组仍以单项全部过线为成功。三个命令依次通过情况为 '+codes.join(' / ')+'。',
    '','构建 sw.js SHA-256 `'+hash+'`。原始时间戳见 [园景](garden/acceptance/fps.json)、[天光](daylight/fps.json)、[批三](third/fps.json)。','',
    '| 组别 | 设备 | 场景 | 开始 UTC | FPS | CPU 忙碌 | 可用 MiB | P99 ms | 最长 ms | >25 ms |',
    '| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |'];
  for(const s of [...scenes,...rows.filter(r=>r.scene==='control')])lines.push('| '+[s.group,s.device,s.scene,s.started.slice(11,23),s.fps.toFixed(2)+(s.fps<59?' ↓':''),s.hostBusyPct+'%',Array.isArray(s.freeMiB)?s.freeMiB.join(' → '):s.freeMiB,s.p99,s.max,s.over25].join(' | ')+' |');
  writeFileSync(root+'/performance.md',lines.join('\n')+'\n');
  log(passed+'/48 '+groups.join(', '));
}
// 批六固定三组连续运行。目录由 mkdirSync 独占，核对时序、两端、构建与原始帧，不允许补单项。
function whole(){
  const hash=dist();
  measure();
  const base=JSON.parse(readFileSync(root+'/performance.json','utf8'));
  assert.equal(base.hash,hash);
  const groups=[{group:'原有',passed:base.passed,total:48,report:'performance.md',controls:4,codes:base.codes}];
  let end=base.end;
  for(const part of ['fifth','sixth']){
    const ok=run('measure:'+part);
    const data=JSON.parse(readFileSync(root+'/'+part+'/fps.json','utf8'));
    assert.equal(dist(),hash);assert.equal(data.hash,hash);assert.equal(data.chrome,base.chrome);
    assert.ok(data.begin>=end&&data.end>=data.begin);
    assert.equal(data.samples.length,12);assert.equal(data.threshold,59);assert.deepEqual(data.errors,[]);
    for(const device of ['desktop','mobile'])assert.equal(new Set(data.samples.filter(s=>s.device===device).map(s=>s.scene)).size,6);
    let previous=Date.parse(data.begin)-5000;
    for(const s of data.samples){
      assert.ok(Date.parse(s.started)>=previous+4950&&s.times[0]===0&&s.times.at(-1)>=5000);
      assert.equal(s.fps,+((s.times.length-1)*1000/s.times.at(-1)).toFixed(2));
      previous=Date.parse(s.started)+s.times.at(-1)-5000;
    }
    end=data.end;
    assert.equal(data.passed,data.samples.filter(s=>s.fps>=59).length);
    groups.push({group:part==='fifth'?'批五':'批六',passed:data.passed,total:12,report:part+'/fps.md',ok});
    log(part+' '+data.passed+'/12');
  }
  writeFileSync(root+'/round.json',JSON.stringify({name,hash,begin:base.begin,end,chrome:base.chrome,threshold:59,groups},null,2));
  writeFileSync(root+'/round.md',['# 观星台 · '+name+' 整轮原生采样','',base.begin+' 至 '+end+'，Chrome '+base.chrome+'。每项门槛 59 FPS，原有 4 项空白对照另列。','',
    ...groups.map(g=>'- ['+g.group+']('+g.report+')　'+g.passed+' / '+g.total+' 项达到门槛。'),'','同一构建 `'+hash+'`。'].join('\n'));
}
for(const step of steps){
  if(step==='whole'&&sixth)whole();
  else if(step==='measure')measure();
  else if(!run(step)&&['check','build'].includes(step))break;
}
