import {openingStar,patterns,type Vec,type Pair} from './catalog';
export const tau=Math.PI*2;
export const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export const smooth=(a:number,b:number,x:number)=>{
  const p=clamp((x-a)/(b-a));return p*p*(3-2*p);
};
// 同一条四次曲线，首尾速度为零，后半段以更长的尾音收束。
export function ease(a:number,b:number,x:number){
  const u=clamp((x-a)/(b-a));
  return u*u*(6+u*(3*u-8));
}
export function random(seed:number){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
export const duration=9.4, distance=330, crossing=[2.45,3.72];
export type Frame={
  quality:number;momentum:number;gather:number;flare:number;streak:number;
  w:number;h:number;cx:number;cy:number;focal:number;
  intro:number;time:number;zoom:number;yaw:number;pitch:number;
  view:Float32Array;eye:Vec;warp:number;travel:number;world:number;destination:number;
  driftX:number;driftY:number;glow:number[];draw:number[];
  // 题签居中坐标、显现程度和字面半宽高，均以画面 CSS 像素为准。
  captions:Float32Array;captionHalf:Pair;
  longitude:number;mobile:boolean;lodges:number;
  // 星表纹理与天球尺寸用相同的投影单位。天气层复用帧时钟，暂停时不推进。
  atlas?:HTMLCanvasElement;spin:number;radius:number;
  ridge:Float32Array;sun:Float32Array;zenith:Float32Array;horizon:Float32Array;
  daylight:number;twilight:number;season:number;
  rain:number;snow:number;fog:number;wind:number;gust:number;breath:number;
  // 光标位置以 CSS 像素记录。移动端触摸结束后会清空，避免引力停在旧位置。
  cursor:Pair;
};
export function initFrame():Frame{
  return {quality:1,momentum:0,gather:0,flare:0,streak:0,w:0,h:0,cx:0,cy:0,focal:1,intro:0,time:0,zoom:1,yaw:0,pitch:0,
    view:new Float32Array(9),eye:[0,0,0],warp:0,travel:0,world:0,destination:-1,driftX:0,driftY:0,
    glow:patterns.map(()=>0),draw:patterns.map(()=>0),captions:new Float32Array(3*patterns.length),
    ridge:new Float32Array(3),sun:new Float32Array([0,0,0,1]),zenith:new Float32Array(3),horizon:new Float32Array(3),
    spin:0,radius:1,daylight:0,twilight:0,season:0,rain:0,snow:0,fog:0,wind:0,gust:0,breath:0,
    captionHalf:[0,0],longitude:0,mobile:false,lodges:0,cursor:[-400,-400]};
}

// 时间、横移、升降、视距、侧倾。两道环的开口与路径共用相交点。
const path=[
  [0,22,-24,56.8,0],[.65,21.9,-23.95,62,.025],[1.5,20,-23,82,.08],
  [2.45,19,-22,107,.16],[2.95,18,-16,127,.065],[3.2,17,-6,139,-.02],
  [3.72,13,25,170,-.18],[4.42,4,14,230,-.105],
  [5.4,-1,3,304,-.01],[6.35,0,0,distance,0],[7,0,0,distance,0]
];
export function track(t:number){
  const i=clamp(path.findIndex(p=>p[0]>t)-1,0,path.length-2);
  const a=path[i],b=path[i+1],p=path[i-1]??a,q=path[i+2]??b;
  const dt=b[0]-a[0],u=clamp((t-a[0])/dt);
  return [1,2,3,4].map(k=>mix(a[k],b[k],u*u*(3-2*u))+
    u*(1-u)*dt*((1-u)*(b[k]-p[k])/(b[0]-p[0])-u*(q[k]-a[k])/(q[0]-a[0])));
}
export function camera(f:Frame){
  const {intro:t,w,h,travel}=f;
  const portrait=w/h<=1.2;
  const size=portrait?Math.min(w*.457,h*.253):Math.min(h*.39,w*.302);
  const settle=smooth(3.6,6.35,t);
  f.cx=w*(.5+(portrait?0:.015)*settle);
  f.cy=h*(.5+(portrait?.025:-.028)*settle);
  // 短边决定穿越时的视角。落稳后焦距固定，所有缩放均移动相机。
  f.focal=mix(Math.min(w,h)*.79,size*Math.sqrt((distance/118)**2-1),settle)/(1+.34*f.warp);
  const inFlight=t<6.35;
  const [px,py,pz,roll]=inFlight?track(t):[0,0,distance/f.zoom,0];
  // 第一环合拢时回望环口，随后抬头迎接第二环。
  const pitch=f.pitch+.242*smooth(2.42,3.13,t)*(1-smooth(3.22,3.81,t));
  const a=Math.cos(f.yaw),b=Math.sin(f.yaw),c=Math.cos(pitch),d=Math.sin(pitch);
  const r=Math.cos(roll),s=Math.sin(roll);
  // 矩阵按列排列，和 GLSL 使用相同的右手坐标。第三行是从原点到相机的方向。
  const m=f.view;
  m.set([r*a-s*b*d,-s*a-r*b*d,b*c,s*c,r*c,d,-r*b-s*a*d,s*b-r*a*d,a*c]);
  const target=patterns[f.destination];
  for(let i=0;i<3;i++){
    const eye=inFlight?[px,py,pz][i]:pz*m[i*3+2];
    f.eye[i]=target?mix(eye,target.center[i]-19*m[i*3+2],travel):eye;
  }
}
// 返回屏幕坐标和到相机的正向距离。聚焦时沿标签射线推进，标签停在原位。
export function project(f:Frame,p:Vec):Vec{
  const x=p[0]-f.eye[0],y=p[1]-f.eye[1],z=p[2]-f.eye[2],m=f.view;
  const d=-m[2]*x-m[5]*y-m[8]*z;
  const k=f.focal/Math.max(.01,d);
  return [f.cx+(m[0]*x+m[3]*y+m[6]*z)*k,f.cy-(m[1]*x+m[4]*y+m[7]*z)*k,d];
}
export function labelAt(f:Frame,i:number):Vec{
  const {center:[x,y,z],label:[u,v]}=patterns[i];
  return project(f,[x+u,y+v,z]);
}
export function nodeAt(f:Frame,i:number,j:number):Vec{
  const {center,points,label}=patterns[i],p=points[j];
  let [x,y,z]=center;
  // 两次穿环后，趁「生活」星群隐去再点亮的间隙展开，保留起镜星和相机的相对位置。
  if(i===0&&f.intro<5.65){
    const spread=smooth(3.73,5.65,f.intro);
    x=mix(openingStar[0],x,spread);y=mix(openingStar[1],y,spread);z=mix(openingStar[2],z,spread);
  }
  const g=f.glow[i]*(1-smooth(0,.55,f.travel)),push=g*(g>0?.265:.24);
  return project(f,[x+p[0]+(f.eye[0]-x-label[0])*push,
    y+p[1]+(f.eye[1]-y-label[1])*push,z+p[2]+(f.eye[2]-z)*push]);
}
export const rotationPerSecond=.0028;
export const pointers=new Map<number,Pair>();
