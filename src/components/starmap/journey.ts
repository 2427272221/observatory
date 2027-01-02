import {clamp,mix,smooth} from './math';
import {decode} from './decode';
import {patterns} from './catalog';
import {lettering,quiet} from './motion';

const get=(id:string)=>document.getElementById(id)!;
const last=patterns.length+3;
type Guide={
  start:()=>void;
  finish:()=>void;
  name:(i:number)=>string;
  poem:(i:number)=>string;
};

// 连续里程从 0 到 11。滚轮、拖行和键盘共用目标里程，反向时不需要等待任何转场。
export function journey(guide:Guide){
  const root=get('journey') as HTMLDialogElement;
  const stage=get('stage'),track=get('tour-rail'),line=track.querySelector('i')!;
  const stars=[...track.querySelectorAll('button')];
  const layer=root.querySelector<HTMLElement>('.travel-layer')!;
  const town=root.querySelector<HTMLElement>('.travel-town')!;
  const gate=root.querySelector<HTMLElement>('.travel-gate')!;
  const mist=root.querySelector<HTMLElement>('.travel-mist')!;
  const panel=root.querySelector<HTMLElement>('.tour-panel')!;
  const prev=get('tour-prev') as HTMLButtonElement,next=get('tour-next') as HTMLButtonElement;
  // 预烘发光轮廓，按最大缩放与设备像素比留足像素。停靠后仍显示原始矢量。
  const vector=gate.querySelector('svg')!;
  let version=0;
  async function prepareGate(){
    const ticket=++version;
    gate.querySelector('canvas')?.remove();
    if(!root.open||quiet())return;
    const width=Math.min(innerWidth*.72,innerHeight*.64);
    const ratio=devicePixelRatio*1.6;
    const copy=vector.cloneNode(true) as SVGSVGElement;
    copy.setAttribute('width',String(width*ratio));
    copy.setAttribute('height',String(width*1.05*ratio));
    copy.setAttribute('color','#ffdf9a');
    const img=new Image();
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(copy));
    try{
      await img.decode();
      if(ticket!==version||!root.open)return;
      const pad=Math.ceil(20*ratio);
      const print=document.createElement('canvas');
      print.width=img.naturalWidth+2*pad;print.height=img.naturalHeight+2*pad;
      print.style.width=print.width/ratio+'px';
      const ctx=print.getContext('2d',{willReadFrequently:true})!;
      ctx.shadowBlur=12*ratio;ctx.shadowColor='#ffaf45';
      ctx.drawImage(img,pad,pad);
      gate.append(print);
    }catch{/* 解码或分配失败时使用原矢量与阴影。 */}
  }
  window.addEventListener('resize',prepareGate);
  let auto=false,pan=0;
  const head=root.querySelector<HTMLElement>('.veil-head span')!;
  let goal=0,at=0,before=-1,chapter=-1,snap=0;
  let drag:{id:number;x:number;y:number;from:number}|undefined;
  const seek=(v:number)=>{goal=clamp(v,0,last)};
  const step=(n:number)=>{clearTimeout(snap);seek(Math.round(goal)+n)};
  function close(){
    if(!root.open)return;
    clearTimeout(snap);snap=0;drag=undefined;
    delete stage.dataset.tour;delete stage.dataset.voyaging;delete stage.dataset.travelling;
    version++;gate.querySelector('canvas')?.remove();
    guide.finish();auto=false;delete root.dataset.auto;
    head.textContent='观星台　·　长卷巡游';
    root.close();
    get('start-tour').focus({preventScroll:true});
  }
  function start(){
    if(root.open)return;
    guide.start();
    at=goal=auto?2:0;pan=0;before=chapter=-1;
    stage.dataset.tour='';
    root.querySelector<HTMLElement>('.tour-controls')!.inert=auto;
    root.showModal();update(0);if(!auto)void prepareGate();
  }
  get('start-tour').onclick=start;get('stop-tour').onclick=close;
  prev.onclick=()=>step(-1);next.onclick=()=>goal===last&&at===last?close():step(1);
  stars.forEach((star,i)=>star.onclick=()=>{clearTimeout(snap);seek(i)});
  root.oncancel=e=>{e.preventDefault();close()};
  root.onkeydown=e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.key==='Home'||e.key==='End'){
      e.preventDefault();step(e.key==='Home'?-last:last);
    }else if(['ArrowLeft','ArrowUp','PageUp','ArrowDown','ArrowRight','PageDown'].includes(e.key)){
      e.preventDefault();step(['ArrowLeft','ArrowUp','PageUp'].includes(e.key)?-1:1);
    }
  };
  root.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey||!e.deltaY)return;
    e.preventDefault();
    if(quiet()){
      if(!snap)step(Math.sign(e.deltaY));
      clearTimeout(snap);snap=window.setTimeout(()=>snap=0,150);
      return;
    }
    const d=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
    seek(goal+clamp(d/Math.max(440,innerHeight*.75),-1,1));
    clearTimeout(snap);
    // 连续滚动可在两章之间停留。短滚轮行程也能翻章，不把小步滚动吸回原处。
    snap=window.setTimeout(()=>{
      snap=0;
      const nearest=Math.round(goal);
      seek(Math.abs(goal-nearest)<.075?nearest:d>0?Math.ceil(goal):Math.floor(goal));
    },340);
  },{passive:false});
  root.onpointerdown=e=>{
    if(e.button||drag||(e.target as Element).closest('button'))return;
    clearTimeout(snap);snap=0;
    root.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,from:at};
  };
  const distance=(e:PointerEvent)=>{
    const dx=drag!.x-e.clientX,dy=drag!.y-e.clientY;
    return Math.abs(dx)>Math.abs(dy)?dx:dy;
  };
  root.onpointermove=e=>{
    if(drag?.id===e.pointerId&&!quiet())seek(drag.from+distance(e)/Math.max(190,innerHeight*.46));
  };
  root.onpointercancel=root.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    const d=distance(e);
    if(e.type==='pointerup'&&Math.abs(d)>40&&(quiet()||Math.abs(goal-drag.from)<.5))seek(Math.round(drag.from)+Math.sign(d));
    else seek(Math.round(goal));
    drag=undefined;
  };

  function update(dt:number){
    const still=quiet();
    if(auto)at=goal;
    else if(still)at=goal=Math.round(goal);
    // 远距离选章限制速度，真实依次经过中间场景。滚动只更新目标，不在事件内绘制。
    else at+=clamp((goal-at)*(1-Math.exp(-dt*6.4)),-dt*1.62,dt*1.62);
    if(Math.abs(goal-at)<.002)at=goal;
    if(before===at)return at;
    before=at;
    const current=Math.round(at),offset=at-current;
    const isTown=current===1,isGate=current===last-1;
    if(chapter!==current){
      chapter=current;
      const world=current-2;
      const [title,verse]=current===0?['星图','从一颗星出发']:isTown?['小镇','渡过云河，看万家灯火']:
        isGate?['驿站','星门之外，还有两处灯火']:current===last?['回星图','走过八境，星光仍在']:
        [guide.name(world),guide.poem(world)];
      panel.lang=stage.hasAttribute('data-english')&&world>=0&&world<patterns.length?'en':'zh-CN';
      const page=auto?world+1:current+1;
      get('tour-folio').textContent=String(page).padStart(2,'0')+'  /  '+(auto?'08':String(last+1))+'　·　'+get('term').textContent;
      lettering(get('tour-title'),title);
      // 快速跨章时题名尚在裁切区，不启动看不见的解码。选中目的地与电台逐境解码。
      if(world>=0&&world<patterns.length&&(auto||Math.abs(goal-current)<.5))decode(get('tour-title'));
      lettering(get('tour-line'),verse,true);
      get('tour-hint').textContent=auto?'自动巡游 · 任意操作退出':current===last?'巡游终章 · 退出回到星图':still?'点选星轨或方向键跳转章节':'滚轮或滑动前行 · 点星选章';
      prev.disabled=current===0;
      stars.forEach((s,i)=>{
        if(i===current)s.setAttribute('aria-current','step');else s.removeAttribute('aria-current');
        s.classList.toggle('past',i<current);
      });
      root.dataset.chapter=String(current);
    }
    const end=at===last;
    if(next.textContent!==(end?'✓':'→')){
      next.textContent=end?'✓':'→';next.setAttribute('aria-label',end?'结束巡游':'下一章');
    }
    line.style.transform='scaleX('+(auto?(at-2)/(patterns.length-1):at/last)+')';
    const cut=100*smooth(.12,.47,Math.abs(offset));
    panel.style.clipPath=offset<0?'inset(0 '+cut+'% 0 0)':'inset(0 0 0 '+cut+'%)';
    stage.toggleAttribute('data-voyaging',at>.1&&at<last-.1);
    if(layer.hidden===(isTown||isGate))layer.hidden=!(isTown||isGate);
    if(!layer.hidden){
      const reveal=1-smooth(.12,.5,Math.abs(offset));
      layer.style.clipPath='ellipse('+reveal*85+'% '+reveal*92+'% at 50% 54%)';
      layer.style.opacity=String(1-smooth(.26,.5,Math.abs(offset)));
      if(gate.hidden===isGate)gate.hidden=!isGate;
      town.style.transform='translate3d('+offset*11+'%,'+(-offset*6)+'%,0) scale('+(1.15+offset*.28)+')';
      town.style.opacity=isGate?'.28':'1';
      gate.style.transform='scale('+mix(.62,1.8,offset+.32)+')';
      mist.style.transform='translate3d('+(offset*-38)+'%,'+offset*26+'%,0)';
    }
    return at;
  }
  return {start,update,close,
    automatic(){
      auto=true;root.dataset.auto='';head.textContent='守夜人电台　·　八境巡游';start();
    },
    glide(position:number,time:number){goal=position+2;pan=time},
    get auto(){return auto},get pan(){return pan},
    get moving(){return auto||at!==goal||!Number.isInteger(at)},get active(){return root.open}};
}
