// 和项目的整轮批命令串行运行。每五秒记录主机负载，窗口内另有原生采样器的独立统计。
import {spawn} from 'node:child_process';
import {cpus,freemem} from 'node:os';
import {appendFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const [name,...steps]=process.argv.slice(2);
assert.match(name,/^[a-zA-Z0-9_-]+$/);
const file='artifacts/batch5/'+name+'-host.jsonl';
const host=()=>cpus().reduce(([a,b],{times})=>[a+times.idle,b+Object.values(times).reduce((x,y)=>x+y,0)],[0,0]);
let last=host();
function sample(){
  const now=host(),dt=now[1]-last[1];
  const cpu=dt?+(100*(1-(now[0]-last[0])/dt)).toFixed(1):null;
  const row={at:new Date().toISOString(),cpu,freeMiB:Math.round(freemem()/1048576)};
  appendFileSync(file,JSON.stringify(row)+'\n');last=now;
}
sample();
const id=setInterval(sample,5000);
const proc=spawn(process.execPath,['scripts/batch-four.mjs','--fifth',name,...steps],{stdio:'inherit',windowsHide:true});
proc.once('exit',code=>{clearInterval(id);sample();process.exitCode=code??1});