import {ease,smooth,type Frame} from './math';
import {patterns} from './catalog';

const element=(id:string)=>document.getElementById(id)!;
const placements=new WeakMap<HTMLElement,{x:number;y:number;s:number}>();
const alphaCache=new WeakMap<HTMLElement,number>();
function opacity(el:HTMLElement,value:number){
  if(alphaCache.get(el)===value)return;
  alphaCache.set(el,value);el.style.opacity=String(value);
}
function move(el:HTMLElement,x:number,y:number,s=1){
  // 山脊仅在移动超过八分之一像素时提交新矩阵，避免整屏透明层随细微自转反复合成。
  x=Math.round(8*x)/8;y=Math.round(8*y)/8;s=Math.round(s*1e5)/1e5;
  const last=placements.get(el);
  if(last&&last.x===x&&last.y===y&&last.s===s)return;
  placements.set(el,{x,y,s});
  el.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+s+')';
}

// 山谷摄像机。GPU、作品题签和降级画面共享投影，避免灯位浮离山脊。
export const depths=[12,7.6,5.2,3.8,2.7];
export const fogTop=[.32,.42,.54,.66];
export function valleyView(f:Frame,i:number){
  const k=f.world,t=f.time;
  const approach=.63*(1-k)+.062*Math.cos(t*.26);
  const sx=.34*Math.sin(t*.32)+.6*(f.driftX+Math.sin(f.yaw)*.62);
  const sy=f.driftY+Math.sin(f.pitch)*.82;
  const z=depths[i];
  const scale=Math.max(.88,z/(z+approach));
  return {x:-.13*sx/z,y:(.055*sy+.07*(1-k))/z,scale,
    wind:.086*Math.sin(t*(.112+i*.03)+i*1.2),lift:5*Math.cos(t*.49+i)/f.h};
}

// 月光在雾里分出一笔细岔。两端透明，底部收进第二重山雾。
function moonTrace(){
  const canvas=element('moon-trace') as HTMLCanvasElement;
  const c=canvas.getContext('2d')!;
  const ink=c.createLinearGradient(0,46,0,360);
  ink.addColorStop(0,'#cfecff00');ink.addColorStop(.29,'#ecf9ffde');
  ink.addColorStop(.62,'#cbeaffaa');ink.addColorStop(1,'#a2cdff00');
  c.strokeStyle=ink;c.lineCap='round';
  for(const [width,blur,alpha] of [[40,28,.34],[14,10,.45],[4,2,.71],[2.2,0,.94]]){
    c.filter=blur?'blur('+blur+'px)':'none';
    c.globalAlpha=alpha;c.lineWidth=width;
    c.beginPath();c.moveTo(186,382);c.bezierCurveTo(271,201,471,320,552,30);c.stroke();
    c.globalAlpha=alpha*.62;c.lineWidth=width*.65;
    c.beginPath();c.moveTo(337,248);c.quadraticCurveTo(424,205,410,89);c.stroke();
  }
  return canvas;
}
export const moonlight=(t:number)=>.68+.26*Math.sin(t*.67);
export const traceWidth=(f:Frame)=>Math.min(.62,.398*f.h/f.w);

export function landscape(){
  const peaks=element('peaks'),ridge=element('ridge'),valley=element('valley'),horizon=element('horizon');
  const terrace=element('terrace'),moon=element('luna'),world=element('mountains');
  const trace=moonTrace();
  const shore=element('shore'),gate=element('gate'),flock=element('flock'),pass=element('pass');
  const crest=element('crest'),gorge=element('gorge');
  const ranges=Array.from(document.querySelectorAll<HTMLElement>('.range'));
  const fog=Array.from(document.querySelectorAll<HTMLElement>('.fog'));
  // 只让近枝离焦，不对整幅画面做模糊。随航程逆行，抵达或跳过时清掉滤镜。
  const leaves=[...document.querySelectorAll<HTMLElement>('#shore .bough,#shore .old-pine,#shore .thicket,#gorge .bough,#gorge .old-pine,#gorge .thicket,.still-life')];
  let previous=-1;
  function focus(t:number){
    if(t===previous)return;
    previous=t;
    const fall=ease(0,.45,t)*(1-ease(.5,1,t));
    for(const leaf of leaves){
      const incoming=!leaf.closest('#shore');
      const amount=fall*(incoming?1.2:1);
      leaf.style.filter=amount?'blur('+(amount*5).toFixed(2)+'px)':'';
      leaf.style.scale=amount?String(1+amount*.28):'';
    }
  }
  return (f:Frame)=>{
    const {w,h,time:t}=f;
    focus(f.travel);
    const k=patterns[f.destination]?.id==='visual'?f.world:0;
    const x=f.driftX+Math.sin(f.yaw)*.62,y=f.driftY+Math.sin(f.pitch)*.82;
    const arrival=1-smooth(4.07,6.76,f.intro);
    const wind=Math.sin(t*.19)+f.wind;
    opacity(horizon,.32+.54*f.fog+.16*f.rain);
    opacity(valley,.38+.5*f.fog+.19*f.snow);
    const final=1-smooth(.12,.65,f.travel);
    const veil=Math.max(.004,(1-arrival)*final);
    opacity(terrace,veil);opacity(shore,veil);
    if(arrival!==1&&final>0){
      move(crest,-x*6,2*y+(arrival+f.travel)*h*.05);
      move(gate,-x*13,4*y+(arrival+f.travel)*h*.1);
      move(flock,Math.sin(t*.087)*.071*w,Math.sin(t*.21)*h*.013);
      const sweep=(arrival+f.travel)*h;
      move(peaks,-x*4,3*y+.054*sweep,1+arrival*.073+.08*f.travel);
      move(ridge,-x*Math.min(w*.027,26),y*8+.133*sweep,1+arrival*.16+f.travel*.21);
      move(horizon,-x*7-wind*.023*w,4*y+3*Math.sin(t*.28)+.025*sweep);
      move(valley,-x*13+w*.036*(Math.sin(t*.23+.7)+f.wind),6*y+4*wind+.068*sweep);
    }
    const rise=smooth(5.45,7.33,f.intro);
    opacity(moon,Math.max(.004,rise*(final+k)));
    move(moon,3*x-k*w*.1,(1-rise)*76+3*y-k*h*.052,1+.25*k);
    opacity(world,k);
    if(k===0)return;
    move(gorge,-x*16,7*y,1+.055*(1-k));
    move(pass,Math.sin(t*.068)*.11*w,Math.cos(t*.28)*h*.012);
    const fallback=!element('chart').hidden;
    if(fallback){
      trace.style.opacity=String(moonlight(t));
      trace.style.width=traceWidth(f)*w+'px';
    }
    // 从谷口向内推进。透视平面按各自视距投影，灯火题签和山脊处于同一深度。
    for(let i=0;i<ranges.length;i++){
      if(!fallback&&i!==1&&i!==2&&i!==3)continue;
      const view=valleyView(f,i);
      move(ranges[i],w*view.x,h*view.y,view.scale);
      if(fallback&&i<fog.length)move(fog[i],w*view.wind,h*view.lift);
    }
  };
}
