import {SunPosition} from 'astronomy-engine';
import {patterns,terms,type Id} from './catalog';
import {directions,isDirection,mansionNames,type Direction} from './compass';
import {aggregate,yearbook,type Year} from './years';
import {day,isDay} from './dates';
import {readLamps} from './lamps';
import {ribbon} from './ribbon';

const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const prefix='observatory:album:v1:';
type Mark=`world:${Id}`|`card:${Direction}`|`term:${number}`|`lodge:${string}`|'eclipse'|'still';
const archive=prefix+'seasons';

// 比较两个本地午夜前一毫秒的黄经分区。跨过 0° 的春分也算，节气持续期内不补签。
export function todaysTerm(now:Date){
  const y=now.getFullYear(),m=now.getMonth(),d=now.getDate();
  const sector=(n:number)=>Math.floor(SunPosition(new Date(y,m,n,0,0,0,-1)).elon/15)%24;
  const today=sector(d+1);
  return today===sector(d)?-1:today;
}
export function collection(openCard:(id:Direction)=>void,shareYear:(year:Year)=>void){
  const years=get('years'),annual=yearbook(shareYear);
  let resetYear=true;
  function history():string[]{
    try{
      const dates=JSON.parse(localStorage.getItem(archive)??'[]');
      if(Array.isArray(dates))return dates.filter(isDay);
    }catch{unavailable=true}
    return [];
  }
  const dialog=get<HTMLDialogElement>('collection'),heading=get('collection-title');
  const mine=get('mine'),wall=get('card-wall'),leaf=get('mansion-leaf'),ring=get('seasons'),book=get('album');
  const album=get('view-book'),atlas=get('view-wall'),back=get('wall-back');
  const silk=get('ribbon'),gallery=ribbon(dialog,silk);
  const ribbonButton=document.getElementById('view-ribbon');
  const cells=Array.from(wall.querySelectorAll<HTMLButtonElement>('[data-animal]'));
  const stamps=Array.from(ring.querySelectorAll('li'));
  const sign=get<HTMLButtonElement>('stamp-today');
  const pending=new Map<Mark,string>();
  let unavailable=false,returnTo:HTMLElement|null=null;
  function read(key:Mark){
    if(pending.has(key))return pending.get(key);
    try{
      const date=localStorage.getItem(prefix+key);
      if(date&&/^\d{4}-\d\d-\d\d$/.test(date))return date;
    }catch{unavailable=true}
  }
  function mark(key:Mark,now=new Date()){
    const date=day(now);
    const previous=read(key);
    if(previous&&(!key.startsWith('term:')||previous===date))return;
    try{
      // 同一个节气的新印替换旧印前，先存下早年的打卡日期。
      if(previous)localStorage.setItem(archive,JSON.stringify([...new Set([...history(),previous])]));
      localStorage.setItem(prefix+key,date);pending.delete(key);
    }
    catch{pending.set(key,date);unavailable=true}
  }
  function note(){
    get('save-note').textContent=unavailable||pending.size?'本地存储不可用，部分进度仅本页可见。':'仅保存在此浏览器';
  }
  const sighted=(name:string)=>read(`lodge:${name}`);
  function refresh(){
    if(!dialog.open)return;
    unavailable=false;
    const now=new Date(),today=todaysTerm(now);
    const current=day(now);
    let opened=0,total=0;
    for(const [i,id] of directions.entries()){
      const on=!!read(`card:${id}`);
      if(on)opened++;
      cells[i].querySelector<HTMLElement>('.opened')!.hidden=!on;
      get('album').querySelectorAll('.read-list span')[i].classList.toggle('collected',on);
    }
    let observed=0;
    for(const cell of wall.querySelectorAll<HTMLButtonElement>('[data-group]')){
      if(!isDirection(cell.dataset.group))continue;
      const names=mansionNames(cell.dataset.group),marks=names.map(sighted);
      const n=marks.filter(Boolean).length;
      observed+=n;
      cell.querySelectorAll('path:not(:first-child)').forEach((p,i)=>p.classList.toggle('observed',!!marks[i]));
      const label=n?n+' / 7':'未亮';
      cell.querySelector('small')!.textContent=label;
      cell.setAttribute('aria-label',cell.querySelector('span')!.textContent+'，'+label);
      if(cell===returnTo&&!leaf.hidden)leaf.querySelectorAll('li').forEach((li,i)=>{
        li.classList.toggle('observed',!!marks[i]);
        li.querySelector('small')!.textContent=marks[i]?'已打卡':'未亮';
        li.title=marks[i]??'';
      });
    }
    get('observed-count').textContent='望远镜 · 已打卡 '+observed+' / 28';
    const saved:{date:string;name:string}[]=[];
    for(const [i,stamp] of stamps.entries()){
      const date=read(`term:${i}`);
      if(date)saved.push({name:terms[i],date});
      stamp.classList.toggle('stamped',!!date);
      stamp.classList.toggle('today',today===i);
      stamp.querySelector('small')!.textContent=date?'已盖印 '+date:'未亮';
      stamp.title=date?terms[i]+' · '+date:terms[i]+' · 未亮';
      get('season-door').querySelectorAll('i')[i].classList.toggle('stamped',!!date);
    }
    const count=saved.length+' / 24';
    get('term-count').textContent=count;
    get('stamp-count').textContent=count;
    get('read-count').textContent=opened+' / 4';
    get('stamp-day').textContent=current.replaceAll('-','.');
    get('day-name').textContent=today>=0?terms[today]:'今日无节气';
    const signed=today>=0&&read(`term:${today}`)===current;
    sign.disabled=today<0||signed;
    sign.textContent=signed?'今日已盖印':today<0?'未亮':'当日打卡';
    if(!years.hidden){
      const lamps:string[]=[],visits:string[]=[];
      for(const p of patterns){
        const seen=read(`world:${p.id}`);
        if(seen)visits.push(seen);
        try{
          for(const lamp of readLamps(p.id))lamps.push(isDay(lamp.day)?lamp.day:day(new Date(lamp.date)));
        }catch{unavailable=true}
      }
      annual.refresh(aggregate(lamps,[...history(),...saved.map(item=>item.date)],visits,now),resetYear);
      resetYear=false;
    }
    if(!book.hidden){
      const lines:{name:string;line:string;date:number;meteor?:boolean}[]=[];
      const list=book.querySelectorAll('.tour-list li');
      for(const [i,p] of patterns.entries()){
        const seen=!!read(`world:${p.id}`);
        if(seen)total++;
        list[i].classList.toggle('collected',seen);
        list[i].querySelector('small')!.textContent=seen?'已访':'未亮';
        try{
          for(const lamp of readLamps(p.id))lines.push({...lamp,name:p.name});
        }catch{unavailable=true}
      }
      get('world-count').textContent=total+' / 8';
      get('night-seal').hidden=total!==patterns.length;
      const still=read('still');
      get('still-mark').hidden=!still;
      get('still-mark').querySelector('time')!.textContent=still??'';
      const eclipse=read('eclipse');
      get('eclipse-mark').hidden=!eclipse;
      get('eclipse-mark').querySelector('time')!.textContent=eclipse??'';
      get('stamp-dates').replaceChildren(...saved.sort((a,b)=>b.date.localeCompare(a.date)).map(item=>{
        const li=document.createElement('li');li.textContent=item.name+' · '+item.date;return li;
      }));
      get('lamp-count').textContent=String(lines.length);
      get('album-lamps').replaceChildren(...lines.sort((a,b)=>b.date-a.date).map(lamp=>{
        const li=document.createElement('li'),tag=document.createElement('small'),p=document.createElement('p');
        tag.textContent=(lamp.meteor===true?'☄ 流星 · ':'')+lamp.name+' · '+day(new Date(lamp.date));
        p.textContent=lamp.line;li.append(tag,p);return li;
      }));
    }
    get('collection-count').textContent=!silk.hidden?'':!wall.hidden?'已阅 '+opened+' / 4':!ring.hidden?count:!book.hidden||!years.hidden||!mine.hidden?'':'二十八宿';
    note();
  }
  function view(panel:HTMLElement,title:string,from?:HTMLElement){
    returnTo=from??null;
    for(const tab of [wall,book,leaf,ring,years,mine,silk])tab.hidden=tab!==panel;
    back.hidden=!from;
    const inBook=panel===mine||panel===book||panel===years||from===get('book-seasons');
    back.textContent=inBook?'‹ 集星册':'‹ 图鉴';
    album.setAttribute('aria-pressed',String(inBook));
    atlas.setAttribute('aria-pressed',String(!inBook&&panel!==silk));
    ribbonButton?.setAttribute('aria-pressed',String(panel===silk));
    atlas.textContent=panel===silk?'九宫格':'图鉴';
    heading.textContent=title;
    if(panel===silk)gallery.measure();else gallery.close();
    refresh();
    get('collection').scrollTop=0;
    if(dialog.open)heading.focus({preventScroll:true});
  }
  const showWall=()=>view(wall,'四象星图');
  const showBook=()=>view(book,'夜游足迹');
  get('atlas-button').onclick=()=>{
    for(const item of wall.querySelectorAll<HTMLElement>('[data-portrait]')){
      if(!item.style.backgroundImage)item.style.backgroundImage='url("'+item.dataset.portrait+'")';
    }
    dialog.showModal();showWall();
  };
  atlas.onclick=showWall;album.onclick=showBook;
  if(ribbonButton)ribbonButton.onclick=()=>view(silk,'星河拾卷');
  get('collection-close').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  back.onclick=()=>{
    const button=returnTo;
    if(button===get('book-mine')||button===get('book-seasons')||button===get('book-years'))showBook();else showWall();
    button?.focus();
  };
  for(const cell of cells){
    const id=cell.dataset.animal;
    if(isDirection(id))cell.onclick=()=>openCard(id);
  }
  for(const cell of wall.querySelectorAll<HTMLButtonElement>('[data-group]')){
    const id=cell.dataset.group;
    if(!isDirection(id))continue;
    cell.onclick=()=>{
      const names=mansionNames(id);
      leaf.querySelectorAll('b').forEach((b,i)=>b.textContent=names[i]+'宿');
      const related=get('related-animal');
      related.textContent='查看'+get('summon-'+id).textContent;
      related.onclick=()=>openCard(id);
      view(leaf,cell.querySelector('span')!.textContent!,cell);
    };
  }
  for(const id of ['season-door','book-seasons']){
    get(id).onclick=()=>view(ring,'二十四节气',get(id));
  }
  get('book-mine').onclick=()=>view(mine,'我的星座',get('book-mine'));
  get('book-years').onclick=()=>{resetYear=true;view(years,'年轮星环',get('book-years'))};
  sign.onclick=()=>{
    const now=new Date(),term=todaysTerm(now);
    if(term>=0)mark(`term:${term}`,now);
    refresh();
  };
  window.addEventListener('storage',refresh);
  return {dialog,refresh,sighted,still(){mark('still')},eclipse(){mark('eclipse');return !pending.has('eclipse')},
    observe(name:string){mark(`lodge:${name}`);refresh()},visit:(id:Id)=>mark(`world:${id}`),opened(id:Direction){mark(`card:${id}`);refresh()}};
}
