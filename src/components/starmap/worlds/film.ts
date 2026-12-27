import type { Pair } from '../catalog';
import { random, tau } from '../math';
import { arc, dot, flare, halo, line, night, type Plate, type Scene } from './ink';
import { ray } from './light';

function snow(p:Plate) {
  const {w,h,paper:c}=p;
  const rng=random(781);
  const ground=h*.832;
  // 远山沿断裂的山脊分出迎光坡、背阴坡，前方雪面只保留风蚀纹。
  const layers=[
    ['#627f9b','#abc6d9','#3c5e81'],
    ['#304e70','#809dbc','#1f395b'],
    ['#172f51','#52709a','#102542'],
  ];
  for(let j=0;j<3;j++){
    const [base,ice,ink]=layers[j];
    const ridge:Pair[]=[];
    let u=-w*.035;
    const floor=ground-(2-j)*.017*h;
    const height=Math.min(h*.113,w*.137)*(1-j*.19);
    for(let k=0;u<w*1.13;k++){
      const side=.32+Math.abs(u/w-.53)*1.48;
      ridge.push([u,floor-height*(.22+(k%2?.23:.75)*rng())*side]);
      u+=w*(.035+.072*rng());
    }
    function breakEdge(a:Pair,b:Pair,n:number,out:Pair[]){
      if(!n){out.push(a);return}
      const [u,v]=a,[s,t]=b;
      const mid:Pair=[(u+s)/2,(v+t)/2+(rng()-.5)*Math.hypot(s-u,t-v)*.29];
      breakEdge(a,mid,n-1,out);breakEdge(mid,b,n-1,out);
    }
    const edge:Pair[]=[];
    for(let i=1;i<ridge.length;i++)breakEdge(ridge[i-1],ridge[i],5,edge);
    c.beginPath();c.moveTo(-w*.1,h);
    for(const [u,v] of edge)c.lineTo(u,v);
    c.lineTo(1.1*w,h);c.fillStyle=base;c.fill();
    c.save();c.clip();
    for(let i=1;i<edge.length;i++){
      const [u,v]=edge[i-1],[q,z]=edge[i];
      const lit=z<v;
      c.beginPath();c.moveTo(u,v);c.lineTo(q,z);
      c.lineTo(q-height*(.07+.24*rng()),v+height*(.16+rng()*.47));
      c.fillStyle=lit?ice:ink;c.globalAlpha=.31+.57*rng();c.fill();
    }
    c.restore();line(c,edge,ice,.65);
  }
  const field=c.createLinearGradient(0,ground-7,0,h);
  for(const [i,k] of ['#87a7c7','#3b5b80','#1b3353','#09192e','#041022'].entries())field.addColorStop(i/4,k);
  c.beginPath();c.moveTo(0,ground-6);
  c.bezierCurveTo(w*.24,ground+7,w*.44,ground-10,w*.7,ground-2);
  c.quadraticCurveTo(w*.86,ground+4,w,ground-12);
  c.lineTo(w,h);c.lineTo(0,h);c.fillStyle=field;c.fill();
  for(let i=0;i<370;i++){
    const u=rng()*w,t=rng()**2,v=ground+t*h*.16;
    c.globalAlpha=(1-t)*(.1+rng()*.26);
    const length=w*(.008+.17*rng())*(.24+t);
    line(c,[[u,v],[u+length,v+(2*rng()-1)*7*t]],rng()<.5?'#ceebfc':'#06162c',.4+1.6*t);
  }
  c.globalAlpha=1;
}

export function film(p:Plate):Scene {
  const {w,h,portrait,unit,paper:c}=p;
  const live=p.light;
  const rng=random(876);
  night(p,1437,['#050e26','#0f2c4f','#24466c','#7da0bd','#13294b']);
  halo(c,w*.61,h*.776,w*.69,'#badbefac',.24*h/w);
  const gradient=c.createLinearGradient(0,.58*h,0,.827*h);
  gradient.addColorStop(0,'#abcde900');gradient.addColorStop(1,'#bbd7e8bf');
  c.fillStyle=gradient;c.fillRect(0,h*.58,w,h*.247);
  const slope=portrait?-.91:-.476;
  const cx=portrait?w*.5:w*.57,cy=h*(portrait?.485:.457);
  const max=Math.min((portrait?.419:.345)*w/Math.cos(slope),.264*h/-Math.sin(slope));
  const d=Math.min(58*unit,max*.151);
  const center=(u:number)=>-d*.48*Math.sin(u/max*3.84);
  function at(u:number,v:number):Pair{
    return [cx+u*Math.cos(slope)-v*Math.sin(slope),cy+u*Math.sin(slope)+v*Math.cos(slope)];
  }
  // 星尘宽窄不一，分叉处保留暗带；一对若隐若现的齿孔只暗示胶片边缘。
  c.save();c.translate(cx,cy);c.rotate(slope);c.globalCompositeOperation='lighter';
  const reach=Math.hypot(w,h)*.68;
  for(let i=0;i<230;i++){
    const u=(rng()*2-1)*reach;
    const v=center(u)+d*(rng()-.5)*3.2;
    const warm=Math.sin(u/max*5)>.54;
    halo(c,u,v,d*(.35+rng()*2.36),warm?'#a878510c':'#548bcc12',.28+.51*rng());
  }
  for(let i=0;i<13100;i++){
    const u=(rng()*2-1)*reach;
    const width=.61+.27*Math.sin(u/max*4.1)+.16*Math.sin(u/max*9);
    const spread=(rng()+rng()+rng()-1.5)*width*(rng()<.19?5.2:2.72);
    const v=center(u)+d*(spread+.47*Math.sin(u/max*7+spread));
    const r=(.35+rng()**5*1.25)*unit;
    const color=rng()<.15?'#f7cd91':rng()<.57?'#dfedff':'#80b8ea';
    c.globalAlpha=.14+rng()**2*.74;
    if(rng()<.014)flare(c,u,v,4+rng()*7*unit,color);
    else dot(c,u,v,r,color);
  }
  c.globalAlpha=1;
  for(const side of [-1,1]){
    for(let u=-max*1.45;u<max*1.45;u+=6.5*unit){
      c.globalAlpha=.36*Math.max(0,1-(u/(max*1.45))**4);
      c.fillStyle='#c0dff2';c.fillRect(u,center(u)+side*d*.68,3.2*unit,2.1*unit);
    }
  }
  c.restore();
  const slots:Pair[]=[];
  for(let i=0;i<5;i++){
    const u=(i-2)*max*.46;
    const v=center(u);
    const pos=at(u,v);
    slots.push(pos);
    c.save();c.translate(...pos);c.rotate(slope+Math.atan((center(u+1)-center(u-1))/2));
    halo(c,0,0,d*1.14,'#03152c98');
    halo(c,0,0,d*.81,'#c0deff70');
    arc(c,0,0,d*.18,'#e0efffbb',.8);
    arc(c,0,0,d*.102,'#ffe5b4cf',1);
    for(const a of [-1,1])for(const b of [-1,1]){
      line(c,[[a*d*.61,b*d*.44],[a*d*.74,b*d*.44],[a*d*.74,b*d*.31]],'#f9e9cda8',.86);
    }
    c.restore();
  }
  snow(p);
  const glints=Array.from({length:84},()=>{
    const u=(rng()*2-1)*1.4*max;
    return [...at(u,center(u)+d*(rng()-.5)*3.4),rng()*tau,2+rng()*6];
  });
  return {slots,draw(time){
    live.begin();
    for(const [x,y,t,size] of glints){
      if(y>.745*h)continue;
      const glow=.73*(.5+.5*Math.sin(t+time*.84))**2;
      live.point(x+Math.cos(t+time*.16)*3,y+Math.sin(t+time*.16)*2,size*unit,0xfffdea,glow,ray);
    }
    live.end();
  }};
}
