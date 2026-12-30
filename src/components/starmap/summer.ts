import {random} from './math';

// 与 town.ts 的屋脊几何一致。下沉页使用固定底片尺寸，生活境跟随实时画布。
function rooftops(host:HTMLElement,live:boolean){
  const w=host.clientWidth,h=host.clientHeight;
  const narrow=live?w/h<.87:matchMedia('(max-aspect-ratio:6/5)').matches;
  const width=live?w:narrow?960:1920,height=live?h:narrow?1720:1080;
  const scale=Math.min(width/9.2,height/6.6);
  const points=narrow?[[.251,.55],[.109,.69]]:[[.329,.563],[.197,.712]];
  for(const [i,[a,b]] of points.entries()){
    const r=scale*(.276+.76*(b-.53));
    host.style.setProperty('--x'+i,(a-.59*r/width)*100+'%');
    host.style.setProperty('--y'+i,(b-.64*r/height)*100+'%');
  }
}

export function summerTown(){
  const town=document.getElementById('town-scene')!,art=document.getElementById('artwork')!;
  const original=town.querySelector<HTMLElement>('.summer-town')!;
  const twin=original.cloneNode(true) as HTMLElement;
  const layers=[original,twin];
  const rng=random(325);
  // 平时的盘旋与明灭全部用合成动画，只在指针靠近时调整飞行中心。
  const flies=Array.from({length:32},()=>{
    const u=.05+rng()*.9,v=.48+rng()*.39,a=rng()*6.28,s=.6+rng()*.65;
    const node=document.createElement('i');
    node.style.left=u*100+'%';node.style.top=v*100+'%';
    node.style.scale=String(s);
    node.style.animationDuration=(12/s)+'s,'+(2.6/s)+'s';
    node.style.animationDelay=(-2*a)+'s,'+(-a)+'s';
    return {node,u,v,a};
  });
  let active:HTMLElement|undefined,summer=false,still=false,count=0;
  let x=0,y=0,raf=0,release=0;
  function clear(){
    cancelAnimationFrame(raf);clearTimeout(release);raf=0;
    for(let i=0;i<count;i++)flies[i].node.style.translate='';
  }
  function sync(){
    clear();count=0;
    for(const layer of layers){
      layer.classList.toggle('moving',!still&&layer===active&&!document.hidden);
      layer.querySelector<HTMLElement>('.fireflies')!.hidden=true;
    }
    if(!active||document.hidden||!summer||still)return;
    const sky=active.querySelector<HTMLElement>('.fireflies')!;
    count=active.clientWidth<760?19:32;
    sky.replaceChildren(...flies.slice(0,count).map(f=>f.node));sky.hidden=false;
  }
  const watch=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.isIntersecting&&entry.intersectionRatio>=.48)active=entry.target as HTMLElement;
      else if(entry.target===active)active=undefined;
    }
    sync();
  },{threshold:[0,.48]});
  const size=new ResizeObserver(entries=>{
    for(const {target} of entries)rooftops(target as HTMLElement,target===twin);
    sync();
  });
  for(const layer of layers){watch.observe(layer);size.observe(layer)}
  function scatter(){
    raf=0;
    if(!active||!count)return;
    const rect=active.getBoundingClientRect();
    for(let i=0;i<count;i++){
      const {node,u,v,a}=flies[i];
      const dx=rect.x+u*rect.width-x,dy=rect.y+v*rect.height-y,d=Math.hypot(dx,dy);
      if(d>=109){node.style.translate='';continue}
      const r=(109-d)*.84;
      node.style.translate=(r*(d>1?dx/d:Math.cos(a))).toFixed(1)+'px '+(r*(d>1?dy/d:Math.sin(a))).toFixed(1)+'px';
    }
  }
  function point(e:PointerEvent){
    if(!count)return;
    clearTimeout(release);
    x=e.clientX;y=e.clientY;
    if(!raf)raf=requestAnimationFrame(scatter);
  }
  document.addEventListener('pointermove',point,{passive:true});
  document.addEventListener('pointerdown',point,{passive:true});
  document.addEventListener('pointerup',e=>{
    if(count&&e.pointerType!=='mouse')release=window.setTimeout(clear,660);
  });
  for(const event of ['pointercancel','pointerleave','scroll'])document.addEventListener(event,()=>{if(count)clear()},{passive:true});
  document.addEventListener('visibilitychange',sync);
  return {
    // 保持底图在首、WebGL 灯光在末，猫坐在屋脊和灯光之间。
    attach(){art.insertBefore(twin,art.lastElementChild)},
    update(now:Date,quiet:boolean){
      const month=now.getMonth()+1,hour=now.getHours();
      const on=month>=6&&month<=8&&(hour>=19||hour<5);
      if(on!==summer||still!==quiet){summer=on;still=quiet;sync()}
    }
  };
}
