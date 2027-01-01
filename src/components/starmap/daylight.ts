import {mix,ease,type Frame} from './math';

// 时段属于访客的本地民用时间。星历、月相与信件日期始终用真实日历。
const periods=['dawn','day','dusk','night'] as const;
type Period=typeof periods[number];
type Choice=Period|'auto';
const names=['清晨','白天','黄昏','夜里'];
const samples=[6,12,18,21];
export const periodAt=(h:number)=>h<5||h>=19?3:h<8?0:h<17?1:2;
export const seasonAt=(m:number)=>Math.floor(((m+10)%12)/3);
export const seasons=[
  // 山脊、天光、云底、境内反光
  ['#80b985','#a3dcba','#ffe3df','#519881'],
  ['#238779','#5fd6bf','#daf6e3','#1f8788'],
  ['#b4663b','#f7b878','#ffe6bf','#aa5939'],
  ['#4d789a','#86bcd6','#d8edff','#49688c'],
];
export const skyTop=['#283f6b','#155585','#392e5b','#071128'];
export const skyLow=['#ffd9be','#ade0ed','#ff9a54','#1a3159'];
const colors=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
const tops=skyTop.map(colors),base=skyLow.map(colors),tints=seasons.map(s=>colors(s[1]));
export function skyColors(f:Frame){
  const w=f.sun;
  for(let k=0;k<3;k++){
    let high=0,low=0;
    for(let j=0;j<4;j++){
      high+=tops[j][k]*w[j];
      low+=base[j][k]*w[j];
    }
    f.zenith[k]=mix(high,tints[f.season][k],.024*w[0]+.07*w[1]);
    f.horizon[k]=mix(low,tints[f.season][k],.055+.21*w[1]+.095*w[0]);
  }
}

// 把天光、季节反光和暗角烘成小幅透明底片。停住时跨帧只采样同一张纹理。
type Wash={canvas:HTMLCanvasElement;url:string};
const washes=new Map<string,Wash>();
const snapshot=(canvas:HTMLCanvasElement)=>({canvas,url:'url('+canvas.toDataURL()+')'});
function composite(old:Wash,current:Wash,veil:number){
  const c=document.createElement('canvas');c.width=288;c.height=192;
  const ink=c.getContext('2d')!;
  ink.globalAlpha=veil;ink.drawImage(old.canvas,0,0);
  ink.globalAlpha=1-veil;ink.drawImage(current.canvas,0,0);
  return snapshot(c);
}
function atmospherePlate(index:number,season:number){
  const key=index+'-'+season;
  const cached=washes.get(key);
  if(cached)return cached;
  const canvas=document.createElement('canvas');
  const w=canvas.width=288,h=canvas.height=192;
  const ctx=canvas.getContext('2d')!;
  const layer=(gradient:CanvasGradient,stops:[number,string][])=>{
    for(const [u,color] of stops)gradient.addColorStop(u,color);
    ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  };
  layer(ctx.createLinearGradient(0,0,0,h),[[.25,'transparent'],[.68,seasons[season][3]+'26'],[1,'transparent']]);
  const glow=ctx.createLinearGradient(0,0,w*.21,h);
  if(index===0)layer(glow,[[0,'#48829a61'],[.55,'#acd9e561'],[1,'#e1c79d61']]);
  if(index===1)layer(glow,[[0,'#2d9ba36e'],[.56,'#93ceab45'],[1,'transparent']]);
  if(index===2)layer(glow,[[0,'#c2647857'],[.58,'#fbab534f'],[1,'transparent']]);
  layer(ctx.createLinearGradient(0,0,0,h),[[0,'#02051650'],[.19,'transparent'],[.77,'transparent'],[1,'#01051280']]);
  ctx.scale(w,h);
  layer(ctx.createRadialGradient(.55,.48,.32,.55,.48,.77),[[0,'transparent'],[1,'#01071555']]);
  const wash=snapshot(canvas);
  washes.set(key,wash);
  return wash;
}

export function daylight(f:Frame,refresh:()=>void){
  const el=(id:string)=>document.getElementById(id)!;
  const stage=el('stage'),face=el('day-face'),button=el('day-toggle'),panel=el('day-options');
  const options=[...panel.querySelectorAll<HTMLButtonElement>('button')];
  let choice:Choice='auto',target=-1,start=0,blending=false;
  const from=f.sun.slice();
  const surfaces=[el('artwork'),el('town-scene')];
  let plate:Wash|undefined,previousPlate:Wash|undefined;
  function close(focus=false){
    panel.hidden=true;button.setAttribute('aria-expanded','false');
    if(focus)button.focus({preventScroll:true});
  }
  const selected=()=>options.find(b=>b.dataset.period===choice)!;
  button.onclick=()=>{
    if(!panel.hidden){close();return}
    panel.hidden=false;button.setAttribute('aria-expanded','true');
    selected().focus({preventScroll:true});
  };
  for(const b of options)b.onclick=()=>{
    choice=b.dataset.period as Choice;
    close(true);refresh();
  };
  const menu=el('day-menu');
  menu.addEventListener('keydown',event=>{
    event.stopPropagation();
    if(event.key==='Escape'){event.preventDefault();close(true)}
    const dir=['ArrowDown','ArrowRight'].includes(event.key)?1:['ArrowUp','ArrowLeft'].includes(event.key)?-1:0;
    if(dir&&!panel.hidden){
      event.preventDefault();
      const i=options.indexOf(document.activeElement as HTMLButtonElement);
      options[(i+dir+options.length)%options.length].focus({preventScroll:true});
    }
  });
  const leave=(e:Event)=>{if(!panel.hidden&&!menu.contains(e.target as Node))close()};
  document.addEventListener('pointerdown',leave,true);
  document.addEventListener('focusin',leave);
  function sync(now:Date){
    const h=now.getHours(),auto=choice==='auto';
    const next=choice==='auto'?periodAt(h):periods.indexOf(choice);
    if(next!==target){
      // 连续点选从当前混色起步，权重始终和为一。
      from.set(f.sun);blending=target!==-1;start=performance.now();target=next;
      stage.dataset.period=periods[next];
      stage.dataset.light='晨昼暮夜'[next];
      face.textContent=names[next];
    }
    f.season=seasonAt(now.getMonth());
    const season='春夏秋冬'[f.season];
    stage.dataset.season=season;
    stage.dataset.clock=auto?'auto':'manual';
    const label=names[next]+' · '+(auto?'跟随当地时间':'手动');
    button.title=label;button.setAttribute('aria-label','切换时段，'+label);
    for(const b of options)b.setAttribute('aria-pressed',String(b===selected()));
    el('season-light').textContent=season+' · '+label+'　'+now.toTimeString().slice(0,5);
    const [ridge,,cloud,glaze]=seasons[f.season];
    const style=document.body.style;
    style.setProperty('--ridge-ink',ridge);
    f.ridge.set(colors(ridge));
    const current=atmospherePlate(next,f.season);
    if(current!==plate){
      // 中途改选时保留眼前混色，旧图的权重也从当前帧继续。
      const veil=Number(surfaces[0].style.getPropertyValue('--veil'));
      previousPlate=plate&&previousPlate&&veil>0&&veil<1
        ? composite(previousPlate,plate,veil)
        : plate||current;
      for(const surface of surfaces){
        surface.style.setProperty('--old-wash',previousPlate.url);
        surface.style.setProperty('--wash',current.url);
      }
      plate=current;
    }
    style.setProperty('--cloud-ink',cloud);
    style.setProperty('--season-ink',glaze);
    step(!blending);
    return auto?h:samples[next];
  }
  function step(still:boolean){
    const u=still?1:ease(0,2000,performance.now()-start);
    for(let i=0;i<4;i++)f.sun[i]=mix(from[i],Number(i===target),u);
    blending=u<1;
    for(const surface of surfaces)surface.style.setProperty('--veil',String(1-u));
    stage.toggleAttribute('data-fading',blending);
    skyColors(f);
    const [dawn,day,dusk,night]=f.sun;
    f.daylight=day;f.twilight=dusk;
    // 一份权重同时驱动 GPU、画布降级层、八境透明染色和下沉河面。
    const style=document.body.style;
    style.setProperty('--dawn',String(dawn));
    style.setProperty('--day',String(day));
    style.setProperty('--dusk',String(dusk));
    style.setProperty('--night',String(night));
  }
  return {sync,step(still:boolean){if(blending)step(still)},hour:(now:Date)=>choice==='auto'?now.getHours():samples[target]};
}
