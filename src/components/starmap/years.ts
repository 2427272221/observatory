import {arc,dot,flare,halo,line,rim,type Ink} from './worlds/ink';
import {tau,random} from './math';
import {isDay} from './dates';
import {patterns} from './catalog';

const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const months='一 二 三 四 五 六 七 八 九 十 十一 十二'.split(' ');
const palette=['#ffd384','#94e4d9','#ff9175'];
const names=['点灯','打卡','盖印'];
type Counts=[number,number,number];
export type Year={year:number;months:Counts[]};
const total=(row:Counts)=>row[0]+row[1]+row[2];
function sum(rows:Counts[]){
  return rows.reduce<Counts>((s,r)=>[s[0]+r[0],s[1]+r[1],s[2]+r[2]],[0,0,0]);
}
const summary=(row:Counts)=>row.map((n,i)=>names[i]+' '+n).join('　');

// 只把日期归入相应的月份。绘图和导出接口都接触不到访客原文。
export function aggregate(lamps:string[],stamps:string[],visits:string[],now:Date){
  const years=new Map<number,Year>();
  function ensure(year:number){
    if(!years.has(year))years.set(year,{year,months:Array.from({length:12},()=>[0,0,0])});
    return years.get(year)!;
  }
  ensure(now.getFullYear());
  const seal=visits.length===patterns.length?[visits.slice().sort().at(-1)!]:[];
  for(const [i,dates] of [lamps,[...new Set(stamps)],seal].entries()){
    for(const date of dates){
      if(!isDay(date))continue;
      const month=Number(date.slice(5,7))-1;
      ensure(Number(date.slice(0,4))).months[month][i]++;
    }
  }
  return [...years.values()].sort((a,b)=>b.year-a.year);
}

function wheel(c:Ink,ring:Year,chosen=-1){
  c.save();
  const gold='#e7c488',rng=random(ring.year);
  halo(c,0,0,442,'#32516c99');
  for(let i=0;i<440;i++){
    const a=tau*rng(),r=Math.sqrt(rng())*447;
    dot(c,r*Math.cos(a),r*Math.sin(a),.4+rng()*1.4,'#bbd4fc8a');
  }
  for(const r of [135,147,192,249,306,349,427,439])arc(c,0,0,r,'#dbc69466',1.5);
  rim(c,0,0,427,120,gold,7);
  for(const [i,row] of ring.months.entries()){
    const a=tau*i/12,lit=total(row)>0;
    c.save();c.rotate(a);
    if(chosen===i){
      arc(c,0,0,280,'#fcd98615',262,-tau/24,tau/24);
      arc(c,0,0,427,gold,5,-tau/24,tau/24);
    }
    line(c,[[0,-158],[0,-337]],lit?'#ffe2af8f':'#ddc19636',1.6);
    row.forEach((value,j)=>{
      const y=-306+57*j;
      if(!value){arc(c,0,y,6,'#a1b4cbba',2);return}
      const color=palette[j];
      halo(c,0,y,46,color+'82');
      if(j===0){
        flare(c,0,y,29,color);dot(c,0,y,7,'#fff9db');
        // 同月的灯沿着弧线向两侧排开，超过刻度时保留总数。
        for(let k=1;k<Math.min(value,11);k++){
          const angle=(k%2?1:-1)*Math.ceil(k/2)*.042;
          dot(c,-y*Math.sin(angle),y*Math.cos(angle),3.2,color);
        }
      }else if(j===1){
        for(let k=0;k<Math.min(value,3);k++){
          c.save();c.translate(19*(k-(Math.min(value,3)-1)*.5),y);c.rotate(Math.PI/4);
          c.fillStyle=color;c.fillRect(-6,-6,12,12);c.restore();
        }
      }else{
        c.fillStyle='#c33e28';c.fillRect(-13,y-13,26,26);
        c.strokeStyle='#ffb390';c.lineWidth=2;c.strokeRect(-10,y-10,20,20);
        flare(c,0,y,8,'#ffe7a0');
      }
    });
    c.translate(0,-382);c.rotate(-a);c.textAlign='center';c.textBaseline='middle';
    c.fillStyle=lit||chosen===i?'#ffe5a4':'#b1c4d8';
    c.font='34px Atlas,serif';c.fillText(months[i]+'月',0,1);c.restore();
  }
  c.fillStyle=gold;c.textAlign='center';c.font='66px Georgia,serif';c.fillText(String(ring.year),0,11);
  line(c,[[-71,37],[71,37]],'#ebc17a91',1.6);flare(c,0,37,9,gold);
  c.font='28px Atlas,serif';c.fillText('观  星  台',0,81);flare(c,0,-71,22,gold);
  c.restore();
}
export function paintYear(c:Ink,ring:Year){
  c.save();c.translate(540,732);wheel(c,ring);c.restore();
  c.textAlign='center';c.fillStyle='#fff0cc';c.font='58px Atlas,serif';c.fillText('年  轮  星  环',540,265);
  c.font='37px Atlas,serif';c.fillText(summary(sum(ring.months)),540,1275);
  c.font='30px Atlas,serif';c.fillStyle='#f5d49c';c.fillText('这一年，星光落在走过的日子里。',540,1346);
}
export function yearbook(share:(data:Year)=>void){
  const canvas=get<HTMLCanvasElement>('year-ring'),c=canvas.getContext('2d')!;
  const prev=get<HTMLButtonElement>('year-prev'),next=get<HTMLButtonElement>('year-next');
  const send=get<HTMLButtonElement>('share-year');
  const keys=Array.from(get('year-months').querySelectorAll('button'));
  let list:Year[]=[],index=0,selected=0;
  function show(){
    const ring=list[index],now=new Date();
    c.clearRect(0,0,900,900);c.save();c.translate(450,450);wheel(c,ring,selected);c.restore();
    const text=ring.year+' 年 · '+summary(sum(ring.months));
    get('year-summary').textContent=text;
    canvas.setAttribute('aria-label',text);
    get('year-detail').textContent=months[selected]+'月　'+summary(ring.months[selected]);
    keys.forEach((button,i)=>{
      button.setAttribute('aria-label',months[i]+'月　'+summary(ring.months[i]));
      button.setAttribute('aria-pressed',String(selected===i));
    });
    prev.disabled=index>=list.length-1;next.disabled=index===0;
    const ready=ring.year<now.getFullYear()||ring.year===now.getFullYear()&&now.getMonth()===11;
    send.disabled=!ready;send.textContent=ready?'年终分享卡':'十二月可导出分享卡';
  }
  prev.onclick=()=>{index++;selected=11;show()};
  next.onclick=()=>{index--;selected=index?11:new Date().getMonth();show()};
  keys.forEach((button,i)=>button.onclick=()=>{selected=i;show()});
  send.onclick=()=>share(list[index]);
  return {
    refresh(data:Year[],reset:boolean){
      const year=list[index]?.year;
      index=reset?0:Math.max(0,data.findIndex(item=>item.year===year));
      if(reset)selected=new Date().getMonth();
      list=data;show();
    }
  };
}
