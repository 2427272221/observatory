import {clamp} from './math';
import {quiet} from './motion';

export function ribbon(dialog:HTMLDialogElement,panel:HTMLElement){
  const rail=panel.querySelector<HTMLElement>('.silk')!;
  const cards=[...rail.querySelectorAll<HTMLAnchorElement>('a')];
  const count=cards.length;
  const status=document.getElementById('silk-position')!;
  const wrap=(n:number)=>((n%count)+count)%count;
  let at=0,goal=0,selected=-1,raf=0,last=0,timer=0;
  let w=0,h=0,stride=1,dragged=false;
  let moving=false;
  const stage=document.getElementById('stage')!;
  const prints=cards.map(c=>c.firstElementChild as HTMLElement);
  // 在空闲时解码左右相邻的原幅，已解码图片随图鉴关闭释放。
  const covers=new Map<string,HTMLImageElement>();
  let warming=0;
  function warm(center:number){
    const order=Array.from({length:Math.min(count,2*Math.ceil(w/stride)+5)},(_,i)=>wrap(center+(i%2?1:-1)*Math.ceil(i/2)));
    const ticket=++warming;
    const keep=new Set(order.map(i=>prints[i].dataset.cover));
    for(const url of covers.keys())if(!keep.has(url))covers.delete(url);
    const decode=async()=>{
      if(ticket!==warming||!dialog.open||panel.hidden)return;
      while(order.length){
        const url=prints[order.shift()!].dataset.cover;
        if(!url||covers.has(url))continue;
        const image=new Image();
        image.decoding='async';image.src=url;
        covers.set(url,image);
        await image.decode().catch(()=>{});
        if(ticket!==warming)return;
        if(typeof requestIdleCallback==='function')requestIdleCallback(decode,{timeout:140});
        else requestAnimationFrame(decode);
        return;
      }
    };
    void decode();
  }
  function motion(on:boolean){
    if(moving===on)return;
    moving=on;rail.classList.toggle('moving',on);
  }
  let grip:{id:number;start:number;x:number;time:number;speed:number}|undefined;

  // 每张卡始终只有一个链接。沿曲线切线转动，两端在视口外交换位置。
  function draw(){
    const nearest=wrap(Math.round(at));
    const reach=w/2+stride*.84;
    const bend=Math.min(h*.32,w*.18),still=quiet();
    for(const [i,card] of cards.entries()){
      const offset=wrap(i-at+count/2)-count/2;
      const x=offset*stride;
      const hidden=Math.abs(x)>reach;
      if(hidden!==card.classList.contains('shelved')){
        card.classList.toggle('shelved',hidden);
        if(hidden){
          card.style.removeProperty('transform');
          prints[i].style.removeProperty('transform');
        }
      }
      if(hidden)continue;
      const t=x/(w/2);
      const y=bend*(.37-t*t);
      const angle=-Math.atan(4*bend*t/w);
      const scale=1-.12*Math.min(1,t*t);
      const print=prints[i];
      if(print.dataset.cover&&!print.style.backgroundImage)print.style.backgroundImage='url('+JSON.stringify(print.dataset.cover)+')';
      card.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%) rotate('+angle+'rad) scale('+scale+')';
      print.style.transform=still?'':'translateX('+(-t*4)+'%)';
    }
    if(nearest!==selected){
      if(selected>=0){
        cards[selected].tabIndex=-1;cards[selected].removeAttribute('data-current');
      }
      selected=nearest;warm(nearest);
      cards[nearest].tabIndex=0;cards[nearest].setAttribute('data-current','');
      status.textContent=String(nearest+1).padStart(2,'0')+' / '+String(count).padStart(2,'0');
      if(rail.contains(document.activeElement)&&!grip)cards[nearest].focus({preventScroll:true});
    }
  }
  function animate(time:number){
    raf=0;
    if(!dialog.open||panel.hidden)return;
    const dt=clamp(time-last,1,64);last=time;
    at=quiet()||grip?goal:at+(goal-at)*(1-Math.exp(-dt/115));
    if(Math.abs(goal-at)<.001)at=goal;
    draw();
    if(at!==goal)raf=requestAnimationFrame(animate);
    else if(!grip&&!timer)motion(false);
  }
  function seek(n:number){
    goal=n;motion(!quiet());
    if(!raf){last=performance.now();raf=requestAnimationFrame(animate)}
  }
  function measure(){
    if(!count||panel.hidden||!dialog.open)return;
    if(!dialog.hasAttribute('data-ribbon')){
      dialog.setAttribute('data-ribbon','');stage.setAttribute('data-gallery','');
    }
    w=rail.clientWidth;h=rail.clientHeight;
    const width=Math.min(300,w*.57,Math.max(125,h*.54));
    stride=width*1.055;
    rail.style.setProperty('--silk-width',width+'px');
    draw();if(!covers.size)warm(selected);
  }
  function close(){
    cancelAnimationFrame(raf);clearTimeout(timer);
    warming++;covers.clear();motion(false);timer=0;
    dialog.removeAttribute('data-ribbon');stage.removeAttribute('data-gallery');
    grip=undefined;raf=0;rail.classList.remove('held');
    at=goal=wrap(Math.round(at));
  }
  new ResizeObserver(measure).observe(rail);
  dialog.addEventListener('close',close);
  const step=(n:number)=>seek(Math.round(goal)+n);
  document.getElementById('silk-prev')!.onclick=()=>step(-1);
  document.getElementById('silk-next')!.onclick=()=>step(1);
  dialog.addEventListener('keydown',e=>{
    if(panel.hidden||!count||e.ctrlKey||e.metaKey||e.altKey)return;
    if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
      e.preventDefault();
      if(e.key==='Home'||e.key==='End')seek(Math.round(goal)-wrap(Math.round(goal))+(e.key==='Home'?0:count-1));
      else step(e.key==='ArrowLeft'?-1:1);
    }
  });
  rail.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey||!count||grip)return;
    e.preventDefault();
    const delta=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*(e.deltaMode===1?16:e.deltaMode===2?w:1);
    clearTimeout(timer);timer=0;
    if(quiet()){step(Math.sign(delta));return}
    seek(goal+clamp(delta/Math.max(120,stride*.72),-2,2));
    timer=window.setTimeout(()=>{timer=0;seek(Math.round(goal))},160);
  },{passive:false});
  rail.onpointerdown=e=>{
    if(e.button||grip||!count)return;
    clearTimeout(timer);timer=0;dragged=false;goal=at;
    grip={id:e.pointerId,start:e.clientX,x:e.clientX,time:e.timeStamp,speed:0};
  };
  rail.onpointermove=e=>{
    if(grip?.id!==e.pointerId)return;
    if(!dragged){
      if(Math.abs(e.clientX-grip.start)<5)return;
      rail.setPointerCapture(e.pointerId);dragged=true;rail.classList.add('held');
    }
    const dx=(grip.x-e.clientX)/stride;
    grip.speed=.6*grip.speed+.4*dx/Math.max(e.timeStamp-grip.time,10);
    grip.x=e.clientX;grip.time=e.timeStamp;
    seek(goal+dx);
  };
  function release(e:PointerEvent){
    if(grip?.id!==e.pointerId)return;
    const extra=quiet()||e.timeStamp-grip.time>80?0:clamp(grip.speed*155,-3,3);
    grip=undefined;rail.classList.remove('held');
    seek(Math.round(goal+extra));
  }
  rail.onpointerup=rail.onpointercancel=release;
  // 触屏会先把指针隐式交给卡片，转交给轨道时，旧节点的失捕事件也会冒泡。
  rail.onlostpointercapture=e=>{if(e.target===rail)release(e)};
  rail.onpointerleave=e=>{if(!dragged)release(e)};
  rail.addEventListener('click',e=>{if(dragged&&e.detail)e.preventDefault()},true);
  return {measure,close};
}
