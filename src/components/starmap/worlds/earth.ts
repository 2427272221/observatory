import type { Pair } from '../catalog';
import { clamp, mix, random, smooth, tau } from '../math';
import { arc, dot, halo, line, night, type Plate, type Scene } from './ink';
import { soft } from './light';

// 固定种子的连续噪声。只生成虚构海岸、山影和零散灯网，没有经纬度或到访数据。
function relief(){
  const rng=random(7431),g=Float32Array.from({length:256*256},()=>rng()-.5);
  function noise(x:number,y:number){
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
    const u=i&255,v=(i+1)&255,m=(j&255)*256,n=((j+1)&255)*256;
    const t=a*a*(3-2*a);
    return mix(mix(g[m+u],g[m+v],t),mix(g[n+u],g[n+v],t),b*b*(3-2*b));
  }
  function coast(x:number,y:number){
    let f=1,sum=0;
    for(let j=0;j<6;j++){
      sum+=noise(x*f,y*f)/f**.78;
      f*=2.08;
    }
    return sum;
  }
  return {noise,coast};
}

function yieldRasterFrame(){
  return new Promise<void>(resolve=>setTimeout(resolve,0));
}

// 地貌栅格化分帧执行。首次进入前会先完成预备，尺寸变化时也不会再把主线程锁死。
export async function earth(p:Plate):Promise<Scene> {
  const {w,h,ratio,paper:c,light,unit}=p;
  const narrow=w/h<.87,rng=random(18132);
  night(p,815,['#030817','#0d1c3a','#132a48','#020b18']);
  const cx=w*(narrow?.5:.535),limb=h*(narrow?.449:.422);
  const r=Math.max(h*.394,.6*w,(.535*w)**2/(.44*h)+.11*h),cy=limb+r;
  const top=(x:number)=>cy-Math.sqrt(Math.max(0,r*r-(x-cx)**2));
  const sunX=w*.707,sunY=top(sunX);
  // 日出在天际线之下，只露出一层青白的大气和一线金光。
  const air=c.createRadialGradient(cx,cy,r-1,cx,cy,r+h*.22);
  for(const [i,col] of ['#bcf1ff','#478ec6bd','#2864aa65','#32559725','#0f326500'].entries())
    air.addColorStop([0,.047,.19,.44,1][i],col);
  c.fillStyle=air;c.fillRect(0,0,w,h);
  halo(c,sunX,sunY,w*.24,'#ebcaa384',.43*h/w);
  halo(c,sunX,sunY,w*.125,'#fff4d3c4',.26*h/w);
  c.save();c.translate(cx,cy);
  for(const a of [1.12,1.136]){
    const radius=r+(a-1)*h;
    arc(c,0,0,radius,'#aabed663',.78,Math.PI,tau);
  }
  const radius=r+.12*h;
  for(let i=-104;i<=104;i++){
    const a=i*w/radius/178,x=Math.sin(a),y=-Math.cos(a);
    const len=i%8?2.4:8;
    line(c,[[x*radius,y*radius],[x*(radius+len),y*(radius+len)]],'#d5ba7a6a',.73);
    if(i%24===0)dot(c,x*radius,y*radius,1.73*unit,'#f1d499');
  }
  c.restore();
  const pins=narrow?[[.105,.672],[.29,.539],[.43,.737],[.604,.59],[.751,.786],[.89,.649]]:
    [[.142,.715],[.32,.551],[.427,.735],[.586,.533],[.733,.681],[.882,.584]];
  const slots:Pair[]=pins.map(([u,v])=>[u*w,Math.max(v*h,top(u*w)+h*.057)]);
  // 每个地点落在一处灯群内。用球面投影的深度压缩地平线附近的地貌。
  const land=slots.map(([x,y],i)=>[x/w,(y-limb)/h,[.13,.14,.204,.113,.168,.11][i],
    [.122,.147,.185,.123,.199,.117][i]]);
  land.push([-.032,.44,.24,.22],[.275,.56,.116,.192],[.826,.164,.148,.133],[.526,.154,.105,.088]);
  const {noise,coast}=relief();
  // 地貌纹理只需半像素密度，之后平滑放大到主画布。星光、城市和航线仍在主分辨率绘制。
  const terrainRatio=Math.min(ratio,.5);
  const cols=Math.round(w*terrainRatio),base=Math.floor(limb*terrainRatio),rows=Math.round(h*terrainRatio)-base;
  const pixels=c.createImageData(cols,rows);
  const density=new Float32Array(cols*rows);
  const offset=(x:number,y:number)=>(Math.floor(y*terrainRatio)-base)*cols+Math.floor(x*terrainRatio);
  for(let j=0;j<rows;j++){
    if(j&&j%12===0)await yieldRasterFrame();
    const y=(j+base+.5)/terrainRatio,v=(y-limb)/h;
    for(let i=0;i<cols;i++){
      const x=(i+.5)/terrainRatio,u=x/w;
      const d=(r*r-(x-cx)**2-(y-cy)**2)/(2*r);
      if(d<0)continue;
      const z=Math.sqrt(2*d/r);
      const a=u*5.6+.32*z,b=3.2*z+v*4;
      const height=coast(a,b);
      let mass=-10;
      for(const [sx,sy,rx,ry] of land){
        const dx=(u-sx)/rx,dy=(v-sy)/ry;
        mass=Math.max(mass,1-dx*dx-(dy+dx*.46)**2);
      }
      const relief=mass*.29+height*1.12-.123;
      const shelf=smooth(-.017,.023,relief),edge=Math.exp(-Math.abs(relief)*31);
      const clouds=Math.max(0,noise(a*2+height,b*5+height*3)+.17*noise(a*18,b*23)-.206)*29;
      const blue=clamp(1-d/(h*.146))**3;
      const gleam=Math.exp(-d/(h*.022))*(.19+.81*Math.exp(-((u-.706)**2)*65));
      const k=(i+j*cols);
      density[k]=relief;
      const grain=(rng()-.5)*5+clouds;
      const ridge=shelf*(9+6*noise(a*41,b*41)+height*9)+edge*6;
      const depth=.67+.33*clamp(1-v*2);
      const ice=blue*(1.25-z*.5);
      pixels.data[4*k]=depth*(4+ridge+grain+ice*15)+gleam*153;
      pixels.data[4*k+1]=depth*(15+ridge*1.36+grain+ice*55)+gleam*154;
      pixels.data[4*k+2]=depth*(33+ridge*1.85+grain+ice*95)+gleam*129;
      pixels.data[4*k+3]=255;
    }
  }
  const terrain=document.createElement('canvas');
  terrain.width=cols;terrain.height=rows;
  terrain.getContext('2d')!.putImageData(pixels,0,0);
  c.drawImage(terrain,0,base/terrainRatio,w,rows/terrainRatio);
  c.save();c.beginPath();c.arc(cx,cy,r,0,tau);c.clip();
  for(let j=0;j<5;j++){
    const latitude=r-h*(.022+j*.099);
    if(latitude<h*.065)break;
    arc(c,cx,cy,latitude,'#8cb0d22e',.69,Math.PI,tau);
  }
  for(let i=-5;i<=5;i++){
    const x=cx+i*w*.115;
    c.beginPath();c.moveTo(x,top(x));
    c.quadraticCurveTo(cx+(x-cx)*1.3,limb+h*.18,cx+(x-cx)*1.42,h);
    c.lineWidth=.69;c.strokeStyle='#a0bbd52d';c.stroke();
  }
  // 山海交界略密。城镇沿分岔的小路聚拢，不在海面均匀撒点。
  const glows:Pair[]=[];
  function city(x:number,y:number,s:number){
    const lite=rng()<.15?'#fff2bd':rng()<.36?'#ffae55':'#ffd078';
    const size=s*unit;
    halo(c,x,y,size*12,'#ff8a2836');
    halo(c,x,y,size*4,'#ffa13686');
    dot(c,x,y,size,lite);
    if(s>1.13)glows.push([x,y]);
    const rays=3+Math.floor(s*3);
    for(let side=0;side<rays;side++){
      const a=rng()*tau,length=(rng()+.2)*w*.026*s;
      let u=x,v=y;
      const squash=.32+.54*clamp((y-limb)*2/h);
      for(let j=0;j<18;j++){
        const turn=a+.7*(rng()-.5)+.34*Math.sin(j*.49+side);
        const q=u+Math.cos(turn)*length/18,t=v+Math.sin(turn)*length/18*squash;
        if(q<0||q>=w||t>=h||t<=top(q)||density[offset(q,t)]<-.052)break;
        line(c,[[u,v],[q,t]],'#fb92314f',.64*unit);
        u=q;v=t;
        if(rng()<.61)dot(c,u+(rng()-.5)*3,v+(rng()-.5)*1.6,(.28+.66*rng())*unit,lite);
      }
    }
  }
  for(let i=0;i<w*h*.013;i++){
    const x=rng()*w,y=mix(limb,h,rng());
    if(y<top(x)+3)continue;
    const value=density[offset(x,y)];
    if(value<0||rng()>.026+.34*Math.exp(-value*13))continue;
    const m=noise(x/w*14,y/h*16);
    if(m<-.132)continue;
    city(x,y,(.48+1.45*rng()**3)*(.81+m));
  }
  for(const [x,y] of slots){
    for(let i=0;i<24;i++){
      const a=rng()*tau,d=rng()**.7*w*.043;
      city(x+Math.cos(a)*d,y+Math.sin(a)*d*.56,.47+rng());
    }
  }
  const shadow=c.createLinearGradient(0,h*.72,0,h);
  shadow.addColorStop(0,'#02081b00');shadow.addColorStop(1,'#01061ada');
  c.fillStyle=shadow;c.fillRect(0,h*.72,w,h*.28);c.restore();
  for(const [i,color] of ['#ceecff','#a8d8ff80','#558bc989'].entries())
    arc(c,cx,cy,r-i*1.84,color,1.15,Math.PI,tau);
  halo(c,sunX,sunY,h*.076,'#fff7ccbb',.34);
  halo(c,sunX,sunY,h*.106,'#fff4ceac',.054);
  const paths=[[0,3,.259],[1,5,.185],[2,3,.419],[3,4,.37],[4,5,.389],[0,2,.51]];
  const flights=paths.map(([from,to,apex],i)=>{
    const [x,y]=slots[from],[u,v]=slots[to];
    const control=2*apex*h-(y+v)/2;
    function at(t:number):Pair{
      return [mix(x,u,t),y*(1-t)**2+2*t*(1-t)*control+v*t*t];
    }
    const route=Array.from({length:141},(_,j)=>at(j/140));
    const warm=i!==0&&i!==3;
    for(const [thickness,alpha] of [[9,.045],[3,.11],[1,.86]]){
      c.globalAlpha=alpha;
      line(c,route,warm?'#f9cb77':'#a0d7ff',thickness*unit);
    }
    c.globalAlpha=1;
    return {at,warm,phase:rng(),period:8+Math.abs(u-x)/w*12+rng()*4};
  });
  for(const [x,y] of slots){
    const size=8.3*unit;
    halo(c,x,y,size*4,'#ffab4077');dot(c,x,y,size,'#10243c');
    arc(c,x,y,size,'#ffda8f',1.32);arc(c,x,y,size*.57,'#fff2b4',.88);
    arc(c,x,y,size*1.56,'#ffd9959b',.76);
    line(c,[[x,y-size*1.58],[x,y-size*2.72]],'#ffe79a',1);
  }
  return {slots,draw(time,[mx,my]){
    light.begin(true);
    for(const [i,[x,y]] of glows.entries()){
      light.point(x,y,5*unit,0xffb462,.33+.26*Math.sin(i+time*.67),soft);
    }
    for(const {at,warm,phase,period} of flights){
      const midpoint=at(.5),proximity=mx>=0&&my>=0?clamp(1-Math.hypot(mx-midpoint[0],my-midpoint[1])/240):0;
      const t=(phase+time*(1+.8*proximity*proximity)/period)%1;
      const f=smooth(0,.064,t)*smooth(0,.064,1-t);
      const color=warm?0xffc05c:0x8acbff;
      for(let j=0;j<22;j++){
        const a=t-j*.005,b=Math.max(a-.005,0);
        if(a<=0)break;
        const power=(1-j/22)**2*f;
        light.streak(...at(a),...at(b),4.9*unit,color,power*.39);
        light.streak(...at(a),...at(b),1.6*unit,0xfff7dd,power);
      }
      const [x,y]=at(t);
      light.point(x,y,12*unit,color,.61*f,soft);light.point(x,y,2.13*unit,0xffffe9,f);
    }
    light.end();
  }};
}
