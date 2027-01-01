import {mix, random, smooth, tau, type Frame} from './math';
import type {Soundscape} from './soundscape';

const names={clear:'晴',rain:'雨',snow:'雪',fog:'雾'};
export type Weather=keyof typeof names;
type Choice=Weather|'auto';
const modes:Choice[]=['auto','clear','rain','snow','fog'];

// 日期和时段决定模拟天气。北半球冬季允许降雪，夏季提高雨量概率。
function simulated(now:Date,season:number):Weather{
  const day=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000;
  const rng=random(day*1543+Math.floor(now.getHours()/3)*131);
  const chance=rng();
  if(chance<.15)return 'fog';
  if(chance<.43)return season===3?'snow':'rain';
  if(chance<.51&&season===1)return 'rain';
  return 'clear';
}

export function atmosphere(f:Frame,sound:Soundscape,invalidate:()=>void){
  const el=(id:string)=>document.getElementById(id)!;
  const stage=el('stage'),switcher=el('weather');
  const options=el('weather-options').querySelectorAll<HTMLButtonElement>('button');
  let mode:Choice='auto',weather:Weather='clear',initialized=false;
  function select(next:Choice,now=new Date()){
    mode=next;
    weather=next==='auto'?simulated(now,f.season):next;
    stage.dataset.weather=weather;
    el('weather-name').textContent=names[weather];
    el('weather-mode').textContent=mode==='auto'?'自动':'模拟';
    switcher.title='切换模拟天气 · '+(mode==='auto'?'自动 · ':'')+names[weather];
    switcher.setAttribute('aria-label',names[weather]+' '+el('weather-mode').textContent+'，切换模拟天气');
    for(const b of options)b.setAttribute('aria-pressed',String(b.dataset.skyWeather===mode));
    sound.setWeather(weather);
    invalidate();
  }
  switcher.onclick=()=>select(modes[(modes.indexOf(mode)+1)%modes.length]);
  for(const b of options)b.onclick=()=>select(b.dataset.skyWeather as Choice);
  function update(now:Date){
    if(mode==='auto'&&(!initialized||weather!==simulated(now,f.season)))select(mode,now);
  }
  function step(dt:number,still:boolean){
    const k=!initialized||still?1:1-Math.exp(-dt*4);
    initialized=true;
    f.rain=mix(f.rain,Number(weather==='rain'),k);
    f.snow=mix(f.snow,Number(weather==='snow'),k);
    f.fog=mix(f.fog,Number(weather==='fog'),k);
    // 风速经积分变成位移，转向时雨雪不会跳到另一边。
    if(!still){
      f.wind=mix(f.wind,.19*Math.sin(f.time*.63)+f.driftX*.94,1-Math.exp(-dt*4.5));
      f.gust+=dt*f.wind;
      f.breath=.5-.5*Math.cos(tau*f.time/6.8);
    }
  }
  return {update,step};
}

// 独立的实例层，不创建逐粒 DOM，也不读回画布。
export const weatherVertex=`#version 300 es
precision highp float;
uniform vec4 air;
uniform vec4 weather;
out vec2 local;
out vec2 opacity;
float seed(uint a){
  a^=a>>16;a*=0x7feb352du;a^=a>>15;a*=0x846ca68bu;a^=a>>16;
  return float(a)/4294967296.;
}
void main(){
  uint i=uint(gl_InstanceID)*4u;
  float z=seed(i+3u),phase=seed(i+2u),t=air.z;
  vec2 p=vec2(seed(i+1u),seed(i));
  float snow=weather.w;
  float sway=sin(t*(.54+.71*z)+phase*6.283)*14.;
  p.y+=t*mix(510.+540.*z,26.+64.*z,snow)/air.y;
  p.x+=(air.w*(56.+95.*z)+snow*sway)/air.x;
  p=fract(p)*(air.xy+40.)-20.;
  vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  float r=.9+z*1.8;
  vec2 drop=vec2(q.x*(.72+z*.38),q.y*(6.+11.*z));
  drop.x+=drop.y*weather.z*.19;
  p+=mix(drop,q*r,snow);
  local=q;
  opacity=vec2(mix(weather.x,weather.y,snow)*(.16+.62*z*z),snow);
  gl_Position=vec4(p/air.xy*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
}`;
export const weatherFragment=`#version 300 es
precision mediump float;
in vec2 local;
in vec2 opacity;
out vec4 frag;
void main(){
  float drop=(1.-abs(local.x))*(.45+.38*local.y);
  float flake=1.-smoothstep(.22,1.,length(local));
  frag=vec4(.77,.87,1.,opacity.x*mix(drop,flake,opacity.y));
}`;

export function weatherCanvas(ctx:CanvasRenderingContext2D,f:Frame){
  const k=smooth(4,7,f.intro)*(1-smooth(.04,.48,f.travel));
  if(!k)return;
  const {w,h}=f;
  ctx.save();
  const wash=ctx.createLinearGradient(0,0,0,h);
  const rgb=(color:Float32Array)=>'rgb('+Array.from(color,x=>Math.round(255*x)).join(' ')+')';
  wash.addColorStop(0,rgb(f.zenith));
  wash.addColorStop(.84,rgb(f.horizon));
  ctx.globalAlpha=k*(1-f.sun[3]);
  ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
  const cloud=document.querySelector<HTMLImageElement>('#cloud-texture');
  if(cloud?.naturalWidth&&ctx.globalAlpha>.001){
    ctx.globalAlpha*=.78-.28*f.sun[0]-.32*f.sun[2];
    ctx.drawImage(cloud,w*(-.057+.028*Math.sin(f.time*.135)),0,w*1.114,h);
    ctx.globalAlpha=k*(1-f.sun[3])*.33;
    const shadow=ctx.createRadialGradient(f.cx,f.cy,0,f.cx,f.cy,Math.min(w,h)*.5);
    shadow.addColorStop(0,'#082342');shadow.addColorStop(1,'#08234200');
    ctx.fillStyle=shadow;ctx.fillRect(0,0,w,h);
  }
  ctx.globalAlpha=k*.43*f.fog;ctx.fillStyle='#9fbccb';ctx.fillRect(0,0,w,h);
  if(f.atlas){
    ctx.save();ctx.translate(f.cx,f.cy);ctx.rotate(f.spin);
    ctx.globalAlpha=k*.75*f.sun[3];
    const s=f.radius*2;ctx.drawImage(f.atlas,-s,-s,2*s,2*s);ctx.restore();
  }
  if(f.rain+f.snow>.01){
    const snow=f.snow>f.rain,rng=random(6581);
    ctx.fillStyle=ctx.strokeStyle='#deeefe';
    for(let i=0;i<(f.mobile?85:220);i++){
      const z=rng(),x=((rng()*w+f.gust*(55+z*91))%w+w)%w;
      const y=(rng()*h+f.time*(snow?36+48*z:540+450*z))%h;
      ctx.globalAlpha=k*(snow?f.snow:f.rain)*(.12+.42*z*z);
      ctx.beginPath();
      if(snow){ctx.arc(x,y,1+z,0,tau);ctx.fill()}
      else{ctx.moveTo(x,y);ctx.lineTo(x+3*f.wind,y+13);ctx.stroke()}
    }
  }
  ctx.restore();
}
