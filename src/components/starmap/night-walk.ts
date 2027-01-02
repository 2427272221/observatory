import {clamp} from './math';
import {quiet} from './motion';

const get=(id:string)=>document.getElementById(id)!;
const lines=['守夜人 · 今夜的星，我替你守着。','猫 · 踏过屋脊，不惊一颗星。','灯笼 · 风过长街，有人留灯。','题字 · 一灯照见万重山。'];
const spots=[
  [[.74,.57],[.26,.65],[.77,.28],[.23,.32]],
  [[.32,.57],[.67,.67],[.72,.32],[.24,.28]]
];

export function nightWalk(prepare:()=>void){
  const root=get('night-walk') as HTMLDialogElement;
  const stage=get('stage');
  const glass=root.querySelector<HTMLElement>('.night-glass')!;
  const lamp=root.querySelector<HTMLElement>('.hand-lamp')!;
  const items=[...root.querySelectorAll<HTMLElement>('.encounter')];
  const keys=[...root.querySelectorAll<HTMLButtonElement>('.night-note div button')];
  const change=get('night-switch'),caption=get('night-line');
  let town=false,focus=-1,raf=0,x=0,y=0,w=0,h=0,radius=0;
  let previous=0,origin:HTMLElement;
  let settle=0;
  function moving(on:boolean){
    if(on!==Boolean(settle)){
      for(const el of [glass,lamp])el.style.willChange=on?'transform':'';
      for(const el of items)el.style.willChange=on?'opacity':'';
      stage.toggleAttribute('data-light-moving',on);
    }
    clearTimeout(settle);settle=0;
    if(on)settle=window.setTimeout(()=>moving(false),180);
  }
  const route=()=>spots[Number(town)];
  function paint(){
    raf=0;
    // 光晕和暗场共用一张固定渐变，仅镜头位移。尘埃保留自己的坐标系。
    moving(true);
    glass.style.transform=lamp.style.transform='translate3d('+x+'px,'+y+'px,0)';
    let found=-1,best=radius*.69;
    route().forEach(([u,v],i)=>{
      const distance=Math.hypot(x-u*w,y-v*h);
      // 距离按光圈半径归一化，藏景只参与合成，无需反复栅格化 SVG 和阴影。
      const k=clamp((distance/radius-.58)/.41);
      const alpha=String(1-k*k*(3-2*k));
      if(items[i].style.opacity!==alpha)items[i].style.opacity=alpha;
      if(distance<best){found=i;best=distance}
    });
    if(focus===found)return;
    focus=found;
    caption.textContent=focus<0?'移动提灯，寻四处微光':lines[focus];
    keys.forEach((key,i)=>key.setAttribute('aria-pressed',String(i===focus)));
    if(focus>=0)keys[focus].classList.add('seen');
  }
  function aim(a:number,b:number){
    x=clamp(a,0,w);y=clamp(b,0,h);
    if(!raf)raf=requestAnimationFrame(paint);
  }
  function find(i:number){const [a,b]=route()[i];aim(a*w,b*h)}
  function layout(){
    if(!root.open)return;
    w=root.clientWidth;h=root.clientHeight;
    radius=clamp(Math.min(w,h)*.25,90,235);
    root.style.setProperty('--radius',radius+'px');
    change.textContent=town?'↑　去星图':'↓　去小镇';
    root.dataset.place=town?'town':'map';
    // 在同一层提灯，背景始终是正在运行的小镇或星图，保留原有时段设置。
    scrollTo({top:town?get('journal').offsetTop:0,behavior:'instant'});
    route().forEach(([a,b],i)=>{
      items[i].style.left=a*100+'%';items[i].style.top=b*100+'%';
    });
    find(Math.max(0,focus));
  }
  function start(place:boolean){
    previous=scrollY;town=place;focus=-2;
    origin=get(place?'night-town':'night-map');
    prepare();
    stage.dataset.walk='';
    get('journal').dataset.walk='';
    keys.forEach(k=>k.classList.remove('seen'));
    root.toggleAttribute('data-still',quiet());
    root.showModal();layout();
  }
  function close(){
    if(!root.open)return;
    cancelAnimationFrame(raf);raf=0;moving(false);
    delete stage.dataset.walk;delete get('journal').dataset.walk;
    root.close();
    scrollTo({top:previous,behavior:'instant'});
    origin.focus({preventScroll:true});
  }
  root.onpointermove=root.onpointerdown=e=>{
    if((e.target as Element).closest('button'))return;
    aim(e.clientX,e.clientY);
  };
  root.onkeydown=e=>{
    const delta:Record<string,number[]>={
      ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]
    };
    if(Object.hasOwn(delta,e.key)){
      e.preventDefault();
      const [dx,dy]=delta[e.key];aim(x+dx*radius*.36,y+dy*radius*.36);
    }
  };
  keys.forEach((key,i)=>key.onclick=()=>find(i));
  window.addEventListener('resize',layout);
  change.onclick=()=>{town=!town;layout()};
  get('night-map').onclick=()=>start(false);
  get('night-town').onclick=()=>start(true);
  get('stop-night').onclick=close;
  root.oncancel=e=>{e.preventDefault();close()};
  return {get open(){return root.open},get moving(){return !!settle}};
}
