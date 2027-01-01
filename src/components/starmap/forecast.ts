import {SearchSunLongitude} from 'astronomy-engine';
import {terms} from './catalog';
import {skyAt} from './ephemeris';
import {night} from './firmament';
import {day} from './dates';

// AMS 2026/27 活动期按月日给出。只推算典型季节与本夜的交集，不外推某年峰值或数量。
import {showers as seasons} from '../../lib/meteors';
function meteorWindows(dusk:number,dawn:number){
  const y=new Date(dusk).getFullYear();
  const date=(year:number,n:number,extra=0)=>+new Date(year,Math.floor(n/100)-1,n%100+extra);
  const ranges=[y-1,y,y+1].flatMap(year=>seasons.map(([name,a,b])=>({
    name, start:date(year,a), end:date(year+Number(b<a),b,1)
  }))).sort((a,b)=>a.start-b.start);
  const current=ranges.filter(r=>r.start<dawn&&r.end>dusk);
  const describe=(r:typeof ranges[number])=>r.name+' '+day(new Date(r.start)).slice(5)+' 至 '+day(new Date(r.end-1)).slice(5);
  return current.length?current.map(describe).join('、'):'今夜不在所列活动期内。下一场约为'+describe(ranges.find(r=>r.start>=dawn)!);
}
const civil=(d:Date)=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());
const time=(t:number)=>new Date(t).toTimeString().slice(0,5);
export function updateForecast(now=new Date()){
  const next=(skyAt(now).sector+1)%24;
  const moment=SearchSunLongitude(next*15,now,18)?.date;
  const {dusk,dawn,planets,longitude}=night(now);
  const moon=skyAt(new Date((dusk+dawn)/2));
  const set=(id:string,text:string)=>document.getElementById(id)!.textContent=text;
  set('term-date',moment?'距'+terms[next]+' '+(civil(moment)-civil(now))/86400000+' 天 · '+day(moment)+' '+time(+moment):'暂无法推算交节时间');
  set('sky-hour',day(new Date(dusk))+'　'+time(dusk)+' 至次日 '+time(dawn));
  set('moon-news',moon.name+' · 照亮 '+(moon.fraction*100).toFixed(1)+'%（夜间中点）');
  set('planet-news',planets.map(p=>p.name+' '+p.time+' / '+p.alt+'°').join('　')||'本时段没有达到 8° 的行星');
  set('shower-news',meteorWindows(dusk,dawn));
  set('location-news','参考北纬 35°、'+(longitude<0?'西':'东')+'经 '+Math.abs(longitude)+'°，按设备当地时间，不请求定位。民用暮光之间，列出水金火木土中最高仰角达 8° 的行星及其最高时刻与仰角。');
}
