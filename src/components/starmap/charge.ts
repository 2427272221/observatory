import {clamp,duration,smooth,type Frame} from './math';
import {quiet} from './motion';
import type {Soundscape} from './soundscape';

// 长按只借用原有指针流。位移、双指或失焦时把手势交还给星图。
export function charge(f:Frame,sound:Soundscape,available:()=>boolean,say:(text:string,caption:string)=>void,dirty:()=>void){
  const stage=document.getElementById('stage')!,home=document.getElementById('home')!;
  const wave=document.createElement('div');
  wave.id='echo';wave.hidden=true;wave.setAttribute('aria-hidden','true');
  wave.append(document.createElement('i'),document.createElement('i'));
  document.getElementById('field')!.append(wave);
  let pointer=-1,x=0,y=0,timer=0,start=0,burst=0,block=false;
  const ready=()=>available()&&f.intro===duration&&!scrollY;
  function reset(){
    clearTimeout(timer);pointer=-1;
    if(start)sound.release();
    if(f.gather||f.flare)dirty();
    start=burst=f.gather=f.flare=f.streak=0;
    wave.hidden=true;delete stage.dataset.charge;
  }
  function begin(id:number,u=0,v=0){
    if(pointer!==-1){reset();return}
    if(!ready())return;
    x=u;y=v;pointer=id;
    timer=window.setTimeout(()=>{
      if(!ready()){reset();return}
      start=performance.now();burst=f.flare=f.streak=0;wave.hidden=true;
      if(!quiet()){
        stage.dataset.charge='gather';sound.rise();
      }
    },460);
  }
  function release(){
    clearTimeout(timer);pointer=-1;
    if(!start)return;
    if(!ready()){reset();return}
    sound.release();block=true;
    start=f.gather=0;
    f.flare=1;burst=performance.now();
    stage.dataset.charge=quiet()?'lit':'burst';
    if(!quiet()){
      wave.style.left=f.cx+'px';wave.style.top=f.cy+'px';wave.hidden=false;
      sound.chime();
    }
    say('你听，连最暗的星也回了一声。','星潮');
    dirty();
  }
  document.addEventListener('pointerdown',e=>{
    block=false;
    if(pointer!==-1){reset();return}
    if(e.button||!e.isPrimary)return;
    const hit=e.target as Element;
    const u=e.clientX,v=e.clientY+scrollY;
    if(hit.closest('#home')){
      home.setPointerCapture(e.pointerId);begin(e.pointerId,u,v);
    }else if(hit.closest('#field,.label')&&Math.hypot(u-f.cx,v-f.cy)<=f.focal*.43*f.zoom+14)begin(e.pointerId,u,v);
  },true);
  document.addEventListener('pointermove',e=>{
    if(pointer===e.pointerId&&Math.hypot(x-e.clientX,y-e.clientY-scrollY)>5)reset();
  },true);
  document.addEventListener('pointerup',e=>{if(pointer===e.pointerId)release()},true);
  for(const type of ['pointercancel','lostpointercapture'] as const)
    document.addEventListener(type,e=>{if(e.pointerId===pointer)reset()},true);
  stage.addEventListener('contextmenu',e=>{if(pointer!==-1)e.preventDefault()});
  stage.addEventListener('click',e=>{
    if(block&&(e.target as Element).closest('#home,.label,#field')){block=false;e.preventDefault();e.stopImmediatePropagation()}
  },true);
  home.addEventListener('keydown',e=>{
    if(e.key!==' ')return;
    e.preventDefault();
    if(!e.repeat){block=false;begin(-2)}
  });
  home.addEventListener('keyup',e=>{
    if(e.key!==' '||pointer!==-2)return;
    e.preventDefault();const held=start;release();block=false;if(!held)home.click();
  });
  for(const name of ['blur','pagehide','resize','scroll','wheel','visibilitychange','keydown']){
    window.addEventListener(name,e=>{
      // 星图从按钮接过鼠标时，按钮自身的 blur 也会经过 window 捕获阶段。
      if(e.type==='blur'&&e.target!==window&&pointer!==-2)return;
      if(pointer!==-1&&!(e instanceof KeyboardEvent&&e.key===' '&&pointer===-2))reset();
    },true);
  }
  return {
    reset,get consumed(){return block},
    tick(now:number,dt:number){
      if(!start&&!burst)return;
      if(!ready()){reset();dirty();return}
      if(start){
        if(quiet()){sound.release();wave.hidden=true;f.gather=0;return}
        f.gather=clamp((now-start)/1650);
        f.momentum+=dt*(8+84*f.gather*f.gather);
      }else{
        const t=(now-burst)/1000;
        f.streak=quiet()?0:1-smooth(.18,1.06,t);
        f.flare=quiet()?1:1-smooth(1.3,4.5,t);
        if(quiet()||t>1.52){wave.hidden=true;if(stage.dataset.charge!=='lit')stage.dataset.charge='lit'}
        if(t>4.5){reset();dirty()}
      }
    }
  };
}
