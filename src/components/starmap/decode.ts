import {lodges} from './catalog';
import {quiet} from './motion';

const jobs=new Map<HTMLElement,()=>void>();
// 真字始终占位并供复制和读屏。把字池片段一次排好，逐格平移，不在每次换字时重排整页。
export function decode(node:HTMLElement){
  jobs.get(node)?.();
  if(quiet()||!node.textContent)return;
  const fixed=[...node.querySelectorAll<HTMLElement>('.brush-letter,:scope > i')];
  const chars=fixed.length?fixed:Array.from(node.textContent,ch=>{
    const glyph=document.createElement('i');glyph.textContent=ch;return glyph;
  });
  if(!fixed.length)node.replaceChildren(...chars);
  const seed=Math.floor(Math.random()*lodges.length);
  const overlays=chars.map((glyph,i)=>{
    const ink=document.createElement('i');ink.setAttribute('aria-hidden','true');
    ink.className='cipher';
    ink.dataset.code=Array.from({length:4},(_,k)=>lodges[(seed+i*11+k*5)%lodges.length]).join('');
    ink.style.setProperty('--resolve',(188+i*Math.min(115,245/chars.length))+'ms');
    glyph.classList.add('decoding');glyph.append(ink);
    ink.addEventListener('animationend',()=>show(i),{once:true});
    return ink;
  });
  function show(i:number){
    const ink=overlays[i];
    if(!ink.parentNode)return;
    ink.remove();chars[i].classList.remove('decoding');
  }
  function finish(){
    clearTimeout(timer);jobs.delete(node);overlays.forEach((_,i)=>show(i));
  }
  const timer=window.setTimeout(finish,478);
  jobs.set(node,finish);
}
export function decoder(){
  for(const label of document.querySelectorAll<HTMLElement>('.label,#detail-name,.folio-label,#tour-title')){
    label.addEventListener('pointerenter',e=>{
      if(e.pointerType==='mouse')decode(label.matches('.label')?label.firstElementChild as HTMLElement:label);
    });
  }
  const clear=()=>{for(const cancel of jobs.values())cancel()};
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',clear);
  document.getElementById('pause')!.addEventListener('click',clear);
}
