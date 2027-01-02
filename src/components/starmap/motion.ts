const motion=matchMedia('(prefers-reduced-motion: reduce)');
export const quiet=()=>motion.matches||document.getElementById('pause')?.hasAttribute('data-paused')===true;

// 每次让出主线程后只做一份底片或一组笔画。返回的清理函数也能取消排队中的回调。
export function idleSteps(step:()=>boolean,timeout=160){
  let raf=0,idle=0;
  function run(){
    if(step())raf=requestAnimationFrame(schedule);
  }
  function schedule(){
    if(typeof requestIdleCallback==='function')idle=requestIdleCallback(run,{timeout});
    else run();
  }
  schedule();
  return ()=>{
    cancelAnimationFrame(raf);
    if(idle)cancelIdleCallback(idle);
  };
}

const letteringNow=new Set<HTMLElement>();
export const writing=()=>letteringNow.size>0;

// 保持原有文字和阅读顺序。英文按词分行，词内的字母单独着墨。
export function lettering(node:HTMLElement,text:string,poem=false,still=quiet()){
  if(still||!text){node.textContent=text;return}
  const piece=document.createDocumentFragment();
  let order=0;
  for(const part of text.split(/(\s+)/)){
    if(!part)continue;
    if(!part.trim()){piece.append(part);continue}
    const word=document.createElement('span');
    if(/[a-z]/i.test(part))word.className='ink-word';
    for(const ch of part){
      const glyph=document.createElement('span');
      glyph.className=poem?'poem-letter':'brush-letter';
      glyph.textContent=ch;
      glyph.style.animationDelay=(poem?90:0)+order++*Math.min(poem?47:95,410/text.length)+'ms';
      word.append(glyph);
    }
    piece.append(word);
  }
  node.replaceChildren(piece);
  if(order){
    const end=node.querySelectorAll<HTMLElement>('.brush-letter,.poem-letter')[order-1];
    const stage=document.getElementById('stage')!;
    letteringNow.add(end);stage.setAttribute('data-writing','');
    const finish=()=>{
      if(!letteringNow.delete(end))return;
      if(!writing())stage.removeAttribute('data-writing');
    };
    end.addEventListener('animationend',finish,{once:true});
    end.addEventListener('animationcancel',finish,{once:true});
    // 切章或立即折返可能在启动动画之前移除字形，此时浏览器不会派发取消事件。
    window.setTimeout(finish,1100);
  }
}

// 只平滑未被内层消费的纵向滚轮。文档仍是惟一滚动容器，手势和浏览器定位随时接管。
export function ordinaryMotion(){
  let target=0,previous=0,frame=0,lastY=0;
  function stop(){cancelAnimationFrame(frame);frame=0}
  function advance(time:number){
    frame=0;
    if(quiet()||document.querySelector('dialog[open]')||Math.abs(scrollY-lastY)>1)return;
    const fraction=1-Math.exp(-Math.max(1,time-previous)/104);
    previous=time;
    const d=target-scrollY;
    const next=Math.abs(d)<1.1?target:scrollY+Math.sign(d)*Math.max(1,Math.abs(d)*fraction);
    scrollTo({top:next,behavior:'instant'});
    lastY=scrollY;
    if(Math.abs(lastY-target)>.6)frame=requestAnimationFrame(advance);
  }
  window.addEventListener('wheel',event=>{
    if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||!event.cancelable||
       quiet()||Math.abs(event.deltaY)<=Math.abs(event.deltaX)||document.querySelector('dialog[open],#stage[data-stitch]'))return;
    if((event.target as Element).closest?.('textarea,select,pre,[contenteditable]'))return;
    const limit=document.documentElement.scrollHeight-innerHeight;
    if(limit<=0)return;
    event.preventDefault();
    const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?innerHeight:1);
    target=Math.round(Math.max(0,Math.min(limit,(frame?target:scrollY)+delta)));
    if(!frame){
      lastY=scrollY;previous=performance.now();
      frame=requestAnimationFrame(advance);
    }
  },{passive:false});
  for(const name of ['pointerdown','touchstart','keydown','resize','hashchange','pagehide','focusin'])window.addEventListener(name,stop,{passive:true});

  // 按钮的内层图标向光标靠拢，不让命中框随指针抖动。
  let magnet:HTMLElement|null=null;
  function release(){magnet?.style.removeProperty('translate');magnet=null}
  document.addEventListener('pointerover',event=>{
    if(event.pointerType!=='mouse'||quiet())return;
    const button=(event.target as Element).closest<HTMLElement>('.wander,.tools button,.actions button,.portal,.veil-head button,#return');
    const icon=button?.querySelector<HTMLElement>('svg');
    if(!button||!icon||icon===magnet)return;
    release();magnet=icon;
    const follow=(e:PointerEvent)=>{
      if(quiet()){release();return}
      const rect=button.getBoundingClientRect();
      icon.style.translate=(e.clientX-rect.x-rect.width/2)*.13+'px '+(e.clientY-rect.y-rect.height/2)*.13+'px';
    };
    button.addEventListener('pointermove',follow);
    button.addEventListener('pointerleave',()=>{
      button.removeEventListener('pointermove',follow);
      if(magnet===icon)release();
    },{once:true});
  });
  motion.addEventListener('change',release);

  const pictures=document.querySelectorAll<HTMLElement>('.depth-print');
  if(!pictures.length)return;
  let raf=0;
  function position(){
    raf=0;
    for(const print of pictures){
      const rect=print.getBoundingClientRect();
      const offset=(innerHeight-rect.top*2-rect.height)/(innerHeight+rect.height);
      print.style.setProperty('--shift-y',quiet()?'0%':Math.max(-1,Math.min(1,offset))*3.6+'%');
    }
  }
  function request(){if(!raf)raf=requestAnimationFrame(position)}
  for(const event of ['scroll','resize','load'])window.addEventListener(event,request,{passive:true});
  motion.addEventListener('change',request);
  position();
}
