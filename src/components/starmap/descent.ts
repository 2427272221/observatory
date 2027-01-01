import {clamp,ease} from './math';

// 文档本身负责滚动、锚点和触屏惯性。仅在两屏之间按实际滚动位置移动雾层。
export function descent(stage:HTMLElement,motion:MediaQueryList,paused:()=>boolean){
  const mist=document.getElementById('cloud-crossing')!;
  const town=document.getElementById('town-scene')!;
  const field=document.getElementById('field')!;
  const veil=Array.from(mist.children) as HTMLElement[];
  let raf=0;
  function draw(){
    raf=0;
    const t=ease(0,1,scrollY/stage.clientHeight);
    const still=motion.matches||paused()||t===0||t===1;
    stage.toggleAttribute('data-submerged',t===1);
    stage.toggleAttribute('data-crossing',!still);
    mist.hidden=still;
    field.style.transform=motion.matches||paused()||t===0||t===1?'':'translate3d(0,'+t*49+'%,0) scale('+(1+.31*t)+')';
    town.style.transform=motion.matches||paused()||t===0||t===1?'':'translate3d(0,'+(-24*(1-t))+'%,0) scale('+(1+.18*(1-t))+')';
    if(still)return;
    mist.style.opacity=String(ease(0,.5,t)*(1-ease(.5,1,t)));
    veil[0].style.transform='translate3d('+(-18*t)+'%,'+(25-56*t)+'%,0) scale('+(1+t)+')';
    veil[1].style.transform='translate3d('+(18*t)+'%,'+(53-95*t)+'%,0) scale('+(1.35+t)+')';
  }
  function request(){if(!raf)raf=requestAnimationFrame(draw)}
  window.addEventListener('scroll',request,{passive:true});
  window.addEventListener('resize',request);
  motion.addEventListener('change',request);
  document.getElementById('pause')!.addEventListener('click',request);
  // 只接管两处跨屏锚点。反向点击、滚轮或手势均从眼前位置接手。
  let flight=0;
  function interrupt(){cancelAnimationFrame(flight);flight=0}
  function cross(e:MouseEvent){
    if(e.button||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
    e.preventDefault();interrupt();
    const anchor=e.currentTarget as HTMLAnchorElement;
    const target=document.querySelector<HTMLElement>(anchor.hash)!;
    const from=scrollY,to=target.offsetTop,start=performance.now();
    history.replaceState(history.state,'',anchor.hash);
    function tick(now:number){
      const t=motion.matches||paused()?1:clamp((now-start)/1680);
      window.scrollTo(0,from+(to-from)*ease(0,1,t));
      if(t<1)flight=requestAnimationFrame(tick);
      else {flight=0;target.focus({preventScroll:true})}
    }
    tick(start);
  }
  for(const name of ['wheel','pointerdown','keydown','resize'])window.addEventListener(name,interrupt,{passive:true});
  document.querySelector<HTMLAnchorElement>('#guide')!.onclick=cross;
  document.querySelector<HTMLAnchorElement>('.to-map')!.addEventListener('click',cross);
  draw();

  // 河畔一次显示六盏，更多文章分批点亮。所有链接同时保留在普通目录里。
  const pages=Array.from(town.querySelectorAll<HTMLElement>('.fire-group'));
  if(pages.length>1){
    let index=0;
    function turn(delta:number){
      pages[index].hidden=true;
      index=(index+delta+pages.length)%pages.length;
      pages[index].hidden=false;
      document.getElementById('town-page')!.textContent=(index+1)+' / '+pages.length;
    }
    document.getElementById('town-prev')!.onclick=()=>turn(-1);
    document.getElementById('town-next')!.onclick=()=>turn(1);
    document.getElementById('town-controls')!.hidden=false;
  }
}
