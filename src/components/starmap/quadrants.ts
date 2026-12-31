import {clamp,random,smooth,type Frame} from './math';
import {dot,flare,halo,type Ink} from './worlds/ink';

// 按东、南、西、北排序。底色与高光分开，让西方的月白保留一点暖金。
const palette=[
  ['#219caa','#89f6e3'],['#c64e38','#ffb679'],
  ['#c1cfe8','#ffe7b7'],['#354f9d','#94bdff']
];

// 沿弯曲的流线铺开不同尺度的雾团，边缘在画布内自然收尽。只在初始化时绘制。
function vapor(i:number,fine:boolean){
  const layer=document.createElement('canvas');
  layer.width=768;layer.height=320;
  const c=layer.getContext('2d')!,rng=random(758+i*191+(fine?13:0));
  const [base,light]=palette[i];
  const curve=(u:number)=>160+36*Math.sin(u*5+i*.84)+18*Math.sin(u*11-i*.72);
  const brush=document.createElement('canvas');
  brush.width=brush.height=128;
  const pen=brush.getContext('2d')!;
  const tint=pen.createRadialGradient(64,64,0,64,64,64);
  const color=fine?light:base;
  for(const [offset,alpha] of [[0,'ff'],[.24,'ac'],[.56,'38'],[.82,'08'],[1,'00']] as const)
    tint.addColorStop(offset,color+alpha);
  pen.fillStyle=tint;pen.fillRect(0,0,128,128);
  for(let j=0;j<1250;j++){
    const u=rng(),taper=Math.sin(Math.PI*u);
    const x=68+632*u;
    const y=curve(u)+(rng()+rng()-1)*(fine?35:89)*taper+14*Math.sin(u*22+i);
    const r=(fine?3+20*rng()**2:15+56*rng()**2)*(.35+.65*taper);
    // 不允许雾团碰到离屏缓冲的直边。
    const a=Math.min(r*1.7,x,768-x),b=Math.min(r,y,320-y);
    if(b<=0)continue;
    c.globalAlpha=(fine?.095:.068)*taper*taper*(.25+.75*rng());
    c.drawImage(brush,x-a,y-b,2*a,2*b);
  }
  if(fine){
    for(let j=0;j<10;j++){
      c.beginPath();
      for(let k=0;k<=100;k++){
        const u=k*.01;
        c.lineTo(68+632*u,curve(u)+14*Math.sin(u*22+i)+9*Math.sin(u*15+j)+3.5*(j-5));
      }
      const g=c.createLinearGradient(68,0,700,0);
      g.addColorStop(0,light+'00');g.addColorStop(.24+.54*rng(),light);g.addColorStop(1,light+'00');
      c.strokeStyle=g;c.lineWidth=.6+1.2*rng();c.globalAlpha=.08+.09*rng();c.stroke();
    }
    for(let j=0;j<380;j++){
      const u=rng(),x=68+632*u,y=curve(u)+86*(rng()+rng()-1);
      c.globalAlpha=Math.sin(u*Math.PI)*rng()*.93;
      dot(c,x,y,.34+1.3*rng()**4,j%3?light:'#fff1ca');
    }
  }
  return layer;
}

// 星芒中心有一线弧光，单次睁合，不引用任何兽形或原画坐标。
function glint(c:Ink,x:number,y:number,r:number,color:string){
  c.save();c.translate(x,y);
  halo(c,0,0,r*3,color+'80',.48);
  halo(c,0,0,r*1.58,color+'b8',.3);
  const gradient=c.createLinearGradient(-r,0,r,0);
  gradient.addColorStop(0,color+'00');gradient.addColorStop(.5,'#fffce3');gradient.addColorStop(1,color+'00');
  c.fillStyle=gradient;
  c.beginPath();c.moveTo(-r,0);c.quadraticCurveTo(-.12*r,-.41*r,r,0);
  c.quadraticCurveTo(.08*r,.29*r,-r,0);c.fill();
  dot(c,0,0,r*.16,'#fff9db');flare(c,0,0,r*.63,'#fffbe7');
  c.restore();
}

// 四方共用一张离屏图集。每帧只提交八束流云和当下的一道眼光。
export function quadrants(){
  const atlas=document.createElement('canvas');
  atlas.width=1536;atlas.height=1920;
  const c=atlas.getContext('2d')!;
  for(let i=0;i<4;i++){
    c.drawImage(vapor(i,false),0,i*320);c.drawImage(vapor(i,true),768,i*320);
    glint(c,384+(i%2)*768,1440+Math.floor(i/2)*320,115,palette[i][1]);
  }
  const data=new Float32Array(9*8),strength=new Float32Array(4);
  function sprite(i:number,x:number,y:number,angle:number,w:number,h:number,alpha:number,tile:number){
    const k=i*8;
    data[k]=x;data[k+1]=y;data[k+2]=Math.cos(angle);data[k+3]=Math.sin(angle);
    data[k+4]=w;data[k+5]=h;data[k+6]=alpha;data[k+7]=tile;
  }
  function update(f:Frame,dt:number,active:number,still:boolean){
    const {w,h}=f,arrival=smooth(5.18,6.37,f.intro)*(1-smooth(0,.37,f.travel));
    if(!arrival){strength.fill(0);data.fill(0);return}
    const tall=w/h<=1.2,time=f.time+f.intro;
    const positions=tall?
      [[.89,.411,-1.22],[.49,.745,-.19],[.11,.405,1.24],[.51,.208,-.21]]:
      [[.898,.556,-1.18],[.415,.759,.16],[.10,.744,-1.02],[.54,.17,-.23]];
    data[70]=0;
    for(let i=0;i<4;i++){
      const [u,v,angle]=positions[i],x=u*w,y=v*h,side=i%2===0;
      const s=(f.intro-5.85-i*.51)/.48;
      const wink=!still&&s>0&&s<1?Math.sin(Math.PI*s):0;
      strength[i]=still?Number(active===i):clamp(strength[i]+dt*(active===i?2.3:-3.2));
      const power=strength[i],t=time*.32+i*2.86;
      const span=side?Math.min(w*.85,h*.79):Math.min(w*.87,h*1.18);
      const depth=Math.min(span*.55,(side?w:h)*(tall?.52:.48));
      const a=angle+.044*Math.sin(t*.75);
      for(let j=0;j<2;j++){
        const rot=a+(j?.095*Math.cos(t*.74):0);
        const dx=span*(j?.01+.073*Math.cos(t*1.16):.057*Math.sin(t));
        const dy=depth*(j?.068*Math.sin(t):.04*Math.cos(t));
        const left=x+f.driftX*4+dx*Math.cos(rot)-dy*Math.sin(rot);
        const top=y+f.driftY*3+dx*Math.sin(rot)+dy*Math.cos(rot);
        const alpha=j?.28+.58*power+.11*wink:.39+.51*power+.09*wink;
        sprite(i*2+j,left,top,rot,span,depth,alpha*arrival*(1-.96*f.daylight*(1-power)),i*2+j);
      }
      if(wink){
        const unit=clamp(w*.027,19,45)/115;
        sprite(8,x,y,side?(i===0?-.24:.24):-.09,768*unit,320*unit*(.22+.78*wink),wink,8+i);
      }
    }
    return active>=0?{ink:palette[active][1],alpha:strength[active]*arrival}:undefined;
  }
  function fallback(ctx:Ink){
    for(let k=0;k<data.length;k+=8){
      if(!data[k+6])continue;
      const w=data[k+4],h=data[k+5],tile=data[k+7];
      ctx.save();ctx.transform(data[k+2],data[k+3],-data[k+3],data[k+2],data[k],data[k+1]);
      ctx.globalAlpha=data[k+6];
      ctx.drawImage(atlas,tile%2*768,Math.floor(tile/2)*320,768,320,-w/2,-h/2,w,h);
      ctx.restore();
    }
  }
  return {atlas,data,update,fallback};
}
export type Quadrants=ReturnType<typeof quadrants>;

export const flowVertex=`#version 300 es
layout(location=0)in vec4 pose;
layout(location=1)in vec4 tile;
uniform vec2 px;
out vec2 uv;
flat out float opacity;
void main(){
  vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));
  vec2 p=pose.xy+mat2(pose.z,pose.w,-pose.w,pose.z)*((q-.5)*tile.xy);
  gl_Position=vec4(p*px+vec2(-1.,1.),0.,1.);
  uv=(q+vec2(mod(tile.w,2.),floor(tile.w/2.)))/vec2(2.,6.);
  opacity=tile.z;
}`;
export const flowFragment=`#version 300 es
precision mediump float;
uniform sampler2D wisps;
in vec2 uv;
flat in float opacity;
out vec4 frag;
void main(){
  vec4 c=texture(wisps,uv);
  frag=vec4(c.rgb*c.a*opacity,1.);
}`;
