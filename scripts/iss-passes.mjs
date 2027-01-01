// 只在本机读 CelesTrak 快照。使用 SGP4 轨道和太阳向量，页面不访问第三方或设备位置。
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {twoline2satrec,propagate,ecfToLookAngles,eciToEcf,gstime,jday,sunPos,degreesToRadians as rad,radiansToDegrees as deg} from 'satellite.js';
const tle=readFileSync(process.argv[2]||'scripts/iss.tle','utf8').trim().split(/\r?\n/).slice(-2);
for(const [i,line] of tle.entries()){
  assert.equal(line.slice(0,7),(i+1)+' 25544');
  assert.equal(line.length,69);
  const check=[...line.slice(0,-1)].reduce((s,c)=>s+(c==='-'?1:Number(c)||0),0);
  assert.equal(check%10,Number(line.at(-1)));
}
const sat=twoline2satrec(...tle);
const epoch=Math.round((sat.jdsatepoch-2440587.5)*86400000);
const expires=epoch+7*86400000;
const latitude=31.23,longitude=121.47;
const site={latitude:rad(latitude),longitude:rad(longitude),height:0};
const iso=t=>new Date(t).toISOString();
const passes=[];
let pass;
const point=(t,pos)=>({time:iso(t),az:Math.round(deg(pos.azimuth))%360,alt:+deg(pos.elevation).toFixed(1)});
for(let t=Math.ceil(epoch/10000)*10000;t<expires;t+=10000){
  const date=new Date(t),theta=gstime(date);
  const {position:r}=propagate(sat,date);
  const look=ecfToLookAngles(site,eciToEcf(r,theta));
  if(look.elevation<rad(10)){pass=undefined;continue}
  const [x,y,z]=sunPos(jday(date)).rsun;
  const norm=Math.hypot(x,y,z);
  const solar=ecfToLookAngles(site,eciToEcf({x:x*149597871,y:y*149597871,z:z*149597871},theta));
  // 圆柱地影近似。只列太阳在地平线下至少 6°、空间站仍受光的片段。
  const along=(r.x*x+r.y*y+r.z*z)/norm;
  const shadow=along<0&&r.x*r.x+r.y*r.y+r.z*r.z-along*along<6378.137**2;
  if(solar.elevation>rad(-6)||shadow){pass=undefined;continue}
  const p=point(t,look);
  if(!pass){pass={start:p,peak:p,end:p};passes.push(pass)}
  if(p.alt>pass.peak.alt)pass.peak=p;
  pass.end=p;
}
// 排除临界擦过和不足半分钟的受光片段。
const data={epoch:iso(epoch),expires:iso(expires),latitude,longitude,
  passes:passes.filter(p=>Date.parse(p.end.time)-Date.parse(p.start.time)>=30000)};
console.log(JSON.stringify(data));
writeFileSync('src/lib/iss.json',JSON.stringify(data,null,2)+'\n');
