import {telescope} from './telescope';
import {Body, Equator, Horizon, Observer, SearchAltitude, SiderealTime} from 'astronomy-engine';
import {lodges, type Pair} from './catalog';
import {clamp, smooth, tau, type Frame} from './math';

// 北极等距方位投影。把 90° 角距定为一个单位，零时赤经朝下，东在左。
// 星表和行星都是 J2000 赤道坐标，近景星尘的视差、引力和拖动不改变星间距。
const project=(ra:number,dec:number):Pair=>[-Math.sin(ra)*(1-dec/90),Math.cos(ra)*(1-dec/90)];
const base=import.meta.env.BASE_URL.replace(/\/?$/,'/');
async function catalog(){
  const res=await fetch(base+'sky/hyg4.bin');
  if(!res.ok||!res.body)throw Error('星表不可用');
  const bytes=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const b=new DataView(bytes);
  if(b.getUint32(0)!==0x48594734)throw Error('星表版本不符');
  const count=b.getUint16(4,true);
  if(!count||count>3000)throw Error('星表数量不符');
  const stars=Array.from({length:count},(_,i)=>{
    const j=6+i*6;
    const [x,y]=project(b.getUint16(j,true)*tau/65536,b.getInt16(j+2,true)*90/32767);
    return {x,y,mag:b.getUint8(j+4)/24-2,bv:b.getUint8(j+5)/100-.4};
  });
  const lines:Record<string,number[][]>=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,6+6*count)));
  if(lodges.some(name=>!lines[name]?.length||lines[name].some(path=>path.length<2||path.some(i=>!stars[i]))))
    throw Error('星官成员不完整');
  return {stars,lines};
}
type Catalog=Awaited<ReturnType<typeof catalog>>;
// 以当前 UTC 偏移推算时区中央经线，跨日期变更线时归一化。
export const meridian=(d:Date)=>(540-d.getTimezoneOffset()/4)%360-180;
const format=(time:number)=>new Date(time).toTimeString().slice(0,5);
const bodies=[Body.Mercury,Body.Venus,Body.Mars,Body.Jupiter,Body.Saturn];
const hour=36e5;
export function night(date:Date){
  const noon=new Date(date);
  if(date.getHours()<6)noon.setDate(noon.getDate()-1);
  noon.setHours(12,0,0,0);
  const site=new Observer(35,meridian(date),0);
  const dusk=SearchAltitude(Body.Sun,site,-1,noon,1,-6)!.date.getTime();
  const dawn=SearchAltitude(Body.Sun,site,1,new Date(dusk),1,-6)!.date.getTime();
  const planets=bodies.flatMap((body,i)=>{
    let peak=0,best=dusk;
    // 在暮光结束至次日晨光开始之间，按 10 分钟采样找最高点。
    for(let t=dusk;t<=dawn;t+=hour/6){
      const d=new Date(t),eq=Equator(body,d,site,true,true);
      const alt=Horizon(d,site,eq.ra,eq.dec).altitude;
      if(alt>peak){peak=alt;best=t}
    }
    // 加上晨光边界，再在最高的采样点前后逐分钟细化。
    const lo=Math.max(best-hour/6,dusk),hi=Math.min(best+hour/6,dawn);
    for(let t=lo;t<hi+60000;t+=60000){
      const d=new Date(Math.min(t,hi)),eq=Equator(body,d,site,true,true);
      const alt=Horizon(d,site,eq.ra,eq.dec).altitude;
      if(alt>peak){peak=alt;best=+d}
    }
    if(peak<8)return [];
    const at=Equator(body,new Date(best),site,false,true);
    const [x,y]=project(at.ra*tau/24,at.dec);
    return [{x,y,name:'水金火木土'[i]+'星',time:format(best),alt:Math.round(peak)}];
  });
  return {planets,dusk,dawn,longitude:site.longitude};
}
type Night=ReturnType<typeof night>;

// 星点一次栅格化。正常帧仅旋转纹理，放大查阅时复用同一份星表。
function raster(data:Catalog,mobile:boolean){
  const image=document.createElement('canvas');
  const n=image.width=image.height=mobile?1280:2048;
  const c=image.getContext('2d')!;
  c.translate(n/2,n/2);
  c.globalCompositeOperation='lighter';
  for(const {x,y,mag,bv} of data.stars){
    const power=clamp((5.9-mag)/6,.1,1.2);
    const r=(.84+power*2.85)*(mobile?.83:.88);
    const u=x*n/4,v=y*n/4;
    c.globalAlpha=.34+.62*power;
    c.fillStyle=bv<.25?'#a9d3ff':bv<.8?'#f4f7ff':bv<1.4?'#ffdfaf':'#ffbc86';
    c.beginPath();c.arc(u,v,r,0,tau);c.fill();
    if(mag<3.8){
      for(const factor of [2,4,6]){
        c.globalAlpha=power*.30/factor;
        c.beginPath();c.arc(u,v,r*factor,0,tau);c.fill();
      }
    }
  }
  return image;
}

export function firmament(f:Frame,invalidate:()=>void,album:Parameters<typeof telescope>[2]){
  const get=(id:string)=>document.getElementById(id)!;
  const dialog=get('almanac') as HTMLDialogElement;
  const chart=get('celestial') as HTMLCanvasElement;
  const c=chart.getContext('2d')!;
  const entries=get('mansions'),marks=get('planets');
  let data:Catalog|undefined,forecast:Night|undefined,chosen='角',lastNight='',lastPaint=-1;
  let angle=0,epoch=0;
  let lastPins=-Infinity,previousWidth=0,previousHeight=0;
  const pins:HTMLElement[]=[];
  const toScreen=(x:number,y:number,a:number):Pair=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
  function paint(){
    if(!data||!forecast)return;
    const n=chart.width,half=n/2,k=n*.283;
    c.clearRect(0,0,n,n);c.save();c.translate(half,half);
    c.strokeStyle='#bda87f57';c.lineWidth=1.4;
    for(const dist of [.333,.667,1,1.333,1.647]){
      c.beginPath();c.arc(0,0,k*dist,0,tau);c.stroke();
    }
    c.save();c.beginPath();c.arc(0,0,k*1.64,0,tau);c.clip();
    c.rotate(f.spin);
    for(let i=0;i<24;i++){
      c.rotate(tau/24);c.strokeStyle='#c3dfff18';c.beginPath();c.moveTo(0,0);c.lineTo(k*1.64,0);c.stroke();
    }
    if(f.atlas)c.drawImage(f.atlas,-2*k,-2*k,k*4,k*4);
    for(const [s,lines] of Object.entries(data.lines)){
      const active=s===chosen;
      c.strokeStyle=active?'#ffda89':'#70babb99';
      c.lineWidth=active?3.5:1.6;
      for(const path of lines){
        c.beginPath();
        for(const p of path){const {x,y}=data.stars[p];c.lineTo(x*k,y*k)}
        c.stroke();
      }
      if(active)for(const p of new Set(lines.flat())){
        const {x,y}=data.stars[p];c.fillStyle='#ffdda2';
        c.beginPath();c.arc(x*k,y*k,5,0,tau);c.fill();
        c.beginPath();c.arc(x*k,y*k,11,0,tau);c.stroke();
      }
    }
    c.restore();
    // 地平线满足 sin φ sin δ + cos φ cos δ cos H = 0，南方在下，东在左。
    c.beginPath();
    for(let i=0;i<=240;i++){
      const h=tau*i/240,r=k*(1+Math.atan(Math.cos(h)/Math.tan(35*tau/360))*4/tau);
      c.lineTo(Math.sin(h)*r,Math.cos(h)*r);
    }
    c.setLineDash([9,10]);c.lineWidth=2;c.strokeStyle='#a9e1dfab';c.stroke();c.setLineDash([]);
    c.textAlign='center';c.textBaseline='middle';c.font='26px Atlas,serif';c.fillStyle='#d8c69c';
    for(const [i,s] of [...'南西北东'].entries()){
      const a=i*tau/4;c.fillText(s,Math.sin(a)*(half-21),Math.cos(a)*(half-21));
    }
    const members=[...new Set(data.lines[chosen].flat())].map(i=>data!.stars[i]);
    const [x,y]=toScreen(members[0].x,members[0].y,f.spin);
    c.font='36px Atlas,serif';c.fillStyle='#ffdc96';c.fillText(chosen+'宿',x*k,y*k+(y>0?-41:41));
    for(const [i,p] of forecast.planets.entries()){
      const [u,v]=toScreen(p.x,p.y,f.spin);
      c.strokeStyle='#f2ae78';c.lineWidth=2;c.beginPath();c.arc(u*k,v*k,12,0,tau);c.stroke();
      c.fillStyle='#ffdfb0';c.font='28px Atlas,serif';
      c.fillText(p.name,u*k+(u>0?-53:53),v*k+(i%2?16:-16));
    }
    c.restore();scope.draw();
  }
  function choose(name:string){
    chosen=name;
    for(const b of entries.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.textContent===name));
    if(data)get('lodge-count').textContent=name+'宿 · '+new Set(data.lines[name].flat()).size+' 星';
    scope.focus(name);paint();
  }
  for(const s of [...'角亢氐房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸']){
    const button=document.createElement('button');button.textContent=s;button.setAttribute('aria-label',s+'宿');
    button.onclick=()=>choose(s);entries.append(button);
  }
  const scope=telescope(chart,f,album,choose);
  get('inspect-sky').onclick=()=>{dialog.showModal();scope.badges();dialog.scrollTop=0;choose(chosen)};
  get('close-sky').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  dialog.onclose=invalidate;
  function refresh(now:Date){
    const t=+now;
    epoch=t;angle=-(SiderealTime(now)/24+meridian(now)/360)*tau;
    const local=new Date(now);
    if(now.getHours()<6)local.setDate(local.getDate()-1);
    const key=local.toDateString()+'/'+meridian(now);
    if(key===lastNight)return;
    lastNight=key;forecast=night(now);
    const {dusk,dawn,longitude,planets}=forecast;
    get('observer').textContent='假定北纬 35°，时区中央经线（'+(longitude<0?'西经 ':'东经 ')+Math.abs(longitude)+'°），不请求定位。';
    get('night-window').textContent=format(dusk)+' – 次日 '+format(dawn);
    const list=get('transits');list.replaceChildren();
    for(const p of planets){
      const row=document.createElement('span'),time=document.createElement('b');
      time.textContent=p.time+' · '+p.alt+'°';row.append(p.name+' ',time);list.append(row);
    }
    if(!planets.length)list.textContent='今夜无合适行星';
    pins.length=0;marks.replaceChildren();
    for(const p of planets){
      const tag=document.createElement('span');tag.textContent=p.name;marks.append(tag);pins.push(tag);
    }

  }
  function draw(now:number,still:boolean){
    if(!epoch||Math.abs(now-epoch)>60000)refresh(new Date(now));
    f.spin=angle-(now-epoch)*tau/86164090.5;
    f.radius=Math.min(f.w,f.h)*(f.mobile?.39:.427);
    if(dialog.open&&(still||Math.abs(now-lastPaint)>10000)){paint();lastPaint=now}
    if(!forecast||dialog.open)return;
    if(f.world===1){marks.style.opacity='0';return}
    if(f.travel>=.38){marks.style.opacity='0';return}
    marks.style.opacity=String((1-f.daylight)*smooth(7.1,9.3,f.intro)*(1-smooth(.02,.38,f.travel)));
    if(f.intro<7)return;
    // 行星在一秒内的位移不足一像素，标签每 200ms 复查一次避让，静态交互即时重绘。
    if(!still&&f.w===previousWidth&&f.h===previousHeight&&Math.abs(now-lastPins)<200)return;
    lastPins=now;previousWidth=f.w;previousHeight=f.h;
    const occupied:Pair[]=[];
    for(const [i,p] of forecast.planets.entries()){
      const [u,v]=toScreen(p.x,p.y,f.spin);
      const x=f.cx+u*f.radius,y=f.cy+v*f.radius;
      const hide=x<15||y<.095*f.h||x>f.w-40||y>f.h*.9||
        occupied.some(([a,b])=>Math.abs(x-a)<47&&Math.abs(y-b)<21)||
        f.glow.some((_,j)=>Math.abs(x+12-f.captions[j*3])<45&&Math.abs(y-f.captions[j*3+1])<51);
      pins[i].style.transform='translate('+x.toFixed(2)+'px,'+y.toFixed(2)+'px)';
      pins[i].classList.toggle('compact',hide);
      if(!hide)occupied.push([x,y]);
    }
  }
  // 主图只描当前方位的七宿。和星表纹理使用同一极点、恒星时与投影尺度。
  function connect(ctx:CanvasRenderingContext2D,start:number,ink:string,alpha:number){
    if(!data)return;
    const r=f.radius;
    ctx.save();ctx.translate(f.cx,f.cy);ctx.rotate(f.spin);
    ctx.strokeStyle=ink;ctx.fillStyle=ink;ctx.lineCap='round';ctx.lineJoin='round';
    for(let i=start;i<start+7;i++){
      const lines=data.lines[lodges[i]];
      ctx.beginPath();
      for(const path of lines){
        for(let j=0;j<path.length;j++){
          const s=data.stars[path[j]];
          if(j===0)ctx.moveTo(s.x*r,s.y*r);else ctx.lineTo(s.x*r,s.y*r);
        }
      }
      ctx.globalAlpha=.13*alpha;ctx.lineWidth=4;ctx.stroke();
      ctx.globalAlpha=.83*alpha;ctx.lineWidth=1.15;ctx.stroke();
      ctx.beginPath();
      for(const path of lines)for(const index of path){
        const s=data.stars[index],size=clamp(2.05-.2*s.mag,1.1,2.6);
        ctx.moveTo(s.x*r+size,s.y*r);ctx.arc(s.x*r,s.y*r,size,0,tau);
      }
      ctx.globalAlpha=alpha;ctx.fill();
    }
    ctx.restore();
  }
  return {draw,refresh,dialog,connect,async load(){
    try{
      data=await catalog();
      f.atlas=raster(data,f.mobile);
      chart.dataset.stars=String(data.stars.length);chart.dataset.lodges=String(Object.keys(data.lines).length);
      scope.attach(data);choose(chosen);invalidate();
    }catch{get('lodge-count').textContent='星表暂不可用';entries.hidden=true}
  }};
}
