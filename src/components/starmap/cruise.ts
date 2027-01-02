import {patterns} from './catalog';
import {smooth} from './math';
import {quiet} from './motion';
import type {Soundscape} from './soundscape';
import type {journey} from './journey';

const get=(id:string)=>document.getElementById(id)!;

// 一境六秒。相机在前半段沿画面缓移，后半段越过境界，声景与相机共用同一浮点位置。
export function cruise(sound:Soundscape,tour:ReturnType<typeof journey>,restore:()=>string|null){
  const button=get('auto-tour'),radio=get('radio-play'),stage=get('stage');
  const onAir=()=>radio.getAttribute('aria-pressed')==='true';
  let active=false,screen=false,keepSound=false,keepRadio=false;
  let start=0,mixed=-1,part=-1;
  let cancelling=false;
  function stop(){
    if(!active)return;
    active=false;
    if(screen)tour.close();
    screen=false;
    if(!keepRadio&&onAir())radio.click();
    sound.finishMix(restore());
    if(!keepSound&&sound.on)void sound.toggle();
    delete stage.dataset.cruise;
    button.setAttribute('aria-pressed','false');
    button.focus({preventScroll:true});
  }
  button.onclick=()=>{
    if(cancelling){cancelling=false;return}
    if(active){stop();return}
    active=true;keepRadio=onAir();keepSound=sound.on;
    screen=!quiet();start=performance.now();part=mixed=-1;
    if(!keepRadio)radio.click();
    if(screen)tour.automatic();
    button.setAttribute('aria-pressed','true');
    advance(start);
  };
  function advance(now:number){
    if(!active)return;
    if(!onAir()||!sound.on||screen&&quiet()){stop();return}
    // 用实际经过的时间采样，某帧过慢时镜头与混音仍在同一站。
    const t=Math.max(0,now-start)/6000;
    if(t>=patterns.length){stop();return}
    const i=Math.floor(t),fraction=t-i;
    const pos=Math.min(patterns.length-1,i+smooth(.46,1,fraction));
    if(screen)tour.glide(pos,t);
    if(Math.round(pos)!==part){part=Math.round(pos);stage.dataset.cruise=patterns[part].id}
    if(Math.abs(mixed-pos)>.006||Number.isInteger(pos)&&mixed!==pos){
      mixed=pos;
      const a=Math.floor(pos),b=Math.ceil(pos);
      sound.blend(patterns[a].id,patterns[b].id,pos-a);
    }
  }
  // 监听捕获阶段，先退出再交回原手势。触屏产生的合成 click 不会再次开启。
  for(const name of ['pointerdown','pointermove','wheel','keydown','touchstart','click','contextmenu']){
    window.addEventListener(name,e=>{
      if(name==='pointerdown'||name==='keydown')cancelling=false;
      if(!active||!e.isTrusted)return;
      if(e instanceof PointerEvent&&name==='pointermove'&&!e.movementX&&!e.movementY&&!e.buttons)return;
      if(name==='pointerdown'&&button.contains(e.target as Node))cancelling=true;
      stop();e.stopImmediatePropagation();if(e.cancelable)e.preventDefault();
    },{capture:true,passive:false});
  }
  for(const name of ['pagehide','blur'])window.addEventListener(name,stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',stop);
  return {advance,stop,get active(){return active}};
}
