import {lettering} from './rituals';

import {day} from './dates';
import {patterns,type Id} from './catalog';

const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;

// 起镜和重播都从访客的触点出发。预热时点亮的星也会等首帧就绪。
export function firstLight(ring:()=>void){
  const door=get<HTMLButtonElement>('ignite'),star=door.querySelector<HTMLElement>('.aureole')!;
  const dust=lettering();
  let point=[.5,.5];
  let opened=false,litAt=-1,deadline=0;
  function shine(){
    litAt=performance.now();
    door.classList.add('kindled');dust.begin(point[0],point[1]);
  }
  function begin(){
    if(door.hidden)return;
    deadline=performance.now()+8000;
    if(opened)shine();
  }
  function kindle(x=.5,y=.5){
    if(opened||door.hidden)return;
    opened=true;point=[x,y];
    star.style.left=x*100+'%';star.style.top=y*100+'%';
    if(deadline)shine();
  }
  door.onclick=e=>{
    if(!opened)ring();
    const r=door.getBoundingClientRect();
    if(e.detail)kindle((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
    else kindle();
  };
  function hide(){dust.clear();door.hidden=true;opened=true}
  return {
    begin,hide,
    replay(){
      door.hidden=false;
      dust.clear();opened=false;litAt=-1;door.classList.remove('kindled');
      star.style.left=star.style.top='';
      begin();door.focus({preventScroll:true});
    },
    waiting(now:number){
      if(door.hidden)return false;
      if(!opened&&now>=deadline)kindle();
      dust.draw(now);
      if(!opened||now-litAt<1900)return true;
      if(now-litAt>=2950)hide();
      return false;
    }
  };
}

type Wish={line:string;date:number;day?:string;wall?:boolean;meteor?:boolean};
const storageKey=(id:Id)=>'observatory:lamps:v1:'+id;
// 星灯与文章和星位分开存放。只将句子写入文本节点，不交给 HTML、URL 或内容集合。
export function readLamps(id:Id):Wish[]{
  const data:unknown=JSON.parse(localStorage.getItem(storageKey(id))??'[]');
  if(!Array.isArray(data))throw Error('format');
  return data.filter(row=>row&&typeof row.line==='string'&&row.line.length<=60&&Number.isSafeInteger(row.date));
}

export function createLamps(still:()=>boolean){
  const stage=get('stage'),button=get<HTMLButtonElement>('light-lamp'),group=get('wishes');
  const dialog=get<HTMLDialogElement>('wish'),input=get<HTMLInputElement>('wish-line');
  const post=get<HTMLInputElement>('wish-wall');
  const error=get('wish-error'),hint=get('lamp-hint'),flight=get('flight'),list=get('wish-list');
  let meteor=false,pressStar=false;
  let world:Id|undefined,items:Wish[]=[],blocked=false;
  let hold=0,held=-1,x=0,y=0,hideHint=0,pressArtwork=false,consumed=false;
  let flying:Animation|undefined;
  function cancel(){
    clearTimeout(hold);held=-1;button.classList.remove('holding');
  }
  function ground(){
    flying?.cancel();flying=undefined;flight.hidden=true;
    group.firstElementChild?.classList.remove('ascending');
  }
  function notice(message:string){
    hint.textContent=message;hint.hidden=false;clearTimeout(hideHint);
    hideHint=window.setTimeout(()=>hint.hidden=true,2600);
  }
  function close(){
    world=undefined;cancel();ground();dialog.close();hint.hidden=group.hidden=true;
    group.replaceChildren();input.value='';list.replaceChildren();items=[];
  }
  function show(index=-1){
    if(!world||dialog.open)return;
    cancel();hint.hidden=true;ground();
    get('wish-title').textContent=patterns.find(p=>p.id===world)!.name+' · 星灯';
    meteor=stage.hasAttribute('data-shower')||pressStar;pressStar=false;
    get('meteor-wish').hidden=!meteor;
    post.checked=false;input.value='';error.textContent=blocked?'无法读取本地星灯，请检查浏览器的网站存储权限。':'';
    list.replaceChildren(...items.map(({line,date},i)=>{
      const row=document.createElement('li'),time=document.createElement('time');
      const words=document.createElement('p'),remove=document.createElement('button');
      time.textContent=new Date(date).toLocaleDateString('zh-CN');
      if(items[i].meteor===true)time.textContent='☄ '+time.textContent;
      words.textContent=line;remove.type='button';remove.textContent='熄灭';
      remove.setAttribute('aria-label','熄灭第'+(i+1)+'盏灯');
      remove.onclick=()=>{
        if(remove.textContent!=='确认熄灭'){remove.textContent='确认熄灭';return}
        if(!save(items.filter((_,j)=>j!==i)))return;
        draw();dialog.close();button.focus({preventScroll:true});
      };
      if(i===index){row.className='chosen';row.tabIndex=-1}
      const toggle=document.createElement('label'),box=document.createElement('input');
      box.type='checkbox';box.checked=items[i].wall===true;toggle.className='wall-toggle';
      toggle.append(box,'挂上星语墙');
      box.onchange=()=>{
        if(!save(items.map((wish,j)=>i===j?{...wish,wall:box.checked}:wish)))box.checked=!box.checked;
      };
      row.append(time,words,remove,toggle);return row;
    }));
    input.autofocus=index<0;dialog.showModal();
    if(index>=0)(list.children[index] as HTMLElement)?.focus();
    else input.focus({preventScroll:true});
  }
  function save(next:Wish[]){
    if(!world||blocked)return false;
    try{
      localStorage.setItem(storageKey(world),JSON.stringify(next));
      items=next;window.dispatchEvent(new Event('lamps-changed'));return true;
    }catch{
      error.textContent='未能保存，文字仍在输入框里。请检查本地存储权限和可用空间。';
      return false;
    }
  }
  // 每个世界只在天际显示最近五盏，早先的句子仍可从点灯窗逐条重读。
  const anchors=[[.64,.265],[.38,.32],[.81,.368],[.49,.205],[.22,.39]];
  function draw(){
    ground();group.hidden=false;
    group.replaceChildren(...items.slice(0,anchors.length).map((_,i)=>{
      const star=document.createElement('button'),[u,v]=anchors[i];
      star.className='wish-star';star.style.left=u*100+'%';star.style.top=v*100+'%';
      star.setAttribute('aria-label','读第'+(i+1)+'盏星灯');
      star.setAttribute('aria-haspopup','dialog');
      star.onclick=()=>show(i);return star;
    }));
  }
  function arrive(id:Id){
    world=id;blocked=false;
    try{items=readLamps(id)}catch{items=[];blocked=true}
    draw();
  }
  function rise(){
    if(still())return;
    const star=group.firstElementChild!,w=stage.clientWidth,h=stage.clientHeight;
    const [u,v]=anchors[0];
    const at=(x:number,y:number,turn:number,s:number)=>'translate3d('+w*x+'px,'+h*y+'px,0) rotate('+turn+'deg) scale('+s+')';
    star.classList.add('ascending');flight.hidden=false;
    const a=flight.animate([
      {transform:at(.5,.91,-6,.64),opacity:0,offset:0},
      {transform:at(.49,.78,-5,1),opacity:1,offset:.15},
      {transform:at(.53,.56,7,.89),opacity:1,offset:.44},
      {transform:at(.63,.355,-4,.62),opacity:1,offset:.73},
      {transform:at(u,v,0,.22),opacity:1,offset:.93},
      {transform:at(u,v,0,.08),opacity:0,offset:1}
    ],{duration:1820,easing:'cubic-bezier(.27,.08,.3,1)',fill:'forwards'});
    flying=a;
    a.onfinish=()=>{if(flying===a)ground()};
  }
  dialog.querySelector('form')!.onsubmit=e=>{
    e.preventDefault();
    const line=input.value.trim();
    if(!world||!line){error.textContent='请先写下一句话。';input.focus();return}
    if(!save([{line,date:Date.now(),day:day(new Date()),...(meteor?{meteor:true}:{}),...(post.checked?{wall:true}:{})},...items]))return;
    dialog.close();input.value='';draw();rise();
    get('status').textContent=post.checked?'已挂到小镇星语墙，仅此浏览器可见。':'星灯已保存在此浏览器，点亮的星星可以重读。';
  };
  get('wish-close').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  dialog.onclose=()=>{input.value='';list.replaceChildren()};
  // 从空白处或点灯键长按均可。短按、拖动、双指缩放、表单与内容链接互不抢事件。
  stage.addEventListener('pointerdown',e=>{
    cancel();consumed=false;pressStar=false;
    if(!world||dialog.open||!e.isPrimary||e.button!==0||stage.querySelector('dialog[open]'))return;
    const target=e.target as Element,control=target.closest('button,a,input,dialog');
    if(control&&control!==button)return;
    pressStar=stage.hasAttribute('data-shower');
    pressArtwork=control!==button;
    if(!pressArtwork)button.setPointerCapture(e.pointerId);
    held=e.pointerId;x=e.clientX;y=e.clientY;
    button.classList.add('holding');
    hold=window.setTimeout(()=>{consumed=true;show()},620);
  },true);
  stage.addEventListener('pointermove',e=>{
    if(e.pointerId===held&&Math.hypot(x-e.clientX,y-e.clientY)>9)cancel();
  },true);
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    stage.addEventListener(event,e=>{if((e as PointerEvent).pointerId===held)cancel()},true);
  }
  // 长按已弹窗时，触屏松手会向新出现的背景或表单补发鼠标事件。
  // 只消费本次长按，下一次 pointerdown 即可正常点选、关闭或提交。
  stage.addEventListener('touchend',e=>{
    if(consumed&&e.cancelable)e.preventDefault();
  },{capture:true,passive:false});
  stage.addEventListener('click',e=>{
    if(consumed&&e.detail){e.preventDefault();e.stopPropagation()}
  },true);
  stage.addEventListener('contextmenu',e=>{
    if(held!==-1||consumed&&dialog.open&&!(e.target as Element).closest('dialog'))e.preventDefault();
  });
  window.addEventListener('blur',cancel);
  window.addEventListener('resize',()=>{cancel();ground()});
  window.addEventListener('storage',e=>{
    if(world&&(!e.key||e.key===storageKey(world))){
      arrive(world);if(dialog.open){dialog.close();notice('其他页面更新了星灯')}
    }
  });
  button.onclick=e=>{
    if(!e.detail)show();
    else if(!consumed)notice('长按点灯或夜空，留下一句话');
  };
  return {dialog,arrive,close,ground,heldPress:()=>consumed&&pressArtwork};
}
