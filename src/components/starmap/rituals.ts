import {random,smooth,ease,tau} from './math';
import {todaysTerm} from './collection';
import {day} from './dates';

const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;

// 从本地书法字形逐点采样。汇入、停留一秒、再依次散作星子；只在开场持有底片。
export function lettering(){
  const canvas=get<HTMLCanvasElement>('gold-dust'),c=canvas.getContext('2d')!;
  let grains:number[][]=[],origin=[.5,.5],start=-1;
  function clear(){
    if(start<0)return;
    start=-1;canvas.hidden=true;canvas.width=1;grains=[];
  }
  function begin(x:number,y:number){
    start=performance.now();origin=[x,y];canvas.hidden=false;
    const mask=document.createElement('canvas');mask.width=720;mask.height=270;
    const ctx=mask.getContext('2d')!;
    ctx.textBaseline='middle';ctx.textAlign='center';ctx.font='204px Brush, KaiTi, serif';
    [...'观星台'].forEach((ch,i)=>ctx.fillText(ch,130+i*230,142));
    const data=ctx.getImageData(0,0,720,270).data;
    const rand=random(827);
    for(let j=0;j<270;j+=4)for(let i=0;i<720;i+=4){
      if(data[(j*720+i)*4+3]<80)continue;
      grains.push([i-360+rand(),j-135+rand(),rand()*tau,rand(),rand(),rand()]);
    }
  }
  function draw(now:number){
    if(start<0)return;
    const t=Math.max(0,(now-start)/1000);
    if(t>=2.95){clear();return}
    const phase=t<.95?'gather':t<1.95?'hold':'scatter';
    if(canvas.dataset.phase!==phase)canvas.dataset.phase=phase;
    const w=canvas.clientWidth,h=canvas.clientHeight,s=Math.min(.98,w/865,h/430),k=Math.min(2,devicePixelRatio);
    if(canvas.width!==Math.round(w*k)||canvas.height!==Math.round(h*k)){
      canvas.width=Math.round(w*k);canvas.height=Math.round(h*k);c.setTransform(k,0,0,k,0,0);
    }
    c.clearRect(0,0,w,h);
    const fade=smooth(1.95,2.95,t);
    c.fillStyle='rgba(4,12,29,'+(.94*smooth(0,.6,t)*(1-fade))+')';c.fillRect(0,0,w,h);
    for(const [x,y,a,q,z,b] of grains){
      const u=ease(q*.22,.95,t),v=smooth(1.95+.23*z,2.95,t),bend=Math.sin(u*Math.PI)*s*230;
      const dx=origin[0]*w*(1-u)+(w/2+x*s)*u+(bend+v*w*z)*Math.cos(a);
      const dy=origin[1]*h*(1-u)+(h*.49+y*s)*u+(bend+v*h*z)*Math.sin(a);
      c.fillStyle=b>.64?'#fff5c0':b>.22?'#f3bf63':'#ffd98b';
      c.globalAlpha=(.64+.36*q)*(1-v)*u;
      const r=Math.max(1.05,(2.1+2.5*b)*s)*(1-v*.7);
      c.fillRect(dx,dy,r,r);
    }
    c.globalAlpha=1;
  }
  return {begin,clear,draw};
}

// 这是仪式动画，与 Now 的历表播报分开。当地同一个夜晚只抽签一次，午夜沿用前晚选择。
export function shooting(still:()=>boolean){
  const stage=get('stage'),button=get('meteor-toggle'),sky=get('shower'),label=button.querySelector('span')!;
  let key='',natural=false,override:boolean|undefined;
  const rand=random(133);
  const tails=Array.from({length:14},(_,i)=>{
    const tail=document.createElement('i');
    tail.style.cssText='left:'+(-9+rand()*113)+'%;top:'+(-15+rand()*61)+'%;--speed:'+(2.6+rand()*2.1)+'s;--lag:-'+(i*.56)+'s;--length:'+(86+rand()*155)+'px';
    return tail;
  });
  function sync(){
    const enabled=override??natural;
    sky.hidden=!enabled;
    if(enabled&&!sky.childElementCount)sky.append(...tails);
    sky.toggleAttribute('data-still',still());
    stage.toggleAttribute('data-shower',enabled);
    button.setAttribute('aria-pressed',String(enabled));
    label.textContent=enabled?override?'模拟中':'流星夜':'流星雨';
    button.title=enabled?'收起流星雨':'流星雨 · 模拟预览';
    button.setAttribute('aria-label',label.textContent+'，'+button.title);
  }
  button.onclick=()=>{override=!(override??natural);sync()};
  return {sync,update(date:Date){
    const night=new Date(date),hour=night.getHours();
    if(hour<5)night.setDate(night.getDate()-1);
    const evening=hour>=19||hour<5;
    const current=day(night)+'/'+evening;
    if(key===current){sync();return}
    key=current;override=undefined;
    natural=evening&&(todaysTerm(night)>=0||random(Math.imul(Number(day(night).replaceAll('-','')),0x9e3779b1))()<.035);
    sync();
  }};
}

export function lanternTrail(){
  const trail=get('trail'),lights=Array.from({length:8},()=>document.createElement('i'));
  trail.append(...lights);
  let life=0;
  const points=lights.map(()=>[-500,-500]);
  return (x:number,y:number,enabled:boolean,dt:number)=>{
    if(!enabled){
      if(!trail.hidden)trail.hidden=true;
      life=0;return;
    }
    if(x!==points[0][0]||y!==points[0][1])life=.52;
    if(life<=0){if(!trail.hidden)trail.hidden=true;return}
    if(trail.hidden)trail.hidden=false;
    life-=dt;trail.style.opacity=String(Math.min(1,life*4));
    points.forEach((p,i)=>{
      const k=i&&p[0]!==-500?1-Math.exp(-dt*28):1;
      p[0]+=((i?points[i-1][0]:x)-p[0])*k;p[1]+=((i?points[i-1][1]:y)-p[1])*k;
      lights[i].style.transform='translate('+p[0]+'px,'+p[1]+'px) scale('+(1-i*.105)+')';
    });
  };
}
