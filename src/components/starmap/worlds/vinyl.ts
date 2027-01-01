import type { Playback } from '../player';
import type { Pair } from '../catalog';
import { random, tau } from '../math';
import { arc, brush, canvas, dot, flare, halo, night, rim, type Plate, type Scene } from './ink';
import { ring as outline, soft } from './light';

// 唱片刻纹与唱标一起转，照在球面的冷光固定。两个图层共享同一个轮廓。
function vinyl(p:Plate,r:number){
  const rng=random(778);
  const size=2*r+8;
  const disc=canvas(size,size,p.ratio),light=canvas(size,size,p.ratio);
  const c=brush(disc,p.ratio),l=brush(light,p.ratio);
  c.translate(size/2,size/2);l.translate(size/2,size/2);
  dot(c,0,0,r,'#071226');
  for(let i=0;i<116;i++){
    const k=.256+.733*Math.sin(i/116*Math.PI*.5);
    const s=k*r;
    if(i%23<2&&i<95)continue;
    arc(c,0,0,s,'rgba(110,150,201,'+(.15+rng()*.32)+')',.45+p.unit*.39);
    const a=rng()*tau;
    arc(c,0,0,s,'#ffe7b278',.75,a,a+.08+rng()*.25);
  }
  const reflection=c.createConicGradient(.21,0,0);
  for(let i=0;i<2;i++){
    const offset=.5*i;
    reflection.addColorStop(offset,'#00041539');
    reflection.addColorStop(offset+.10,'#12284a29');
    reflection.addColorStop(offset+.14,'#a5c6ea3d');
    reflection.addColorStop(offset+.167,'#eff7ff4a');
    reflection.addColorStop(offset+.18,'#859ab720');
    reflection.addColorStop(offset+.24,'#141d2b1a');
    reflection.addColorStop(offset+.45,'#01081985');
  }
  c.fillStyle=reflection;c.beginPath();c.arc(0,0,r,0,tau);c.fill();
  for(let i=0;i<970;i++){
    const d=(.264+.735*rng())*r,a=tau*rng();
    dot(c,d*Math.cos(a),d*Math.sin(a),rng()*.98,'#ffd99188');
  }
  dot(c,0,0,.245*r,'#812e28');
  halo(c,-r*.05,-r*.05,.216*r,'#ec673a96');
  for(const d of [.06,.178,.227,.249,.278,.657,.988])arc(c,0,0,r*d,'#f4c779ba',.87);
  rim(c,0,0,.185*r,36,'#f8cc8791');
  dot(c,0,0,.043*r,'#050e20');
  dot(c,0,0,.018*r,'#efdfba');
  flare(c,0,-.119*r,r*.044,'#ffe6a9');
  const shade=l.createRadialGradient(-r*.47,-r*.61,r*.1,-r*.46,-r*.52,r*1.6);
  shade.addColorStop(0,'#adcffa24');shade.addColorStop(.32,'#0a172800');
  shade.addColorStop(.8,'#000312a4');shade.addColorStop(1,'#00030cec');
  l.fillStyle=shade;l.beginPath();l.arc(0,0,r,0,tau);l.fill();
  const air=l.createRadialGradient(0,0,r*.82,0,0,r);
  air.addColorStop(0,'#638ed500');air.addColorStop(.8,'#608cc131');air.addColorStop(1,'#9ecdf787');
  l.fillStyle=air;l.fill();
  arc(l,0,0,r,'#8db5dda1',1.25);
  arc(l,0,0,r,'#fff4cccb',1.6,3.32,4.82);
  return {disc,light,size};
}

export function vinylPlanet(p:Plate,playback:(still:boolean)=>Playback):Scene {
  const {w,h,x,y,unit,paper:c,portrait}=p;
  const rng=random(728);
  const ctx=p.light;
  night(p,423,['#020716','#0d1b33','#030817']);
  const r=Math.min(w*(portrait?.236:.149),h*.246);
  const tilt=portrait?-.62:-.298;
  const major=r*2.14,minor=r*.52;
  const {disc,light,size}=vinyl(p,r);
  halo(c,x,y,r*2.3,'#234379ac');
  halo(c,x-r*.62,y-r*.59,r*1.12,'#4a84b893');
  halo(c,x+r*.76,y+r*.24,r*1.22,'#a449233a');
  c.save();c.translate(x,y);c.rotate(tilt);
  for(const k of [1.18,1.25,1.56]){
    c.setLineDash(k===1.25?[1.3,5.1]:[]);
    c.beginPath();c.ellipse(0,0,major*k,minor*k,0,0,tau);
    c.lineWidth=.76;c.strokeStyle=k===1.25?'#e5c38c69':'#accdf838';c.stroke();
  }
  c.setLineDash([]);
  for(let i=0;i<1690;i++){
    const a=rng()*tau,d=1+(rng()+rng()+rng()-1.5)*.32;
    const u=Math.cos(a)*major*d,v=Math.sin(a)*minor*d;
    if(Math.hypot(u,v)<r)continue;
    dot(c,u,v,(.22+rng()**3*1.16)*unit,rng()>.55?'#e8c48cbf':'#8eabda82');
  }
  for(const [u,v] of [[-1.34,-.98],[1.56,.79],[1.97,-1.32]]){
    halo(c,u*r,v*r,34*unit,'#dfeaff55');
    flare(c,u*r,v*r,11*unit,'#e1ebff');
  }
  c.restore();
  // 远侧星位放在球体轮廓以外，近侧星位经过唱片前方。
  // 竖屏左下方留给播放键，文章及它的光点一起移到星环远侧。
  const angles=[.22,.79,1.38,1.96,portrait?4.11:2.55,3.52,5.68];
  const orbit=(a:number):Pair=>[major*Math.cos(a),minor*Math.sin(a)];
  const cos=Math.cos(tilt),sin=Math.sin(tilt);
  const project=(u:number,v:number):Pair=>[x+u*cos-v*sin,y+u*sin+v*cos];
  const slots=angles.map(a=>project(...orbit(a)));
  // 只根据相位和时间绘制弧带，不创建音频上下文。
  // 波形相位在变，轨道不变。两侧的采样位置和三道金线只投影一次。
  const steps=portrait?176:310;
  function half(origin:number){
    const bars=Array.from({length:steps+1},(_,i)=>{
      const a=origin+Math.PI*i/steps;
      const [u,v]=orbit(a);
      const [px,py]=project(u,v);
      return {a,px,py};
    });
    const wires=[.88,1,1.115].map(k=>({k,points:Array.from({length:161},(_,i)=>{
      const [u,v]=orbit(origin+Math.PI*i/160);
      return project(u*k,v*k);
    })}));
    return {bars,wires};
  }
  const near=half(0),far=half(Math.PI);
  function ring(time:number,back:boolean,track:Playback){
    const {bars,wires}=back?far:near;
    let previousX=0,previousY=0,first=true;
    for(const {a,px,py} of bars){
      const envelope=track?0:.15+.85*(.5+.5*Math.sin(a*9+time*.82))**2;
      const beat=track?0:1+.34*Math.sin(a*13-time*.77)+.27*Math.sin(a*37+time*1.07);
      const amplitude=track?.wave[Math.floor(a/tau*(track.wave.length-1))]??0;
      const sample=track?Math.min(1.36,Math.abs(amplitude)*7.4):(.63+.37*Math.sin(a*181+time*1.29))*envelope*beat;
      const height=r*(.013+.182*sample);
      const bar=(z:number,width:number,color:number,opacity:number)=>
        ctx.streak(px+sin*z,py-cos*z,px-sin*z,py+cos*z,width*unit,color,opacity);
      bar(height*1.47,2.9,0xe4af50,.16);
      bar(height,1.15,back?0x96bcde:0xebbc73,.88);
      bar(height*.32,.9,0xffefc4,.98);
      const z=r*(track?amplitude*.58:envelope*.093*Math.cos(30*a-time*1.3));
      const tx=px-sin*z,ty=py+cos*z;
      if(!first)ctx.streak(previousX,previousY,tx,ty,1.04*unit,0xfffadd,.76);
      previousX=tx;previousY=ty;first=false;
    }
    for(const {k,points} of wires){
      for(let i=1;i<points.length;i++)
        ctx.streak(...points[i-1],...points[i],k===1?1:.65,k===1?0xfff7d5:0xe7bd78,k===1?1:.6);
    }
    for(const a of angles){
      if((a>=Math.PI)!==back)continue;
      const at=project(...orbit(a));
      ctx.point(...at,22*unit,0xffbb57,.24,soft);
      ctx.point(...at,8*unit,0x071326,1);
      ctx.point(...at,8*unit,0xffdd9b,.96,outline);
      ctx.point(...at,4*unit,0xffdd9b,.8,outline);
    }
  }
  return {slots,draw(time,_pointer,still){
    const track=playback(still);
    const phase=track?track.time:time*.111;
    ctx.begin();
    ring(time,true,track);
    ctx.stamp(disc,x,y,size,track?phase*tau/4.6:phase);
    ctx.stamp(light,x,y,size,0);
    ring(time,false,track);
    ctx.end();
  }};
}
