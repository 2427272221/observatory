import { Body, Illumination, MoonPhase, SunPosition } from 'astronomy-engine';
import {terms} from './catalog';

export function skyAt(date:Date) {
  const phase=MoonPhase(date);
  const longitude=SunPosition(date).elon;
  const fraction=Illumination(Body.Moon,date).phase_fraction;
  const sector=Math.floor(longitude/15)%24;
  const name=phase<9 || phase>=351?'新月':phase<81?'蛾眉月':phase<99?'上弦月':
    phase<171?'盈凸月':phase<189?'满月':phase<261?'亏凸月':phase<279?'下弦月':'残月';
  return { phase, fraction, name, longitude, sector, term:terms[sector] };
}

// 将球面法线与太阳方向点乘，负值一侧仅保留微弱地照光。
export function paintMoon(canvas:HTMLCanvasElement, phase:number) {
  const c=canvas.getContext('2d')!;
  const n=canvas.width;
  const pic=c.createImageData(n,n);
  const theta=phase*Math.PI/180;
  const dot=(x:number,y:number,z:number)=>x*Math.sin(theta)-z*Math.cos(theta);
  const hash=(x:number,y:number)=>{
    const t=Math.sin(x*127.1+y*311.7)*43758.545;
    return t-Math.floor(t);
  };
  // 四个噪声频段共用整数格点，避免每个像素重复计算格点正弦。
  const grid=Array.from({length:76},(_,j)=>Array.from({length:76},(_,i)=>hash(i-38,j-38)));
  function noise(x:number,y:number){
    const a=Math.floor(x),b=Math.floor(y);
    const dx=x-a,dy=y-b;
    return ((1-dx)*grid[b+38][a+38]+dx*grid[b+38][a+39])*(1-dy)+((1-dx)*grid[b+39][a+38]+dx*grid[b+39][a+39])*dy;
  }
  for(let i=0;i<n*n;i++){
    const x=((i%n)+.5)*2/n-1, y=(Math.floor(i/n)+.5)*2/n-1;
    const z2=1-x*x-y*y;
    if(z2<0) continue;
    const z=Math.sqrt(z2);
    const lambert=dot(x,y,z);
    const field=noise(x*3.4+2,y*3.4+4)*.53+noise(x*8,y*8)*.27+noise(x*16,y*16)*.12+noise(x*36,y*36)*.08;
    const sea=Math.max(0,Math.min(1,(field-.48)*9));
    const albedo=1.02-.24*sea+.115*hash(x,y)+.1*(noise(x*24,y*24)-.5);
    const s=Math.min(1,Math.max(0,lambert*55+.5));
    const light=s*albedo*(.85+.15*Math.sqrt(Math.max(0,lambert)));
    const limb=.04*(1-z)**3;
    [246,226,181].forEach((k,j)=>pic.data[4*i+j]=[18,30,48][j]*(1-s)+k*(light+limb));
    pic.data[4*i+3]=255*Math.min(1,z2*n*.25);
  }
  c.putImageData(pic,0,0);
}
