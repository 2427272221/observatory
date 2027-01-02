import {quiet} from './motion';

// 一条计时链同时服务小镇与星图。只有停止输入满三秒后才读取可见区域。
export function stillNight(available:()=>boolean,stamp:()=>void){
  const stage=document.getElementById('stage')!,town=document.getElementById('town-scene')!;
  const scene=document.createElement('div');
  scene.id='still-night';scene.setAttribute('aria-hidden','true');
  scene.innerHTML=`
    <svg class="wander-star" viewBox="0 0 148 54">
      <defs><linearGradient id="meteor-ink"><stop stop-color="#ffe093"/><stop offset="1" stop-color="#bcdffe" stop-opacity="0"/></linearGradient></defs>
      <path d="M10 42Q62 18 146 1Q77 19 10 44Z" fill="url(#meteor-ink)"/>
      <path d="M10 34Q11 42 21 42Q11 43 10 52Q9 43 0 42Q9 41 10 34" fill="#fff5cf"/>
    </svg>
    <svg class="roof-cat" viewBox="0 0 86 62" fill="#08121e" stroke="#eac890" stroke-width="1.2">
      <path d="M3 53Q30 49 74 54L82 58H3" stroke="none"/>
      <path d="M30 52Q8 60 12 42Q14 36 9 35Q3 33 5 44Q7 64 38 55M26 53Q22 43 33 34L43 26Q37 19 40 4L48 11Q54 8 59 10L68 2L66 20Q65 27 59 30L60 52Q66 58 56 55L52 43L50 54H26Z"/>
      <path d="m44 18 5 2m9 0 5-3" stroke="#ffd868" stroke-width="2"/>
      <path d="M42 30Q50 34 59 30" fill="none" stroke="#c5593e" stroke-width="3"/><circle cx="53" cy="34" r="2" fill="#ffcf6f"/>
    </svg>
    <svg class="quiet-lamp" viewBox="0 0 58 110" stroke="#ffce75" fill="none" stroke-width="1.4">
      <path d="M29 1V25M12 27H46M12 72H46M29 73V99M24 83V104M34 83V104"/>
      <rect x="5" y="27" width="48" height="45" rx="18" fill="#bd4835"/>
      <ellipse cx="29" cy="49" rx="14" ry="22" fill="#f38e44"/><ellipse cx="29" cy="49" rx="5" ry="22" fill="#ffe1a1"/>
    </svg>
    <svg class="quiet-keeper" viewBox="0 0 110 90" stroke="#f5ce86" fill="#09172a" stroke-width="1.3">
      <path d="M1 79Q45 69 106 80L109 90H1" stroke="none"/>
      <path d="M24 77Q36 55 39 31H56L69 76Q47 82 24 77Z"/>
      <path d="M38 21Q37 38 51 37L58 24M21 26Q37 17 45 6Q55 16 70 22Z" fill="#796044"/>
      <path d="M51 43L67 51L72 42L57 36M70 42L98 32M82 39V50M82 70V77"/>
      <rect x="76" y="50" width="12" height="19" rx="5" fill="#ffb05a"/>
      <path d="M40 41L37 66M29 59L58 70" stroke-opacity=".45"/>
    </svg>`;
  let timer=0,part=0,pressed=new Set<number>();
  function reveal(){
    if(document.hidden||pressed.size||!available())return;
    if(!part){
      const r=town.getBoundingClientRect();
      if(r.top<=innerHeight*.4&&r.bottom>=innerHeight*.6)town.append(scene);
      else if(scrollY<stage.clientHeight*.32&&!stage.dataset.world)stage.querySelector('#field')!.append(scene);
      else return;
    }
    part=quiet()?4:part+1;
    scene.dataset.step=String(part);
    if(part<4)timer=window.setTimeout(reveal,720);
    else stamp();
  }
  function reset(){
    clearTimeout(timer);
    if(part){scene.remove();part=0}
    if(!document.hidden&&!pressed.size)timer=window.setTimeout(reveal,3000);
  }
  for(const name of ['pointermove','wheel','scroll','keydown','focusin','resize','visibilitychange','pageshow','click'])
    window.addEventListener(name,reset,{capture:true,passive:true});
  window.addEventListener('pointerdown',e=>{pressed.add(e.pointerId);reset()},true);
  for(const name of ['pointerup','pointercancel'] as const)
    window.addEventListener(name,e=>{pressed.delete(e.pointerId);reset()},true);
  window.addEventListener('blur',()=>{pressed.clear();reset()});
  const dialogs=new MutationObserver(reset);
  for(const dialog of document.querySelectorAll('dialog'))dialogs.observe(dialog,{attributes:true,attributeFilter:['open']});
  return reset;
}
