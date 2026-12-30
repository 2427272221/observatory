import type { Pair } from '../catalog';
import { clamp, random, tau } from '../math';
import type { Light } from './light';

export type Ink = CanvasRenderingContext2D;
export type Plate = {
  w:number; h:number; ratio:number; portrait:boolean;
  x:number; y:number; unit:number;
  paper:Ink; light:Light;
};
export type Scene = {
  slots:Pair[];
  draw:(time:number,pointer:Pair,still:boolean,focus:number,arrival:number)=>void;
  drift?:(time:number)=>Pair;
  turn?:(dx:number, dy:number)=>void;
};

export function canvas(w:number,h:number,ratio:number) {
  const layer=document.createElement('canvas');
  layer.width=Math.round(w*ratio);
  layer.height=Math.round(h*ratio);
  return layer;
}
export function brush(layer:HTMLCanvasElement,ratio:number) {
  const ctx=layer.getContext('2d')!;
  ctx.scale(ratio,ratio);
  return ctx;
}
export function plate(w:number,h:number,light:Light,raster=false):Plate {
  const ratio=Math.min(devicePixelRatio,2);
  const portrait=w/h<=1.2;
  const base=canvas(w,h,ratio);
  const paper=base.getContext('2d',{willReadFrequently:raster})!;
  paper.scale(ratio,ratio);
  return {w,h,ratio,portrait,paper,light,
    x:w*(portrait?.5:.563),y:h*(portrait?.535:.49),
    unit:clamp(Math.min(w,h)/830,.64,1.4)};
}

export function line(c:Ink,points:Pair[],color:string,width=1){
  c.strokeStyle=color;c.lineWidth=width;
  c.beginPath();
  for(const p of points)c.lineTo(...p);
  c.stroke();
}
export function arc(c:Ink,x:number,y:number,r:number,color:string,width=1,a=0,b=tau){
  c.beginPath();c.arc(x,y,r,a,b);
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
export function dot(c:Ink,x:number,y:number,r:number,color:string){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
}
export function halo(c:Ink,x:number,y:number,r:number,color:string,stretch=1){
  c.save();c.translate(x,y);c.scale(1,stretch);
  const g=c.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,color);g.addColorStop(1,'transparent');
  c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore();
}
// 星芒尖端收束成笔锋，空星位只画外圈，和公开条目的实心星核区分。
export function flare(c:Ink,x:number,y:number,r:number,color:string){
  c.save();c.translate(x,y);c.fillStyle=color;c.beginPath();
  for(let i=0;i<4;i++){
    c.lineTo(r,0);c.quadraticCurveTo(.06*r,.06*r,0,r);c.rotate(tau/4);
  }
  c.fill();c.restore();
}
export function socket(c:Ink,x:number,y:number,r:number,ink='#e9c681'){
  halo(c,x,y,r*3,ink+'3d');
  arc(c,x,y,r,ink+'ad',.85);
  dot(c,x,y,r*.52,'#081528');
  arc(c,x,y,r*.54,ink+'bc',.8);
  for(let i=0;i<4;i++){
    const a=i*tau/4;
    dot(c,x+Math.cos(a)*r*1.28,y+Math.sin(a)*r*1.28,.95,ink);
  }
}

// 不使用照片或数据底图。各世界以不同色温的星尘和星表刻度衔接主星图。
export function night(p:Plate,seed:number,colors:string[]){
  const {paper:c,w,h,unit}=p;
  const g=c.createLinearGradient(0,0,0,h);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  c.fillStyle=g;c.fillRect(0,0,w,h);
  const rng=random(seed);
  for(let i=0;i<w*h*.00145;i++){
    const x=rng()*w,y=rng()*h;
    const light=rng()**4;
    const r=(.32+light*.93)*unit;
    const color=rng()<.2?'#f9d08a':'#b9d9ff';
    c.globalAlpha=.2+rng()*.56;
    if(light>.91)halo(c,x,y,r*7,color+'47');
    if(light>.977)flare(c,x,y,5.4*r,color);
    dot(c,x,y,r,color);
  }
  c.globalAlpha=1;
}

export function rim(c:Ink,x:number,y:number,r:number,n:number,ink:string,major=6){
  c.save();c.translate(x,y);c.beginPath();
  for(let j=0;j<n;j++){
    c.moveTo(r,0);c.lineTo(r+(j%major===0?8:2.4),0);c.rotate(tau/n);
  }
  c.lineWidth=.8;c.strokeStyle=ink;c.stroke();c.restore();
}

export function pointAlong(path:Pair[],lengths:number[],d:number):Pair{
  let i=1;
  while(i<lengths.length-1&&lengths[i]<d)i++;
  const [x,y]=path[i-1],[u,v]=path[i];
  const k=clamp((d-lengths[i-1])/(lengths[i]-lengths[i-1]||1));
  return [x+(u-x)*k,y+(v-y)*k];
}
