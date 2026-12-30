import {SunPosition} from 'astronomy-engine';
import {patterns,terms,type Id} from './catalog';
import {directions,isDirection,mansionNames,type Direction} from './compass';
import {readLamps} from './lamps';

const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const prefix='observatory:album:v1:';
type Mark=`world:${Id}`|`card:${Direction}`|`term:${number}`;
const pad=(n:number)=>String(n).padStart(2,'0');
const day=(t:Date)=>[t.getFullYear(),pad(t.getMonth()+1),pad(t.getDate())].join('-');

// 比较两个本地午夜前一毫秒的黄经分区。跨过 0° 的春分也算，节气持续期内不补签。
export function todaysTerm(now:Date){
  const y=now.getFullYear(),m=now.getMonth(),d=now.getDate();
  const sector=(n:number)=>Math.floor(SunPosition(new Date(y,m,n,0,0,0,-1)).elon/15)%24;
  const today=sector(d+1);
  return today===sector(d)?-1:today;
}
export function collection(openCard:(id:Direction)=>void){
  const dialog=get<HTMLDialogElement>('collection'),heading=get('collection-title');
  const wall=get('card-wall'),leaf=get('mansion-leaf'),ring=get('seasons'),book=get('album');
  const album=get('view-book'),atlas=get('view-wall'),back=get('wall-back');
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
    if(read(key)&&(key.startsWith('term:')?read(key)===date:true))return;
    try{localStorage.setItem(prefix+key,date);pending.delete(key)}
    catch{pending.set(key,date);unavailable=true}
  }
  function note(){
    get('save-note').textContent=unavailable||pending.size?'本地存储不可用，部分进度仅本页可见。':'仅保存在此浏览器';
  }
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
    if(!book.hidden){
      const lines:{name:string;line:string;date:number}[]=[];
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
      get('stamp-dates').replaceChildren(...saved.sort((a,b)=>b.date.localeCompare(a.date)).map(item=>{
        const li=document.createElement('li');li.textContent=item.name+' · '+item.date;return li;
      }));
      get('lamp-count').textContent=String(lines.length);
      get('album-lamps').replaceChildren(...lines.sort((a,b)=>b.date-a.date).map(lamp=>{
        const li=document.createElement('li'),tag=document.createElement('small'),p=document.createElement('p');
        tag.textContent=lamp.name+' · '+day(new Date(lamp.date));
        p.textContent=lamp.line;li.append(tag,p);return li;
      }));
    }
    get('collection-count').textContent=!wall.hidden?'已阅 '+opened+' / 4':!ring.hidden?count:!book.hidden?'':'二十八宿';
    note();
  }
  function view(panel:HTMLElement,title:string,from?:HTMLElement){
    returnTo=from??null;
    for(const tab of [wall,book,leaf,ring])tab.hidden=tab!==panel;
    back.hidden=!from;
    const inBook=panel===book||from===get('book-seasons');
    back.textContent=inBook?'‹ 集星册':'‹ 图鉴';
    album.setAttribute('aria-pressed',String(inBook));
    atlas.setAttribute('aria-pressed',String(!inBook));
    heading.textContent=title;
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
  get('collection-close').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  back.onclick=()=>{
    const button=returnTo;
    if(button===get('book-seasons'))showBook();else showWall();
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
  sign.onclick=()=>{
    const now=new Date(),term=todaysTerm(now);
    if(term>=0)mark(`term:${term}`,now);
    refresh();
  };
  window.addEventListener('storage',refresh);
  return {dialog,refresh,visit:(id:Id)=>mark(`world:${id}`),opened(id:Direction){mark(`card:${id}`);refresh()}};
}
