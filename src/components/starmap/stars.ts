import {openingStar,patterns,type Vec} from './catalog';
import {clamp,crossing,mix,nodeAt,project,random,smooth,tau,track,type Frame} from './math';
import {onHoop,pose} from './engraving';

export const skyDustCount=8150;
export const fineDust=10900;
export function dust(){
  const rng=random(68249);
  const data:number[]=[];
  // 恒星壳、轨道附近的近星、沿相机穿行路线的星尘，全部固定在世界坐标系。
  // 精细档多出的星尘用自己的随机序列，默认档穿环与抵达时仍沿用原来的取样点。
  const fine=random(29840);
  for(let i=0;i<fineDust;i++){
    const next=i<skyDustCount?rng:fine;
    const a=next()*tau,y=next()*2-1,x=Math.cos(a)*Math.sqrt(1-y*y),z=Math.sin(a)*Math.sqrt(1-y*y);
    const r=i<6080?430+next()*1680:115+next()*298;
    data.push(r*x,r*y,r*z,next(),next(),0);
  }
  for(let i=0;i<1280;i++){
    const t=.1+4.5*rng(),[x,y,z]=track(t),a=tau*rng(),r=(.6+29*rng()**1.4)*(.65+.4*t);
    data.push(x+Math.cos(a)*r,y+Math.sin(a)*r,z+7*rng(),rng(),rng(),1);
  }
  // 每个可抵达的星群都保留近景星尘，穿越时只投影当前目的地的那一层。
  for(const i of [0,3,1,2,4,5]){
    const [x,y,z]=i===0?openingStar:patterns[i].center;
    for(let j=0;j<570;j++){
      const a=tau*rng(),r=5+28*rng();
      data.push(x+Math.cos(a)*r,y+Math.sin(a)*r,z+rng()*68-19,rng(),rng(),2+i);
    }
  }
  return new Float32Array(data);
}

export const dustVertex=`#version 300 es
precision highp float;
layout(location=0)in vec3 point;
layout(location=1)in vec3 seed;
uniform mat3 view;
uniform vec3 eye,stepEye;
uniform vec4 lens,clock,weights,gravity;
uniform float destination,density;
uniform vec3 charge;
uniform vec2 px;
out vec2 uv;
out vec4 light;
void main(){
  vec3 p=view*(point-eye);
  float d=-p.z;
  vec2 q=p.xy*lens.xy/max(d,.01)+lens.zw;
  if((seed.z==0.&&float(gl_InstanceID)>=density)||(seed.z==1.&&weights.y==0.)||(seed.z>=2.&&seed.z!=2.+destination)||d<.35||max(abs(q.x),abs(q.y))>1.55){gl_Position=vec4(2.,2.,2.,1.);return;}
  // 光标附近的星尘被牵引成细流，远处星壳保持原位，减小对主星图的扰动。
  if(gravity.w>0.){
    vec2 pull=gravity.xy-q;
    float radius=length(pull);
    float field=gravity.z*smoothstep(1.12,0.,radius);
    q+=pull*field*(.42+.58*smoothstep(1.12,.12,radius));
  }
  float tide=charge.x;
  if(tide>0.){
    float turn=tide*(1.6+seed.x*3.1);
    float c=cos(turn),s=sin(turn);
    q=lens.zw+mat2(c,s,-s,c)*(q-lens.zw)*(1.-tide*(.65+.33*seed.y));
  }
  vec2 v=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  uv=v;
  float k=seed.x*seed.x*seed.x;
  float fade=seed.z<.5?weights.x:(seed.z<1.5?weights.y:weights.z);
  fade+=tide*.93+charge.y*.61*(1.-k);
  float focus=seed.z<.5?1.:1.-smoothstep(75.,236.,d);
  float depth=min(3.8,35./d);
  float b=(.19+.66*k)*(.88+.12*sin(clock.x*(1.+seed.y)+seed.x*126.));
  float size=(1.+k*1.31+depth*(.74+2.*k))*weights.w;
  float glow=smoothstep(.88,1.,k)+.26*depth;
  vec3 m=view*stepEye;
  vec2 motion=-(p.xy*m.z+m.xy*d)*lens.xy/(max(1.,d*(d-m.z))*px);
  motion+=q*clock.z*(.015+.09*seed.y)/px;
  if(tide>0.)motion+=(lens.zw-q)*tide*.15/px;
  else if(charge.z>0.)motion+=(q-lens.zw)*charge.z*(.022+.11*seed.y)/px;
  float len=min(164.,length(motion)*(.50+.65*seed.y));
  vec2 dir=normalize(motion+vec2(.0001));
  vec2 offset=dir*((v.x*.5-.5)*len+v.x*size)+vec2(-dir.y,dir.x)*v.y*size;
  gl_Position=vec4((q+px*offset)*d,d-.30,d);
  light=vec4(b*fade*focus*smoothstep(.55,2.4,d)*(1.+.56*depth+.58*clock.z),seed.y,glow,len/size);
}`;
export const dustFragment=`#version 300 es
precision mediump float;
in vec2 uv;
in vec4 light;
out vec4 frag;
void main(){
  vec2 p=vec2(max(0.,abs(uv.x)*(1.+light.w*.5)-light.w*.5),uv.y);
  float f=max(0.,1.-length(p));
  vec3 color=mix(vec3(.59,.74,1.),vec3(1.,.74,.36),smoothstep(.39,.89,light.y));
  float a=(f*f+.25*f*light.z)*light.x*mix(1.,.62+.38*uv.x,min(1.,light.w));
  frag=vec4(color*a,1.);
}`;

// 星点、细线与光晕共用一个实例缓冲，避免每颗星单独提交 draw call。
export function makeLights(){
  const data=new Float32Array(1024*12);
  let size=0;
  function paint(a:Vec,b:Vec,width:number,alpha:number,gold:number,blur:number,kind:number,angle=0){
    if(alpha<.003||a[2]<=.35||b[2]<=.35)return;
    data.set(a,size);data.set(b,size+3);
    data[size+6]=width;data[size+7]=alpha;data[size+8]=gold;
    data[size+9]=blur;data[size+10]=kind;data[size+11]=angle;
    size+=12;
  }
  function star(p:Vec,r:number,light:number,gold=1,blur=0,angle=0){
    paint(p,p,r,light,gold,blur,0,angle);
  }
  const rng=random(6123);
  const sparks=Array.from({length:100},()=>[rng(),rng(),rng(),rng()]);
  function update(f:Frame){
    size=0;
    const t=f.intro,flight=f.travel,unit=clamp(Math.min(f.h,f.w)/840,.56,1.28);
    const intensity=Math.max(...f.glow,0);
    for(let i=0;i<4;i++){
      const pos=pose(f,i);
      if(pos.reveal<=0)continue;
      const alpha=pos.reveal*(1-.66*intensity)*(1-smooth(0,.64,flight));
      const near=i<2&&t-crossing[i]<2;
      for(const side of [-1,1]){
        if(near){
          const v=project(f,onHoop(pos,i,side*pos.gap));
          const fuse=1-smooth(.67,1.2,t-crossing[i]);
          star(v,unit*clamp(6500/v[2],28,264),fuse*alpha*1.26,1,0,side*.4);
          const pulse=project(f,onHoop(pos,i,side*pos.pulse));
          star(pulse,unit*85,alpha*smooth(0,.42,pos.pulse)*(1-smooth(2.63,3.12,pos.pulse)),1);
        }
        // 极点铆钉和分度珠。
        for(let j=0;j<8;j++){
          const a=(j+(side<0?1:0))*Math.PI/8*side;
          if(Math.abs(a)<pos.gap)continue;
          const p=project(f,onHoop(pos,i,a));p[2]-=4.5;
          const pin=mix(.045,.91,1-smooth(45,180,p[2]));
          star(p,unit*clamp((j%4===0?4400:1800)/p[2],4,54),alpha*pin*(j%4===0?1:.72));
        }
      }
      if(near){
        const age=t-crossing[i];
        for(const [a,b,c,d] of sparks){
          const life=age-.48-a*.32;
          if(life<0||life>1.03)continue;
          const v=onHoop(pos,i,(b-.5)*life*1.42);
          v[0]+=(c-.5)*life*32;v[1]+=(d-.5)*life*51-16*life*life;v[2]+=c*life*39;
          const p=project(f,v);star(p,(4+11*a)*unit,alpha*(1-life)*1.18);
        }
      }
    }
    for(const [i,group] of patterns.entries()){
      const level=f.glow[i],draw=f.draw[i];
      if(draw<=0)continue;
      const pts=group.points.map((_,j)=>nodeAt(f,i,j));
      const dim=1+Math.min(0,level)*.73;
      const blur=Math.max(0,-level);
      const target=i===f.destination;
      const lit=dim*(1+Math.max(0,level)*.28)*(1-smooth(target?.77:.13,target?.94:.67,flight));
      const reveal=smooth(0,.45,draw);
      const depth=clamp(300/pts[0][2],.66,1.65);
      const value=group.light*(.7+.3*depth);
      const line=unit*clamp(1.12*value+.22*level,.9,2);
      const link=smooth(.44,1.23,t)*lit*reveal*value*mix(.84,.97,Math.max(0,level));
      group.edges.forEach(([a,b],j)=>{
        const extent=clamp((draw*1.23-j/group.edges.length)*4.1);
        if(extent<=0||pts[a][2]<1||pts[b][2]<1)return;
        const end=extent===1?pts[b]:pts[b].map((n,k)=>mix(pts[a][k],n,extent)) as Vec;
        paint(pts[a],end,line,link,1,blur,1);
        if(extent<1)star(end,unit*18,link);
      });
      pts.forEach((p,j)=>{
        const dimStar=group.points[j][3];
        const wake=f.flare*(1-smooth(.28,.67,dimStar));
        const magnitude=mix(dimStar,.95,wake);
        const seed=i===0&&j===0;
        const s=clamp(300/p[2],.72,2.7);
        const a=seed?1:reveal*smooth(0,.27,draw-j*.056);
        const arrival=seed?1-smooth(.05,2.2,t):0;
        const pulse=1+.05*Math.sin(f.time*2+j*4+i*7)+.38*(1-smooth(.48,.94,draw));
        const scale=(.55+.45*s)*(.84+.16*group.light);
        const radius=unit*((10+40*magnitude**1.42)*scale*(1+.31*Math.max(0,level))+arrival*75);
        const flux=(1-f.daylight*(1-wake)*(1-Math.max(0,level))*(1-flight)*smooth(4,6,t))*lit*(.64+.55*value)*a*pulse*(.74+.39*magnitude)*smooth(.4,3,p[2]);
        star(p,radius,flux,magnitude>.37||j%2===0?1:.26,blur,.07*i+.22*arrival);
        if(!j&&p[2]>0){
          const breath=f.breath*(1-flight);
          paint(p,p,radius*(1.88+.78*breath),flux*(.09+.105*breath+.13*arrival+.04*Math.max(0,level)),1,.5,2);
        }
      });
    }
    return data.subarray(0,size);
  }
  return update;
}

export const spriteVertex=`#version 300 es
precision highp float;
layout(location=0)in vec3 start;
layout(location=1)in vec3 finish;
layout(location=2)in vec3 style;
layout(location=3)in vec3 detail;
uniform vec2 px;
out vec2 uv;
flat out vec3 ink,kind;
void main(){
  vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  vec3 p=start;
  uv=q;ink=style;kind=detail;
  if(detail.y==1.){
    vec2 u=normalize(finish.xy-start.xy+vec2(.0001));
    p=mix(start,finish,.5+.5*q.x);
    float w=1.45+style.x+detail.x*4.;
    p.xy+=vec2(-u.y,u.x)*q.y*w;
    uv.y*=w;
  }else{
    float a=detail.z;
    p.xy+=mat2(cos(a),-sin(a),sin(a),cos(a))*q*style.x;
  }
  gl_Position=vec4(p.xy*px+vec2(-1.,1.),1.-.30/p.z,1.);
}`;
export const spriteFragment=`#version 300 es
precision highp float;
in vec2 uv;
flat in vec3 ink,kind;
out vec4 frag;
void main(){
  vec3 gold=mix(vec3(.55,.74,1.),vec3(1.,.636,.235),ink.z);
  vec3 color;
  float blur=kind.x;
  if(kind.y==1.){
    float d=abs(uv.y);
    float width=ink.x*.56;
    float line=1.-smoothstep(width-.58,width+.58,d);
    float soft=exp(-d*d*.17)*(.3+width*.1);
    color=vec3(.99,.795,.47)*mix(line,soft,blur);
  }else{
    vec2 p=abs(uv);
    float r=length(p);
    float glow=max(0.,1.-r);
    if(kind.y==2.)color=gold*glow*glow*glow;
    else{
      float sun=1.86*(1.-smoothstep(.021,.073,r));
      float halo=.51*exp(-6.3*r)+.68*exp(-16.*r);
      float ray=exp(-min(p.x,p.y)*123.)*glow*glow;
      float crossRay=exp(-abs(p.x-p.y)*139.)*pow(max(0.,1.-r*1.77),3.);
      color=vec3(1.,.966,.835)*sun+gold*(halo+1.22*ray+.45*crossRay);
      color=mix(color,gold*(.63*exp(-23.*r*r)+.24*glow*glow),blur);
    }
  }
  frag=vec4(color*ink.y,1.);
}`;
