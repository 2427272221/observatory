import {SearchMoonPhase} from 'astronomy-engine';

// 浏览器农历区分正月、八月和闰月。合朔临近午夜时，不同 ICU 版本可能差一天，
// 取每月中段的月名，再用实际合朔所在的北京时间日期定初一。节日时段仍按访客当地钟表。
const lunar=new Intl.DateTimeFormat('en-u-ca-chinese',{month:'numeric',day:'numeric'});
const dayMs=86400000;
const cache=new Map<number,Feast|undefined>();
export const feasts=['元宵','中秋','除夕','跨年'] as const;
export type Feast=typeof feasts[number];
function onDay(day:number):Feast|undefined{
  const civil=new Date(day);
  if(civil.getUTCMonth()===11&&civil.getUTCDate()===31)return '跨年';
  if(lunar.resolvedOptions().calendar!=='chinese')return;
  for(const [month,offset,feast] of [['1',-1,'除夕'],['1',14,'元宵'],['8',14,'中秋']] as const){
    const first=day-offset*dayMs;
    const middle=new Date(first+10*dayMs);
    const parts=lunar.formatToParts(new Date(middle.getUTCFullYear(),middle.getUTCMonth(),middle.getUTCDate(),12));
    if(parts.find(p=>p.type==='month')?.value!==month)continue;
    const d=Number(parts.find(p=>p.type==='day')?.value);
    if(Math.abs(d-11)>1)continue;
    const midnight=first-8*3600000;
    const moon=SearchMoonPhase(0,new Date(midnight-60000),1.01);
    if(moon&&+moon.date>=midnight&&+moon.date<midnight+dayMs)return feast;
  }
}
export function festivalAt(now:Date):Feast|undefined{
  const h=now.getHours();
  if(h>=5&&h<18)return;
  const day=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()-(h<5?1:0));
  if(!cache.has(day))cache.set(day,onDay(day));
  return cache.get(day);
}
