import {clamp,smooth} from './math';

// 文档本身负责滚动、锚点和触屏惯性。仅在两屏之间按实际滚动位置移动雾层。
export function descent(stage:HTMLElement,motion:MediaQueryList,paused:()=>boolean){
  const mist=document.getElementById('cloud-crossing')!;
  const town=document.getElementById('town-scene')!;
  const field=document.getElementById('field')!;
  const veil=Array.from(mist.children) as HTMLElement[];
  let raf=0;
  function draw(){
    raf=0;
    const t=clamp(scrollY/stage.clientHeight);
    const still=motion.matches||paused()||t===0||t===1;
    stage.toggleAttribute('data-submerged',t===1);
    mist.hidden=still;
    field.style.transform=still?'':'translate3d(0,'+t*49+'%,0) scale('+(1+.31*t)+')';
    town.style.transform=still?'':'translate3d(0,'+(-24*(1-t))+'%,0) scale('+(1+.18*(1-t))+')';
    if(still)return;
    mist.style.opacity=String(smooth(.015,.42,t)*(1-smooth(.58,.99,t)));
    veil[0].style.transform='translate3d('+(-18*t)+'%,'+(25-56*t)+'%,0) scale('+(1+t)+')';
    veil[1].style.transform='translate3d('+(18*t)+'%,'+(53-95*t)+'%,0) scale('+(1.35+t)+')';
  }
  function request(){if(!raf)raf=requestAnimationFrame(draw)}
  window.addEventListener('scroll',request,{passive:true});
  window.addEventListener('resize',request);
  motion.addEventListener('change',request);
  document.getElementById('pause')!.addEventListener('click',request);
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
