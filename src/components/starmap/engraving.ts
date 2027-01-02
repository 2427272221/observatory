import {lodges,terms,type Vec} from './catalog';
import {clamp,crossing,project,smooth,tau,type Frame} from './math';

// 从青铜色的暗槽到两侧凸起的金线，截面沿环路扫掠。头两环开口正对镜头经过的位置。
type Hoop = {r:number;w:number;h:number;axis:number;tilt:number;speed:number;spin:number;z:number};
function gate(r:number,w:number,h:number,x:number,y:number,z:number,speed:number,spin:number):Hoop{
  const tilt=Math.acos(Math.hypot(x,y)/r);
  return {r,w,h,axis:Math.atan2(-x,y),tilt,speed,spin,z:z-r*Math.sin(tilt)};
}
export const hoops:Hoop[]=[
  gate(85,1.65,1.35,19,-22,107,.029,.053),
  gate(108,3.7,2.9,13,25,170,-.021,-.038),
  {r:118,w:4.25,h:1.25,axis:-.28,tilt:.44,speed:.009,spin:.017,z:0},
  {r:96,w:1.05,h:.85,axis:1.24,tilt:1.32,speed:-.037,spin:-.063,z:0}
];
export function pose(f:Frame,i:number){
  const h=hoops[i],dt=f.intro-crossing[i],gate=i<2;
  const exit=gate?smooth(.04,2.34,dt):1;
  const shift=f.time+f.momentum+Math.min(0,f.intro-9.4)*exit;
  const a=h.axis+(i===0?-.146*exit:0)+h.speed*shift+(.34-i*.22)*(exit-1)*smooth(.12,.61,dt||0);
  const b=h.tilt-(i===0?.082*exit:0)+.125*Math.sin(shift*h.speed*1.73);
  const x=Math.cos(a),y=Math.sin(a),s=Math.sin(b),c=Math.cos(b);
  const gap=gate?(.072+.052*smooth(-.04,.21,dt))*(1-smooth(.22,.74,dt)):0;
  const spin=shift*h.spin/tau+(i===1?f.longitude/360-.5:i===2?-.125:0);
  const reveal=gate?smooth(-.38,.02,dt):smooth(i===2?3.95:4.4,i===2?5.2:5.6,f.intro);
  return {x,y,s,c,gap,z:h.z*(1-exit),spin,reveal,
    pulse:gate?Math.max(0,dt-.25)*2.08:9};
}
export function onHoop(p:ReturnType<typeof pose>,i:number,angle:number):Vec{
  const r=hoops[i].r,u=r*Math.sin(angle),v=r*Math.cos(angle);
  return [p.x*u-p.y*p.c*v,p.y*u+p.x*p.c*v,p.z+p.s*v];
}

// 沿外环的真实投影检测，侧转、缩放后也能对准刻字。
export function lodgeAt(f:Frame,mx:number,my:number){
  const p=pose(f,2);
  let [x,y,z]=project(f,onHoop(p,2,0));
  let nearest=Infinity,lodge=-1;
  for(let i=1;i<=128;i++){
    const [u,v,d]=project(f,onHoop(p,2,tau*i/128));
    const dx=u-x,dy=v-y;
    const t=clamp(((mx-x)*dx+(my-y)*dy)/(dx*dx+dy*dy||1));
    const reach=5+hoops[2].w*.55*f.focal/(z+(d-z)*t);
    const dist=(x+dx*t-mx)**2+(y+dy*t-my)**2;
    if(dist<=reach*reach&&dist<nearest){
      // 与环壁着色器 u = angle / 2π + .5 + spin 同向，取最近一个刻字。
      nearest=dist;
      lodge=Math.round(((i-1+t)/128+.5+p.spin)*lodges.length)%lodges.length;
    }
    x=u;y=v;z=d;
  }
  return lodge;
}

// 白色为金嵌刻度，青色单独标出二十八宿字形，红色为当令节气的朱砂底。
export function engrave(sector:number){
  const canvas=document.createElement('canvas');
  const w=canvas.width=4096,dh=96;
  canvas.height=dh*4;
  const ctx=canvas.getContext('2d')!;
  ctx.textAlign='center';ctx.textBaseline='middle';
  const rows=[['玄 武','青 龙','朱 雀','白 虎'],terms,lodges,[]];
  rows.forEach((row,i)=>{
    ctx.save();ctx.translate(0,i*dh+dh/2);
    ctx.fillStyle=ctx.strokeStyle='white';
    const num=[144,240,280,192][i];
    const cell=w/num;
    for(let j=0;j<num;j++){
      const big=j%10===0;
      const n=i===3?(j%6===0?51:18):big?14:j%5===0?10:5;
      const x=j*cell;
      if(i===3)ctx.fillRect(x,-n/2,3,n);
      else for(const side of [-1,1])ctx.fillRect(x,side*32,big?3:2,-n*side);
    }
    for(let j=0;j<row.length;j++){
      const x=w*j/row.length;
      ctx.save();ctx.translate(x,0);
      const active=i===1&&j===sector;
      // 字落在两条刻度线之间，首尾跨贴图缝时环绕。
      for(const dx of j===0?[0,w]:[0]){
        ctx.save();ctx.translate(dx,0);
        if(Math.cos(tau*(j/row.length-(i===2?.375:i===1?sector/24:.5)))<0)ctx.rotate(Math.PI);
        // 缩窄环向字距，字身在变薄的环壁上仍占足高度。
        ctx.scale([.25,.31,.34,1][i],1);
        ctx.clearRect(-57,-33,114,66);
        if(active){
          ctx.fillStyle='red';ctx.beginPath();ctx.roundRect(-59,-32,118,64,5);ctx.fill();
        }
        ctx.fillStyle=i===2?'cyan':'white';ctx.font=(i===2?59:i===1?58:55)+'px Atlas,SimSun,serif';
        ctx.fillText(row[j],0,1);
        if(i===0){
          for(const side of [-1,1]){
            ctx.save();ctx.scale(side,1);ctx.lineWidth=2.2;
            ctx.beginPath();ctx.moveTo(74,0);ctx.quadraticCurveTo(170,-25,240,0);
            ctx.bezierCurveTo(310,30,348,-24,302,-11);ctx.stroke();ctx.restore();
          }
        }
        ctx.restore();
      }
      ctx.restore();
      const a=x+w/row.length/2;
      ctx.save();ctx.translate(a,0);ctx.rotate(Math.PI/4);ctx.fillRect(-6,-6,12,12);ctx.restore();
    }
    ctx.restore();
  });
  return canvas;
}

export function lathe(){
  const data:number[]=[],indices:number[]=[];
  const segments=384;
  // 四个壁面有独立的阅读方向，转到背面时仍可读。45 度倒角单独受光。
  const rim=[
    [-.9,1],[.9,1],[1,.9],[1,-.9],[.9,-1],[-.9,-1],[-1,-.9],[-1,.9],[-.9,1]
  ];
  for(let face=0;face<8;face++){
    for(const side of [-1,1]){
      for(let j=0;j<=segments/2;j++){
        const a=j*2/segments;
        const base=data.length/6;
        for(const end of [0,1]){
          const [x,y]=rim[face+end];
          data.push(a,side,x,y,face,end);
        }
        if(j)indices.push(base-2,base-1,base,base,base-1,base+1);
      }
      // 半环端部，封住裂口处的金属截面。
      const base=data.length/6;
      data.push(0,side,0,0,8,.5,0,side,...rim[face],8,0,0,side,...rim[face+1],8,1);
      indices.push(base,base+1,base+2);
    }
  }
  return {vertices:new Float32Array(data),indices:new Uint16Array(indices)};
}

export const ringVertex=`#version 300 es
precision highp float;
layout(location=0)in vec2 arc;
layout(location=1)in vec4 edge;
uniform mat3 view;
uniform vec3 eye;
uniform vec4 lens,tilt,shape;
uniform vec3 axis;
out vec4 loc;
out vec3 norm,rel;
void main(){
  float a=(arc.x*(3.14159265-shape.w)+shape.w)*arc.y;
  float ca=cos(a),sa=sin(a);
  vec3 u=vec3(tilt.xy,0.),v=vec3(-tilt.y*tilt.z,tilt.x*tilt.z,tilt.w);
  vec3 up=cross(u,v),rad=u*sa+v*ca;
  vec3 p=rad*(shape.x+edge.x*shape.y)+up*(edge.y*shape.z)+vec3(0.,0.,axis.x);
  float t=edge.z*.78539816;
  norm=edge.z>7.5?(v*sa-u*ca)*arc.y:(up*cos(t)+rad*sin(t));
  rel=p-eye;
  vec3 pos=view*rel;
  float d=-pos.z;
  gl_Position=vec4(pos.xy*lens.xy+lens.zw*d,d-.30,d);
  loc=vec4(a,edge.z,edge.w,arc.x);
}`;
export const ringFragment=`#version 300 es
precision highp float;
in vec4 loc;
in vec3 norm,rel;
uniform vec3 axis;
uniform vec4 tone;
uniform vec3 captions[8];
uniform vec4 captionBox;
uniform float viewportHeight,lodgeLight,dayGold;
uniform sampler2D script;
out vec4 frag;
void main(){
  float face=loc.y;
  float q=abs(loc.z-.5)*2.;
  float u=loc.x*.15915494+.5+axis.y;
  // 根据壁面改变左右手方向，沿圆周展开字带。
  float v=1.-loc.z;
  vec4 lettering=texture(script,vec2(u,(axis.z+.5+(v-.5)*.96)*.25));
  vec3 ink=lettering.rgb*smoothstep(.02,.82,lettering.a);
  vec3 V=normalize(-rel);
  vec3 N=normalize(norm);
  float light=abs(dot(N,normalize(vec3(-.36,.78,.51))));
  float glint=abs(dot(N,normalize(V+vec3(.41,.71,.58))));
  float fire=max(0.,1.-abs(abs(loc.x)-tone.y)*1.8);
  float gl=fire*fire*fire;
  float edge=smoothstep(.81,.85,q)+.67*(1.-smoothstep(.016,.055,abs(q-.72)));
  float facing=clamp(.94+.004*rel.z+.93, .48,1.);
  float brushed=.995+.031*sin(loc.z*296.+sin(loc.x*55.))+.033*sin(96.*loc.x);
  float spec=pow(glint,26.)+.35*pow(glint,6.);
  vec3 bronze=mix(vec3(.055,.05,.061),vec3(.23,.143,.067),.22+.52*light);
  vec3 gold=mix(vec3(.53,.308,.10),vec3(1.,.831,.49),light*.72+.27);
  vec3 metal=bronze+gold*(edge*.77+.39*spec+.12*gl);
  if(mod(face,2.)>.5||face>7.5)metal=gold*(.65+.5*light+.44*spec);
  else{
    metal=mix(metal,vec3(.81,.155,.08),max(0.,ink.r-ink.g));
    metal=mix(metal,vec3(1.,.865,.60)*(1.16+spec),ink.g);
  }
  float gleam=pow(max(0.,cos(loc.x*5.-tone.z)),30.)*.19;
  metal=metal*brushed*(1.+gleam+gl*.82)+vec3(1.,.68,.27)*gl*.49;
  float appear=tone.x*smoothstep(.18,2.6,length(rel));
  // 环线接近题字时收笔。题签和热区共用冻结后的坐标，转动时也不会穿字。
  vec2 pixel=gl_FragCoord.xy*captionBox.xy;
  pixel.y=viewportHeight-pixel.y;
  for(int i=0;i<8;i++){
    vec2 gap=abs(pixel-captions[i].xy)-captionBox.zw;
    appear*=mix(1.,smoothstep(0.,7.,max(gap.x,gap.y)),captions[i].z);
  }
  if(appear<=0.)discard;
  // 全景压低鎏金与高光，掠过环口时恢复刻字的局部对比。
  vec3 gilding=metal*mix(.65,1.,facing);
  vec3 patina=gilding*.46/max(1.,gilding.r*1.12);
  vec3 color=mix(gilding,patina,smoothstep(45.,180.,length(rel)));
  float glyph=max(0.,lettering.g-lettering.r)*lettering.a;
  // 昼光下用明金高光和暖铜凹槽，字带保持深浅层次。
  vec3 sunMetal=mix(vec3(.37,.18,.046),vec3(1.,.812,.37),
    clamp(.23+.29*light+.43*edge+.55*spec,0.,1.));
  if(mod(face,2.)>.5||face>7.5)sunMetal=vec3(1.,.84,.41)*(.88+.25*light);
  else sunMetal=mix(sunMetal,vec3(1.,.98,.80),ink.g);
  color=mix(color,sunMetal*brushed,dayGold);
  color+=vec3(.48,.39,.22)*glyph*lodgeLight;
  frag=vec4(color,appear*tone.w);
}`;
