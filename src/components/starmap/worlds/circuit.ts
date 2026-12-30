import type { Pair } from '../catalog';
import { clamp, random, smooth, tau } from '../math';
import { arc, dot, halo, line, night, pointAlong, rim, socket, type Plate, type Scene } from './ink';
import { ray, soft } from './light';

export function circuit(p:Plate):Scene {
  const {w,h,portrait,paper:c,unit,x,y}=p;
  const live=p.light;
  const rng=random(132);
  night(p,317,['#03091a','#0b2342','#030c20']);
  halo(c,x,y,.62*Math.max(w,h),'#12407970');
  const a=portrait?h*.67:w*.68, b=portrait?w*.86:h*.78;
  const coord=(u:number,v:number):Pair=>portrait?[x+v*b,y-u*a]:[x+u*a,y+v*b];
  const r=Math.min(a,b)*.133;
  const grid=24*unit;
  for(let i=x%grid;i<w;i+=grid)for(let j=y%grid;j<h;j+=grid){
    c.fillStyle='#7eabcc42';c.fillRect(i,j,1,1);
  }
  for(const radius of [2.02*r,2.12*r,2.95*r,3.71*r]){
    c.setLineDash([2,6]);
    arc(c,x,y,radius,'#6eadd449',.85);
    c.setLineDash([]);
  }
  const nodes:Pair[]=[[0,0],[-.254,-.196],[-.188,.302],[.088,-.35],[.295,-.066],[.25,.264],[-.378,.068],[.43,-.264]];
  const slots=nodes.map(v=>coord(...v));
  // 每条主线由横竖段和 45 度斜角拼接。电流与命中检测都按实际折线弧长计算。
  const tracks:{path:Pair[];lengths:number[];speed:number;offset:number;main:boolean}[]=[];
  function wire(start:Pair,end:Pair,reverse=false,main=true){
    const [u,v]=start,[q,z]=end;
    const dx=q-u,dy=z-v,l=Math.min(Math.abs(dx),Math.abs(dy));
    const k=Math.sign(dx)*l,m=Math.sign(dy)*l;
    const mid:Pair=reverse?[u+k,v+m]:[q-k,z-m];
    const path=[start,mid,end].filter(([x,y],i,pts)=>!i||Math.hypot(x-pts[i-1][0],y-pts[i-1][1])>.01);
    const lengths=[0];
    for(let i=1;i<path.length;i++)lengths.push(lengths[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
    if(main)line(c,path,'#ffb34212',5*unit);
    line(c,path,main?'#e4b660cc':'#cc9f584e',main?1.2*unit:.84*unit);
    tracks.push({path,lengths,speed:(18+20*rng())*unit,offset:rng(),main});
  }

  for(const [i,j] of [[1,0],[2,0],[0,4],[0,5],[0,3],[6,1],[6,2],[7,4],[4,5],[3,7]]){
    const [u,v]=slots[i],[q,z]=slots[j];
    const n=3+Math.floor(rng()*3);
    for(let k=1;k<n;k++){
      const t=(k%2?1:-1)*Math.ceil(k/2)*6*unit;
      const [dx,dy]=Math.abs(q-u)>Math.abs(z-v)?[0,t]:[t,0];
      wire([u+dx,v+dy],[q+dx,z+dy],i%2===0,false);
    }
    wire(slots[i],slots[j],i%2===0);
  }
  // 旁路伸向画幅之外；小焊盘是装饰，不创建空的可点条目。
  for(let i=1;i<nodes.length;i++){
    const [u,v]=nodes[i];
    const [tx,ty]=i===3||i===2||i===5?[u*1.55,Math.sign(v)*.93]:[Math.sign(u)*.96,v*1.4];
    for(let k=-3;k<=3;k++){
      const offset=k*.011;
      const start=coord(u+offset,v+offset);
      const end=coord(tx+offset,ty+offset);
      wire(start,end,i%2===1,k===0);
      if(k!==0)dot(c,...start,1.1*unit,'#e4c079bf');
    }
  }
  for(let j=0;j<52;j++){
    const u=rng()*1.4-.7,v=rng()*1.3-.65;
    const A=coord(u,v),B=coord(u+(rng()-.5)*.3,v+(rng()-.5)*.36);
    if(Math.hypot(A[0]-x,A[1]-y)<r*1.8)continue;
    wire(A,B,rng()>.5,false);
    arc(c,...B,2.2*unit,'#ddb27794',.8);
  }
  // 留出题签位置，边缘走线沉入深蓝。
  const veil=c.createRadialGradient(x,y,r, x,y, Math.hypot(w,h)*.54);
  veil.addColorStop(0,'#04112800');veil.addColorStop(.57,'#03112b30');veil.addColorStop(1,'#030a1bf7');
  c.fillStyle=veil;c.fillRect(0,0,w,h);
  const shade=portrait?c.createLinearGradient(0,0,0,h*.36):c.createLinearGradient(0,0,w*.31,0);
  shade.addColorStop(0,'#060e20c2');shade.addColorStop(.47,'#060e20d9');shade.addColorStop(1,'#060e2000');
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  for(const [i,[u,v]] of slots.entries()){
    if(!i)continue;
    const size=(i%3===0?10:13)*unit;
    dot(c,u,v,size*1.26,'#091931');
    arc(c,u,v,size*1.9,'#dfbb7854',.85,.72,5.47);
    socket(c,u,v,size);
    arc(c,u,v,size*.23,'#ffda92',1);
  }
  // 中枢借用浑天仪刻度。中心留空，公开条目才会添加实心星。
  dot(c,x,y,r*1.05,'#07152b');
  halo(c,x,y,r*1.62,'#1d5184aa');
  for(const [i,s] of [.42,.65,.84,.95,1,1.2].entries()){
    arc(c,x,y,r*s,i%2?'#ebc57c7a':'#f6cc81ca',i===4?1.4:.78);
  }
  rim(c,x,y,r*1.035,96,'#efc779bd');
  for(let i=0;i<8;i++){
    const angle=i*tau/8;
    const at=(d:number,b=0):Pair=>[x+Math.cos(angle+b)*r*d,y+Math.sin(angle+b)*r*d];
    line(c,[at(.17),at(.38,-.13),at(i%2?.59:.8),at(.38,.13),at(.17)],'#f7d596cb',1);
    arc(c,x,y,r*.9,'#efbd71',2*unit,angle+.07,angle+.32);
    dot(c,...at(1.2),2.4*unit,i===6?'#dc523a':'#f4ce82');
  }
  socket(c,x,y,.19*r);
  const conductors=tracks.filter(t=>t.main);
  return {slots,draw(time,[mx,my],_still,_focus,arrival){
    live.begin();
    // 从左下电极进入中枢，再分出五路，末端焊盘依次点亮。
    if(arrival<1){
      const order=[1,2,3,4,5,0,0,7,5,6,8,8,9,9,10,10,11];
      const fade=1-smooth(.81,1,arrival);
      for(const [index,{path,lengths}] of conductors.entries()){
        const start=.135+(order[index]??10)*.042;
        const u=smooth(start,start+.233,arrival);
        if(!u)continue;
        const d=lengths.at(-1)!*u;
        const [x,y]=pointAlong(path,lengths,d);
        for(let n=1;n<path.length&&lengths[n-1]<d;n++){
          const end=lengths[n]<=d?path[n]:[x,y] as Pair;
          live.streak(...path[n-1],...end,9*unit,0xff8c32,.27*fade);
          live.streak(...path[n-1],...end,2.3*unit,0xffde88,fade);
        }
        live.point(x,y,31*unit,0xff9822,fade,soft);live.point(x,y,12*unit,0xfff6ca,fade,ray);
      }
    }
    for(const {path,lengths,speed,offset,main} of tracks){
      let distance=Infinity;
      if(mx>=0&&my>=0)for(let i=1;i<path.length;i++){
        const [u,v]=path[i-1],[q,z]=path[i];
        const dx=q-u,dy=z-v;
        const t=clamp(((mx-u)*dx+(my-v)*dy)/(dx*dx+dy*dy));
        const sx=u+dx*t-mx,sy=v+dy*t-my;
        distance=Math.min(distance,sx*sx+sy*sy);
      }
      const glow=distance<2916?(1-Math.sqrt(distance)/54)**2:0;
      if(glow>.001){
        for(let i=1;i<path.length;i++){
          live.streak(...path[i-1],...path[i],7*unit,0xffc74f,.19*glow);
          live.streak(...path[i-1],...path[i],1.6*unit,0xffeaac,glow);
        }
      }
      if(!main&&offset>.19)continue;
      const span=lengths.at(-1)!;
      const d=(time*speed+offset*span)%span;
      const [u,v]=pointAlong(path,lengths,d);
      const opacity=clamp(Math.min(d,span-d)/15)*clamp((Math.hypot(u-x,v-y)-r)/15)*(main?1:.5);
      if(!opacity)continue;
      let q:Pair=[u,v];
      for(let j=0;j<8;j++){
        const z=pointAlong(path,lengths,d-(j+1)*4*unit);
        live.streak(...q,...z,2*unit,0xffc243,opacity*(.8-j*.1));q=z;
      }
      live.point(u,v,14*unit,0xffc24f,.74*opacity,soft);
      live.point(u,v,8*unit,0xffde92,opacity,ray);
      live.point(u,v,1.8*unit,0xffffda,opacity);
    }
    live.end();
  }};
}
