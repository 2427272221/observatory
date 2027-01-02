import {entrance,picture} from './quality';
import {charge} from './charge';
import {decode,decoder} from './decode';
import {stillNight} from './still';
import {cruise} from './cruise';
import {botany} from './botany';
import {stitch} from './stitch';
import {shooting,lanternTrail} from './rituals';
import {verseAt} from './verses';
import {names,poems} from './english';
import {patterns,type Pair} from './catalog';
import {paintMoon,skyAt} from './ephemeris';
import {lodgeAt} from './engraving';
import {createFallback} from './fallback';
import {camera,clamp,ease,duration,initFrame,labelAt,mix,nodeAt,pointers,rotationPerSecond,smooth,type Frame} from './math';
import {createSky} from './sky';
import {landscape} from './landscape';
import {isMicro,worlds,type Entry} from './worlds';
import {turntable} from './player';
import {Soundscape} from './soundscape';
import {firmament} from './firmament';
import {daylight} from './daylight';
import {atmosphere} from './weather';
import {createGuardians} from './guardians';
import {firstLight,createLamps} from './lamps';
import {passages} from './passage';
import {isDirection} from './compass';
import {collection} from './collection';
import {sharing} from './share';
import {nightwatch} from './nightwatch';
import {summerTown} from './summer';
import {capsules} from './capsules';
import {illuminations} from './festival';
import {lanternWall} from './wall';
import {descent} from './descent';
import {journey} from './journey';
import {nightWalk} from './night-walk';
import {eclipse} from './eclipse';
import {idleSteps,lettering,ordinaryMotion,writing} from './motion';

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const stage=el('stage'),frame=el('frame'),field=el('field'),skipButton=el('skip');
const labels=Array.from(document.querySelectorAll<HTMLButtonElement>('.label'));
const directory=el<HTMLDialogElement>('directory');
const chart=el<HTMLCanvasElement>('chart'),sky=el<HTMLCanvasElement>('sky');
const catalog:Entry[][]=JSON.parse(el('catalog').textContent!);
const rooftop=summerTown();
const soundscape=new Soundscape();
const micro=worlds(rooftop.attach,turntable(soundscape));
const keeper=nightwatch();
const letters=capsules();
const returnIndex=patterns.findIndex(p=>location.hash==='#map-'+p.id);
const visual=patterns.findIndex(p=>p.id==='visual');
const paintLandscape=landscape();
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const f=initFrame();
let paint:(f:Frame)=>void;
let aim=1,speed=0,vertical=0,mx=-400,my=-400,hover=-1,selected=-1;
let mouseOnField=false;
let reduce=motion.matches,paused=false,dirty=true,ready=false;
const invalidate=()=>{dirty=true};
const sunClock=daylight(f,calendar);
const weather=atmosphere(f,soundscape,invalidate);
const share=sharing();
const library=collection(id=>guardians.open(id),year=>void share.show(year));
const heavens=firmament(f,invalidate,library);
const commands=el<HTMLDialogElement>('commands');
const naming=el<HTMLDialogElement>('naming');
const trail=lanternTrail();
const raining=shooting(()=>reduce||paused);
function showAlbum(mine=false){
  el('atlas-button').click();el('view-book').click();
  if(mine)el('book-mine').click();
}
const thread=stitch(f,invalidate,()=>showAlbum(true));
const notes=el<HTMLDialogElement>('sky-notes');
const picturePanel=el<HTMLDialogElement>('definition-panel');
const modalOpen=()=>picturePanel.open||tour.active||walk.open||shadow.open||notes.open||commands.open||naming.open||letters.dialog.open||library.dialog.open||share.dialog.open||directory.open||heavens.dialog.open||guardians.card.open||lamps.dialog.open;
const params=new URLSearchParams(location.search);
const directWorld=patterns.findIndex(p=>p.id===params.get('world'));
const directCard=params.get('card');
let direct=!location.hash&&(directWorld>=0||isDirection(directCard));
const directTool=params.get('tool');
let skipRequested=direct||!!location.hash||!!directTool;
function clearDirect(){
  if(!direct)return;
  direct=false;
  const url=new URL(location.href);
  url.searchParams.delete('world');url.searchParams.delete('card');
  history.replaceState(history.state,'',url);
}
let last=0,extra=0,clock=0,origin:Pair=[0,0],moved=false,lastMove=0,stretch=0;
let restoreFocus:HTMLElement|null=null,queued=-1;
const cols=Array.from(document.querySelectorAll<HTMLElement>('#motto .col'));
const trim=Array.from(stage.querySelectorAll<HTMLElement>('header,.calendar,footer,.tools'));
const mountains=el('mountains');
const guardians=createGuardians(invalidate,library.opened);
const openingLight=firstLight(()=>soundscape.chime());
const passage=passages();
const lamps=createLamps(()=>reduce||paused);
lanternWall();
const festival=illuminations(keeper.say,()=>reduce||paused);
let idleTimer=0;
function wakeControls(){
  clearTimeout(idleTimer);
  stage.removeAttribute('data-idle');
  if(f.intro!==duration||selected>=0||clock||modalOpen())return;
  idleTimer=window.setTimeout(()=>{
    if(selected<0&&hover<0&&!clock&&!pointers.size&&!modalOpen())stage.setAttribute('data-idle','');
  },3000);
}
const labelPoints=patterns.map<Pair>(()=>[0,0]);
const seed=el('seed'),signature=el('signature'),chop=el('chop');
const order=[0,5,6,7,1,2,4,3];

function size(){
  f.w=stage.clientWidth;f.h=stage.clientHeight;
  f.mobile=f.w<=760||(navigator.maxTouchPoints>0&&f.w<=1024);
  dirty=true;
}
const poetry=el('poetry');
let english=false;
try{english=localStorage.getItem('observatory:poetry')==='en'}catch{}
const nameOf=(i:number)=>english?names[i]:patterns[i].name;
const poem=(sector:number,i:number)=>english?poems[sector][i]:verseAt(sector,i);
const currentPoem=(i:number)=>poem(Math.floor(f.longitude/15)%24,i);
function prepareWalk(){
  if(selected>=0||clock||thread.active)reset();
  keeper.dismiss();guardians.leave();
  hover=-1;hold=false;mouseOnField=false;mx=my=-400;speed=vertical=0;dirty=true;
  showDetail(-1,0,true);
}
const walk=nightWalk(prepareWalk);
const shadow=eclipse(library.eclipse);
const tour=journey({
  name:nameOf,poem:currentPoem,
  start(){
    scrollTo({top:0,behavior:'instant'});reset();prepareWalk();
  },
  finish(){
    releaseTour();reset();hold=false;render(0);
  }
});
const admission=entrance(soundscape,skip,skipRequested);
const rate=picture(f,invalidate);
const glide=cruise(soundscape,tour,()=>patterns[selected]?.id??null);
const free=()=>ready&&f.intro===duration&&!modalOpen()&&!thread.active&&!glide.active;
const tide=charge(f,soundscape,()=>free()&&selected<0&&!clock,keeper.say,invalidate);
const rest=stillNight(free,library.still);
const plants=botany();
let decoded=0;
ordinaryMotion();decoder();
function setScript(){
  const lang=english?'en':'zh-CN';
  stage.toggleAttribute('data-english',english);
  poetry.setAttribute('aria-pressed',String(english));
  poetry.textContent=english?'EN / 中':'中 / EN';
  for(const id of ['labels','detail-name','verse'])el(id).lang=lang;
  labels.forEach((b,i)=>{
    b.setAttribute('aria-label',nameOf(i));
    b.firstElementChild!.textContent=nameOf(i);
    const item=directory.querySelectorAll<HTMLElement>('[data-target]')[i];
    item.lang=lang;item.querySelector('strong')!.textContent=nameOf(i);
    for(const title of document.querySelectorAll<HTMLElement>('[data-inscription="'+patterns[i].id+'"]')){
      title.lang=lang;title.textContent=nameOf(i);
    }
  });
  if(shown>=0)lettering(el('detail-name'),nameOf(shown),false,!inside||reduce||paused);
  lastDate='';hold=false;labelWidth=0;dirty=true;
}
let lastDate='';
poetry.onclick=()=>{
  english=!english;
  try{localStorage.setItem('observatory:poetry',english?'en':'zh')}catch{}
  setScript();calendar();
};
document.addEventListener('keydown',e=>{
  if(e.altKey&&e.key.toLowerCase()==='l'&&(!modalOpen()||directory.open)){
    e.preventDefault();poetry.click();
  }
});
directory.addEventListener('keydown',e=>{
  const buttons=[...directory.querySelectorAll<HTMLButtonElement>('[data-target]')];
  const at=buttons.indexOf(document.activeElement as HTMLButtonElement);
  const dir=['ArrowDown','ArrowRight'].includes(e.key)?1:['ArrowUp','ArrowLeft'].includes(e.key)?-1:0;
  if(dir||e.key==='Home'||e.key==='End'){
    e.preventDefault();
    const next=e.key==='Home'?0:e.key==='End'?7:at<0?(dir>0?0:7):(at+dir+8)%8;
    buttons[next].focus();
  }
});
function calendar(){
  const now=new Date();
  plants(now.getMonth()+1);
  library.refresh();
  const pad=(n:number)=>String(n).padStart(2,'0');
  const date=[now.getFullYear(),pad(now.getMonth()+1),pad(now.getDate())];
  const sun=skyAt(now);
  const oldPeriod=stage.dataset.period,oldSeason=f.season;
  const hour=sunClock.sync(now);
  weather.update(now);
  keeper.update(hour,sun.sector);
  festival.update(now);raining.update(now);
  el('loading-poem').textContent=sun.term+'　'+poem(sun.sector,0);
  letters.update(now);
  rooftop.update(now,reduce||paused,hour);
  sunClock.step(reduce||paused);
  if(oldPeriod!==stage.dataset.period||oldSeason!==f.season)dirty=true;
  if(lastDate===date.join('-')&&f.longitude&&Math.floor(f.longitude/15)===sun.sector)return;
  lastDate=date.join('-');
  el('today').textContent=date.join('.');
  el('today').setAttribute('datetime',lastDate);
  for(const [i,label] of labels.entries()){
    const text=poem(sun.sector,i);
    label.setAttribute('aria-description',text);
    directory.querySelectorAll('[data-target] span')[i].textContent=text;
    if(i===shown&&!stage.hasAttribute('data-empty'))lettering(verse,text,true,!inside||reduce||paused);
  }
  el('term').textContent=sun.term;el('phase').textContent=sun.name;
  el('lit').textContent=(sun.fraction*100).toFixed(1)+'%';
  paintMoon(el<HTMLCanvasElement>('moon'),sun.phase);
  f.longitude=sun.longitude;dirty=true;
}
function intro(t:number){
  f.intro=clamp(t,0,duration);
  const end=t>=duration;
  if(stage.dataset.mode!==(end?'explore':'opening')){
    stage.dataset.mode=end?'explore':'opening';
    frame.inert=!end;
    if(end){
      rest();
      if(!reduce)admission.dismiss();
      micro.warmText(f,passage.warmScroll);shadow.warm();
      if(!direct&&returnIndex<0)keeper.greet();
    }else {keeper.dismiss();decoded=0}
    wakeControls();
    if(end)el('status').textContent='星图已展开。按方向键选择星座，回车观星。';
  }
  signature.inert=end;
  signature.style.opacity=String(1-smooth(6.8,7.86,t));
  skipButton.style.opacity=String(1-smooth(8.62,9.4,t));skipButton.inert=end;skipButton.hidden=reduce;
  for(const [i,e] of trim.entries())e.style.opacity=end?'':String(Math.max(.004,smooth(i>1?8.48:7.88,i>1?9.24:9.04,t)));
  cols.forEach((c,i)=>{
    const v=smooth(7.26+i*.36,8.24+i*.5,t);
    c.style.opacity=String(Math.max(.004,v));
    c.style.transform='translateY('+(-44*(1-v)**2)+'px)';
  });
  const press=smooth(8.68,9.025,t),release=smooth(9.025,9.23,t);
  chop.style.opacity=String(Math.max(.004,smooth(8.68,8.94,t)));
  chop.style.transform='scale('+(2.5-1.62*press+.12*release)+')';
  chop.style.setProperty('--ink',String(.72*press*(1-smooth(9.02,9.36,t))));
  chop.style.setProperty('--bleed',String(1+.85*smooth(9.02,9.4,t)));
  for(const [j,i] of order.entries()){
    const wake=5.65+j*.207;
    f.draw[i]=i===0?mix(1-smooth(2.11,3.73,t)*.96,1,smooth(wake,wake+.62,t)):smooth(wake,wake+.84,t);
  }
  dirty=true;
}
function skip(){skipRequested=true;openingLight.hide();if(ready)intro(duration)}
function pause(value:boolean){
  paused=value;festival.wake();raining.sync();
  rooftop.update(new Date(),reduce||paused,sunClock.hour(new Date()));
  el('pause').toggleAttribute('data-paused',value);
  const text=value?'继续动画':'暂停动画';
  el('pause').title=text;el('pause').setAttribute('aria-label',text);
  dirty=true;
}
function reset(){
  tide.reset();f.momentum=0;thread.stop();keeper.leave();keeper.dismiss();
  clearDirect();
  selected=hover=-1;f.yaw=f.pitch=speed=vertical=f.travel=f.warp=f.world=clock=0;
  f.zoom=aim=1;f.driftX=f.driftY=0;dirty=true;
  f.glow.fill(0);restoreFocus=null;f.destination=queued=-1;
  micro.clear();
  lamps.close();
  passage.clear();
  guardians.clear();
  soundscape.setWorld(null);
  delete stage.dataset.world;delete stage.dataset.arrived;
  mountains.inert=true;navigation();wakeControls();
  field.classList.remove('target');showDetail(-1,0,true);
}
function replay(){
  if(reduce||!ready)return;
  reset();skipRequested=false;extra=f.time=0;pause(false);
  mx=my=-400;intro(0);openingLight.replay();
}
const motto=el('motto'),detail=el('detail'),verse=el('verse'),entries=el('entries');
let shown=-1,inside=false,opacity=1;
let waitingInk=false;
// 只保留一份题诗。上一句完全隐去才换字，快速划过或折返时只追踪最新目标。
function showDetail(i:number,dt:number,immediate=false){
  const entering=selected>=0||(i>=0&&clock>0&&i===f.destination);
  const still=immediate||paused||reduce;
  const changing=shown!==i||inside!==entering;
  if(changing){
    const changingVerse=shown===i&&i>=0;
    // 长帧也保留题诗淡出的末段，直至上一帧已接近透明，才清空标题列表。
    const fadeStep=changingVerse?Math.min(.29,dt/.105):dt/.105;
    opacity=still?0:Math.max(0,opacity-fadeStep);
    const old=shown<0?motto:changingVerse?verse:detail;
    old.style.opacity=String(opacity);
    if(opacity>0)return;
    shown=i;inside=entering;
    waitingInk=i>=0&&entering&&!still;
    const empty=inside&&!catalog[i].length;
    stage.toggleAttribute('data-empty',empty);
    stage.toggleAttribute('data-micro',inside&&isMicro(patterns[i].id));
    detail.hidden=i<0;motto.hidden=i>=0;
    detail.style.opacity=motto.style.opacity=verse.style.opacity='';
    entries.replaceChildren();
    if(i>=0){
      el('detail-name').textContent=nameOf(i);
      verse.textContent=empty?(english?'A star yet to rise.':'此星未亮'):currentPoem(i);
      if(!stage.dataset.world)entries.replaceChildren(...catalog[i].slice(0,3).map(({title})=>{
        const li=document.createElement('li');
        li.textContent=title;
        return li;
      }));
    }
  }
  // 底片开始显影时就落笔，避免整句已可阅读后再次变淡。
  if(waitingInk&&i>=0&&inside&&f.world>.08){
    waitingInk=false;
    lettering(el('detail-name'),nameOf(i),false,still);
    decode(el('detail-name'));
    if(catalog[i].length)lettering(verse,currentPoem(i),true,still);
  }
  // 进出境均取底片本帧的透明度。
  opacity=still?1:inside?f.world:clock>.12?0:Math.min(1,opacity+dt/.19);
  const node=i<0?motto:inside?verse:detail;
  if(node.style.opacity!==String(opacity))node.style.opacity=String(opacity);
}
function navigation(){
  el('guide').hidden=selected>=0;el('back').hidden=selected<0;
}
function enter(i:number){
  if(i<0||f.intro<duration)return;
  thread.stop();
  if(directory.open)directory.close();
  if(selected===i)return;
  if(selected>=0)back(false);
  if(clock){queued=i;return}
  restoreFocus=null;
  keeper.dismiss();
  selected=i;hover=-1;speed=vertical=0;aim=f.zoom;
  wakeControls();
  const id=patterns[i].id;
  // 电路和卷轴响应的是本次到达后的指针，不能沿用上一个世界的触点。
  if(id==='make'||id==='text')mx=my=-400;
  stage.dataset.world=id;f.destination=i;
  guardians.world();
  soundscape.setWorld(id);
  if(isMicro(id))micro.start(id,catalog[i],f);
  field.classList.remove('target');dirty=true;
  el('status').textContent=[nameOf(i),...(catalog[i].length?catalog[i].map(e=>e.title):['此星未亮'])].join('。');
  navigation();
  el('back').focus({preventScroll:true});
}
function back(restore=true){
  queued=-1;
  if(selected<0)return;
  clearDirect();
  keeper.leave();
  const i=selected;
  selected=hover=-1;dirty=true;
  soundscape.setWorld(null);
  guardians.clear();
  lamps.close();
  mountains.inert=true;micro.activate(false);wakeControls();
  delete stage.dataset.arrived;
  el('status').textContent='已返回星图';
  if(restore&&document.activeElement?.matches(':focus-visible'))restoreFocus=labels[i];
  if(!clock)land();
}
function land(){
  f.destination=-1;delete stage.dataset.world;
  micro.clear();navigation();wakeControls();
  if(queued>=0){
    const next=queued;queued=-1;enter(next);
  }
}
function setZoom(multiplier:number){
  if(selected>=0||clock)return;
  pointAt(-1);aim=clamp(aim*multiplier,1,2.45);dirty=true;
}
function step(dt:number){
  const still=reduce||paused;
  const response=still?1:1-Math.exp(-dt*7.6);
  const track=mx>=0&&!still&&!thread.active?smooth(6.8,8.1,f.intro):0;
  f.driftX=mix(f.driftX,(mx/f.w-.5)*2*track,response);
  f.driftY=mix(f.driftY,(my/f.h-.5)*2*track,response);
  f.cursor[0]=still?-400:mx;
  f.cursor[1]=still?-400:my;
  if(f.intro===duration){
    f.zoom=mix(f.zoom,aim,response);
    if(!still&&!thread.active&&!pointers.size&&selected<0&&!clock&&hover<0){
      f.yaw+=(rotationPerSecond+speed)*dt;speed*=Math.exp(-dt*4);
      f.pitch=clamp(f.pitch+vertical*dt,-1.24,1.24);vertical*=Math.exp(-dt*5);
    }
    const zooming=selected>=0&&selected===f.destination;
    const id=patterns[f.destination]?.id;
    clock=still||!id?Number(zooming):clamp(clock+(zooming?1:-1)*dt/passage.seconds(id));
    // 前半程瞄准主星，最后一段跨过星位。返回时沿同一轨迹逆行。
    f.travel=ease(0,1,clock);f.warp=Math.sin(ease(.12,.98,clock)*Math.PI)**3;
    // 点云和电路的转场画在世界自身，提前显露底图，避免遮住第一段轨迹。
    f.world=id==='research'||id==='make'?ease(.13,.84,clock):ease(.44,.97,clock);
    if(zooming&&clock===1&&!stage.dataset.arrived){
      stage.dataset.arrived=patterns[selected].id;
      if(direct&&inside&&shown===selected&&!still){
        lettering(el('detail-name'),nameOf(selected));decode(el('detail-name'));
        if(catalog[selected].length)lettering(verse,currentPoem(selected),true);
      }
      if(selected===visual)mountains.inert=false;
      else micro.activate(true);
      const folio=el('folio').querySelector<HTMLElement>('[data-chart]:not([hidden]) .folio-label');
      if(folio&&selected!==visual)decode(folio);
      lamps.arrive(patterns[selected].id);
      library.visit(patterns[selected].id);
      keeper.arrive(patterns[selected].id);
    }else if(f.world<1&&stage.dataset.arrived)delete stage.dataset.arrived;
    if(clock===0&&!zooming&&stage.dataset.world){
      land();
    }
  }
  camera(f);
  const highlight=selected>=0?selected:clock?f.destination:hover;
  const over=mouseOnField&&highlight<0&&!clock&&!pointers.size&&f.intro===duration&&lodgeAt(f,mx,my)>=0;
  f.lodges=mix(f.lodges,over?1:0,still?1:1-Math.exp(-dt*12));
  if(f.intro===duration)showDetail(selected<0&&clock&&!f.world?-1:highlight,dt);
  for(let i=0;i<patterns.length;i++){
    const want=highlight<0?0:i===highlight?1:-1;
    f.glow[i]=mix(f.glow[i],want,still?1:1-Math.exp(-dt*8));
  }
  return highlight;
}
// 先放近星，再避让后排标签。命中区与投影坐标同时冻结，不随前浮移动。
// 尺寸只在字体或视口改变时重读，不在写入变换后每帧触发布局。
let labelWidth=0,labelHeight=0;
function placeLabels(){
  const placed:Pair[]=[];
  const targets=patterns.map((_,i)=>({i,p:labelAt(f,i)})).sort((a,b)=>a.p[2]-b.p[2]);
  if(!labelWidth){
    labelHeight=labels[0].offsetHeight;labelWidth=labels[0].offsetWidth;
    const texts=labels.map(b=>b.querySelector('span')!);
    f.captionHalf=[Math.max(...texts.map(t=>t.offsetWidth))/2+2,Math.max(...texts.map(t=>t.offsetHeight))/2+2];
  }
  const height=labelHeight,width=labelWidth;
  // 横屏手机的顶栏在星盘上缘内。将题签与命中区域一起移开，保留每个字的原始大小。
  const headerClearance=f.h<=480&&f.w>f.h?62:0;
  for(const {i,p:[x,y]} of targets){
    let best=1e9,u=x,v=y;
    for(let j=0;j<19;j++){
      const a=j*Math.PI*.77,r=j===0?0:26+3.7*j;
      const q=x+Math.cos(a)*r,b=y+Math.sin(a)*r;
      let cost=r;
      for(const [k,l] of placed)cost+=Math.max(0,1-Math.max(Math.abs(q-k)/width,Math.abs(b-l)/height))*510;
      if(q<width/2||q>f.w-width/2||b<height/2+headerClearance||b>f.h-height/2)cost+=120;
      if(cost<best){u=q;v=b;best=cost}
      if(!cost)break;
    }
    const pt=labelPoints[i];
    pt[0]=u;pt[1]=v;placed.push(pt);
  }
}
let hold=false;
function render(dt:number){
  const highlight=step(dt);
  sunClock.step(reduce||paused);
  weather.step(dt,reduce||paused);
  if(f.intro>5.24){
    if(!clock&&(!hold||highlight<0||f.intro<duration))placeLabels();
    hold=highlight>=0;
  }
  const pixel=pointers.size&&moved?devicePixelRatio:4;
  if(f.world!==1||!stage.dataset.arrived||labels[0].style.opacity!=='0')labels.forEach((label,i)=>{
    // 题签、着色器避让区和命中区共用同一帧的中心，拖动中对齐物理像素。
    const [u,v]=labelPoints[i];
    const x=Math.round(u*pixel)/pixel,y=Math.round(v*pixel)/pixel;
    const active=i===highlight;
    const wake=5.95+order.indexOf(i)*.207;
    const fade=smooth(wake,wake+.61,f.intro);
    if(fade>.32&&!(decoded&(1<<i))){
      decoded|=1<<i;decode(label.firstElementChild as HTMLElement);
    }
    const movedLabel=f.captions[3*i]!==x||f.captions[3*i+1]!==y;
    f.captions[3*i]=x;f.captions[3*i+1]=y;f.captions[3*i+2]=fade;
    const offscreen=x<0||x>f.w||y<0||y>f.h;
    if(!clock&&(movedLabel||!label.style.transform))label.style.transform='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) translate(-50%,-50%)';
    const light=Math.max(.004,fade)*(1+.73*Math.min(0,f.glow[i]))*(1-smooth(.03,active?.48:.3,f.travel));
    const alpha=String(Math.round(light*1000)/1000);
    if(label.style.opacity!==alpha)label.style.opacity=alpha;
    label.classList.toggle('active',active);
    const pressed=String(selected===i);if(label.getAttribute('aria-pressed')!==pressed)label.setAttribute('aria-pressed',pressed);
    const inert=(selected>=0||clock>0||offscreen)&&label!==document.activeElement;
    if(label.inert!==inert)label.inert=inert;
  });
  if(restoreFocus&&!clock){
    const target=restoreFocus.inert?el('index'):restoreFocus;
    restoreFocus=null;target.focus({preventScroll:true});
  }
  heavens.draw(Date.now(),paused||reduce);
  guardians.update(f,dt,reduce||paused,heavens.connect);
  if((!writing()||selected<0||f.destination===visual)&&(f.world!==1||f.destination===visual))paint(f);
  thread.draw(f.intro===duration&&!clock);
  trail(mx,my,!thread.active&&f.intro===duration&&!clock&&!paused&&!reduce&&mouseOnField&&mx>=0,dt);
  paintLandscape(f);micro.draw(f,reduce||paused||writing(),f.travel);
  if(clock&&f.destination>=0)passage.draw(patterns[f.destination].id,f,f.travel);
  else passage.clear();
}
// 行进时星图停在原位。只有当前一幅底片进入合成树，落定后才接回实时绘制。
const paper=el('micro');
let tourPosition=-1,tourStop=-1,travelling=false,format='',prepared=-1;
let valley:HTMLCanvasElement|undefined;
let cancelPreparation=()=>{};
function releaseTour(){
  cancelPreparation();micro.releaseTour();
  if(tour.auto){paper.style.opacity='';mountains.style.opacity=''}

  valley?.remove();valley=undefined;
  for(const node of [mountains,paper]){
    node.style.removeProperty('clip-path');node.style.removeProperty('transform');
  }
  prepared=tourPosition=tourStop=-1;format='';travelling=false;
}
function tourCamera(at:number,destination:number){
  f.destination=destination;
  f.yaw=at*Math.PI*2/11;
  f.pitch=Math.sin(at*Math.PI*4/11)*.31;
  f.zoom=1+.62*Math.sin(at*Math.PI/11)**2;
  f.driftX=f.driftY=f.warp=0;
  f.travel=f.world=Number(destination>=0);
  camera(f);
}
function mountainPlate(){
  if(valley)return valley;
  // 取同一着色器的完整山谷帧，再将共享的星图画布复原，避免读回 CPU 像素。
  const source=chart.hidden?sky:chart;
  const destination=f.destination;
  tourCamera(visual+2,visual);paint(f);
  valley=document.createElement('canvas');valley.className='tour-valley';
  valley.width=source.width;valley.height=source.height;
  valley.getContext('2d')!.drawImage(source,0,0);
  tourCamera(destination<0?0:destination+2,destination);paint(f);
  return valley;
}
function prepareTour(){
  if(reduce||paused||tour.auto)return;
  const queue=patterns.map(p=>p.id);
  // 按途经次序逐帧准备，借用光点层时不得覆盖已停靠的实景。
  cancelPreparation=idleSteps(()=>{
    if(!tour.active||reduce||paused)return false;
    if(tour.moving)return true;
    const id=queue[0];
    if(isMicro(id)){
      if(!micro.prepare(id,f))return true;
    }else mountainPlate();
    queue.shift();
    return queue.length>0;
  },32);
}
function warmStop(index:number){
  const id=patterns[index].id;
  if(isMicro(id))return micro.prepare(id,f);
  mountainPlate();return true;
}
function renderTour(dt:number){
  const at=tour.update(dt),stop=Math.round(at),delta=at-stop;
  const key=f.w+'/'+f.h+'/'+devicePixelRatio;
  if(format!==key){
    releaseTour();format=key;micro.clear();
    if(tour.auto){
      // 旋屏后旧尺寸的远景和卷轴不可再用。同步排入新尺寸预绘，避免到站仍等待旧底片。
      micro.warmText(f,passage.warmScroll);void micro.preloadFar(f);
    }
    prepareTour();
  }
  // 电台首境沿用小镇的分层绘制，先显题字与星空。之后每境只预绘相邻的一幅，
  // 避开进场和电台解码，不让八境的光点、纹理与唱片在同一秒抢占主线程。
  if(tour.auto){
    const current=stop-2;
    if(prepared<current){
      if(!warmStop(current)&&tour.pan-current<.2)return;
      prepared=current;
    }else if(prepared===current&&tour.pan-current>.24&&current+1<patterns.length){
      if(warmStop(current+1))prepared++;
    }
  }
  const moving=tour.moving,still=reduce||paused;
  const switched=tourStop!==stop||moving!==travelling;
  if(!tour.auto&&!switched&&at===tourPosition&&(moving||still&&!dirty))return;
  dirty=false;tourPosition=at;tourStop=stop;travelling=moving;
  const i=stop-2,id=patterns[i]?.id;
  const node=i===visual?mountains:paper;
  if(switched){
    stage.toggleAttribute('data-travelling',moving);
    valley?.remove();micro.clear();
    for(const item of [mountains,paper]){
      item.style.removeProperty('clip-path');item.style.removeProperty('transform');
    }
    if(id)stage.dataset.world=id;else delete stage.dataset.world;
    if(!tour.auto)soundscape.setWorld(id??null);
    if(moving){
      if(tour.auto)mountains.style.opacity='0';
      if(f.world){
        // 只有山谷曾借用星图画布。其余微型世界沿用后方尚未改动的星图。
        const wasValley=f.destination===visual;
        tourCamera(0,-1);if(wasValley)paint(f);paintLandscape(f);
      }
      if(id){
        if(isMicro(id))micro.preview(id,f);
        else mountains.append(mountainPlate());
      }
    }else{
      tourCamera(at,id?i:-1);
      if(id&&isMicro(id))micro.start(id,[],f);
    }
  }
  if(moving){
    if(id){
      if(tour.auto){
        const d=tour.pan-i;
        node.style.opacity=String(1-smooth(.05,.50,Math.abs(delta)));
        node.style.transform='translate3d('+((.5-d)*5)+'%,'+(Math.cos(tour.pan*Math.PI)*1.1)+'%,0) scale('+(1.065+.038*d)+')';
        return;
      }
      const reveal=1-smooth(.065,.5,Math.abs(delta));
      node.style.clipPath='inset(0 '+(50*(1-reveal))+'%)';
      node.style.transform='translate3d('+(-delta*18)+'%,0,0) scale('+(1+.11*(1-reveal))+')';
    }
    return;
  }
  if(!still&&!writing())f.time+=dt;
  if(!id&&(stop===0||stop===patterns.length+3)&&switched){
    placeLabels();
    labels.forEach((label,index)=>{
      const [x,y]=labelPoints[index];
      label.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)';
      label.style.opacity='1';label.classList.remove('active');
      f.captions.set([x,y,1],index*3);
    });
  }
  if(!switched&&(writing()||stop===1||stop===patterns.length+2))return;
  sunClock.step(still);
  if(!id||i===visual)paint(f);
  paintLandscape(f);
  micro.draw(f,still,f.travel);
}
let lastChart=0,previousScroll=0;
function loop(now:number){
  requestAnimationFrame(loop);
  const dt=last?clamp((now-last)*.001,0,.12):0;last=now;
  rate(now,!document.hidden&&ready&&f.intro===duration&&!paused&&!reduce&&scrollY<f.h&&!modalOpen());
  glide.advance(now);tide.tick(now,dt);
  if(picturePanel.open&&dirty&&!document.hidden&&selected<0&&!clock){dirty=false;render(0);return}
  if(document.hidden||picturePanel.open||shadow.open||notes.open||commands.open||naming.open||letters.dialog.open||library.dialog.open||share.dialog.open||directory.open||guardians.card.open||lamps.dialog.open)return;
  if(tour.active){renderTour(dt);return}
  if(walk.moving&&!dirty)return;
  // 穿云时合成器负责移动星图。仅在滚动位置变化的帧复用上一幅夜空，停下即恢复自转。
  const y=scrollY,scrolling=y!==previousScroll;
  previousScroll=y;
  if(f.intro===duration&&y>=f.h){sunClock.step(reduce||paused);return}
  if(heavens.dialog.open){
    if(dirty||(!reduce&&!paused&&now-lastChart>=10000)){
      heavens.draw(Date.now(),true);lastChart=now;
    }
    dirty=false;return;
  }
  if(ready&&f.intro<duration&&!reduce&&openingLight.waiting(now))return;
  if(scrolling&&y>0&&f.intro===duration&&!dirty&&selected<0&&!clock)return;
  if(f.intro<duration){
    // 长帧也按场景的 dt 前进，防止一次卡顿跳过整段四象眼光。
    // 点击、滚轮的主动快进不受 dt 限制，跳过和减弱动态仍直接到达。
    intro(f.intro+dt+extra);
    extra=0;
  }else if((paused||reduce)&&!dirty)return;
  else if(!paused&&!reduce&&!writing())f.time+=dt;
  if(!dirty&&writing()&&clock===1&&selected>=0)return;
  // 到达后，微型世界仍逐帧更新。静止的星图、命中区域和转场层等到交互或回程再更新。
  if(!dirty&&clock===1&&selected>=0&&selected!==visual&&inside&&shown===selected&&opacity===1){
    sunClock.step(reduce||paused);
    micro.draw(f,reduce||paused,f.travel);
    return;
  }
  dirty=false;render(dt);
}
function hit(x:number,y:number){
  if(selected>=0||clock||f.intro<duration)return -1;
  let min=f.mobile?29:21,who=-1;
  patterns.forEach((p,i)=>{
    const pts=p.points.map((_,j)=>nodeAt(f,i,j));
    for(const [u,v] of [...pts,labelPoints[i]]){
      const dist=Math.hypot(u-x,v-y);
      if(dist<min){who=i;min=dist}
    }
    for(const [a,b] of p.edges){
      const [u,v]=pts[a],[q,r]=pts[b];
      const span=clamp(((x-u)*(q-u)+(y-v)*(r-v))/((q-u)**2+(r-v)**2));
      const dist=Math.hypot(u+span*(q-u)-x,v+span*(r-v)-y);
      if(dist<Math.min(min,10)){min=dist;who=i}
    }
  });
  return who;
}
function pointAt(i:number){
  hover=i;dirty=true;
  if(i>=0){
    speed=vertical=0;aim=f.zoom;
    guardians.leave();
  }
}
const gap=()=>{const [p,q]=Array.from(pointers.values());return Math.hypot(q[0]-p[0],q[1]-p[1])};
function down(e:PointerEvent){
  if(e.button!==0)return;
  if(stage.dataset.arrived==='make'||stage.dataset.arrived==='text'){
    mx=e.clientX;my=e.clientY+scrollY;
    if(reduce||paused)micro.press(mx,my);
    dirty=true;
  }
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  origin=[e.clientX,e.clientY+scrollY];pointers.set(e.pointerId,origin);
  moved=pointers.size>1;lastMove=e.timeStamp;speed=vertical=0;
  if(pointers.size===2)stretch=gap();
}
function move(e:PointerEvent){
  mouseOnField=e.currentTarget===field&&e.pointerType!=='touch';
  mx=e.clientX;my=e.clientY+scrollY;dirty=true;
  const p=pointers.get(e.pointerId);
  if(!p){
    if(e.currentTarget===field){
      const next=e.pointerType==='touch'?-1:hit(mx,my);
      if(hover!==next)pointAt(next);
      const beast=hover<0&&e.pointerType!=='touch'&&guardians.hover(mx,my,f);
      field.classList.toggle('target',hover>=0||beast);
    }
    return;
  }
  pointers.set(e.pointerId,[mx,my]);
  if(pointers.size>1){
    if(pointers.size===2&&f.intro===duration){
      const next=gap();if(stretch>2)setZoom(next/stretch);stretch=next;
    }
    return;
  }
  if(!moved&&Math.hypot(mx-origin[0],my-origin[1])>5){
    moved=true;
    if(selected<0&&!clock&&f.intro===duration){
      // 松开标题悬停的锁定，并同步清掉旧题名，不让同一名称在侧栏拖尾。
      guardians.leave();hold=false;hover=-1;f.glow.fill(0);showDetail(-1,0,true);
      field.classList.remove('target');
    }
  }
  if(!moved||f.intro<duration||selected>=0||clock)return;
  const da=(p[0]-mx)*3.8/Math.min(f.w,f.h),db=(my-p[1])*3.1/Math.min(f.w,f.h);
  f.yaw+=da;f.pitch=clamp(f.pitch+db,-1.24,1.24);
  speed=clamp(da*1000/Math.max(e.timeStamp-lastMove,10),-2.7,2.7);
  vertical=clamp(db*1000/Math.max(e.timeStamp-lastMove,10),-1.6,1.6);
  lastMove=e.timeStamp;hover=-1;field.classList.add('dragging');
}
function up(e:PointerEvent){
  if(!pointers.delete(e.pointerId))return;
  if(!pointers.size){
    field.classList.remove('dragging');
    if(e.pointerType==='touch'&&selected<0){mx=my=-400;dirty=true}
  }
  if(e.timeStamp-lastMove>120||reduce||paused)speed=vertical=0;
  if(!tide.consumed&&!moved&&e.currentTarget===field&&!lamps.heldPress()){
    if(f.intro<duration)extra+=1.18;
    else{
      const x=e.clientX,y=e.clientY+scrollY;
      const target=hit(x,y);
      if(target>=0)enter(target);
      else if(selected<0)guardians.tap(x,y,f,e.pointerType==='touch');
      else if(stage.dataset.arrived==='life'){micro.press(x,y);dirty=true}
    }
  }
}
for(const target of [field,...labels]){
  target.ondragstart=e=>e.preventDefault();
  target.onpointerdown=down;target.onpointermove=move;target.onpointerup=up;
  target.onpointercancel=e=>{
    pointers.delete(e.pointerId);moved=true;speed=vertical=0;dirty=true;
    if(!pointers.size){field.classList.remove('dragging');mx=my=-400;hover=-1}
  };
}
field.onpointerleave=e=>{
  mouseOnField=false;dirty=true;
  if(e.pointerType!=='touch'&&!(e.relatedTarget as Element|null)?.closest?.('#directions'))guardians.leave();
  if(!pointers.size&&(!stage.dataset.world||(['make','text'].includes(stage.dataset.world)&&e.pointerType!=='touch'))){
    hover=-1;mx=my=-400;dirty=true;
  }
};
el('pins').onpointermove=move;
el('pins').addEventListener('focusin',()=>{dirty=true});
el('pins').addEventListener('focusout',()=>{dirty=true});
el('artwork').addEventListener('pointermove',()=>{dirty=true});
mountains.onpointermove=move;
// 在普通层使用原生滚动和锚点。空星座仍可从文字索引进入原有场景。
document.querySelectorAll<HTMLAnchorElement>('[data-visit]').forEach(link=>{
  link.onclick=e=>{
    if(!ready||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();skip();reset();window.scrollTo(0,0);
    enter(patterns.findIndex(p=>p.id===link.dataset.visit));
  };
});
el('journal').querySelector<HTMLAnchorElement>('.to-map')!.onclick=()=>{
  skip();reset();
};
for(const event of ['pointermove','pointerdown','pointerup','pointercancel','wheel','keydown','focusin']){
  document.addEventListener(event,wakeControls,{passive:true});
}
directory.addEventListener('close',wakeControls);
guardians.card.addEventListener('close',()=>{clearDirect();wakeControls()});
library.dialog.addEventListener('close',wakeControls);
letters.dialog.addEventListener('close',wakeControls);
share.dialog.addEventListener('close',wakeControls);
el('share-world').onclick=()=>{if(selected>=0&&stage.dataset.arrived)void share.show({world:patterns[selected].id})};
el('share-card').onclick=()=>{
  const id=guardians.card.dataset.card;
  if(isDirection(id))void share.show({card:id});
};
heavens.dialog.addEventListener('close',wakeControls);
stage.addEventListener('wheel',e=>{
  if(modalOpen()||thread.active||e.ctrlKey||scrollY>0)return;
  // 最远处继续向下滚动，交还给文档。已放大时仍先缩回全景。
  if(f.intro===duration&&(selected>=0||clock||(e.deltaY>0&&aim===1)))return;
  e.preventDefault();
  if(f.intro<duration)extra+=Math.min(.7,Math.abs(e.deltaY)*.004);
  else setZoom(Math.exp(-clamp(e.deltaY,-160,160)*.0025));
},{passive:false});
labels.forEach((label,i)=>{
  label.onclick=e=>{if(!moved||e.detail===0)enter(i)};
  label.onpointerenter=e=>{if(e.pointerType!=='touch'&&selected<0&&!clock&&!pointers.size){pointAt(i);wakeControls();rest()}};
  label.onfocus=()=>pointAt(i);
  label.onpointerleave=label.onblur=()=>{if(hover===i)pointAt(-1)};
});
document.addEventListener('keydown',e=>{
  if(modalOpen()||e.ctrlKey||e.altKey||e.metaKey||(e.target as Element).closest('#entry-choice'))return;
  if(thread.active){if(e.key==='Escape')thread.stop();return}
  if((e.target as Element).closest('#journal,.skip-journal,#keeper-update')||scrollY>=stage.clientHeight)return;
  if(f.intro<duration){
    if((e.target===el('ignite')||e.target===el('opening-sound'))&&e.key!=='Escape')return;
    if(['Escape',' ','Enter'].includes(e.key)){e.preventDefault();skip()}return;
  }
  if(e.key==='Escape'){guardians.leave();back();return}
  if(e.key.startsWith('Arrow')&&micro.turn(e.key)){e.preventDefault();dirty=true;return}
  if(e.key==='+'||e.key==='=')setZoom(1.22);
  if(e.key==='-')setZoom(1/1.22);
  if(e.key==='Home'){reset();return}
  if(selected>=0||!e.key.startsWith('Arrow'))return;
  e.preventDefault();
  const dir=['ArrowRight','ArrowDown'].includes(e.key)?1:-1;
  let i=labels.indexOf(document.activeElement as HTMLButtonElement);
  i=i<0?0:(i+dir+8)%8;
  if(labels[i].inert){hover=-1;hold=false;f.zoom=aim=1;render(.016)}
  labels[i].focus({preventScroll:true});dirty=true;
});
el('skip').onclick=skip;
el('pass-skip').onclick=()=>{
  // 同样由 step 完成到达、返回及焦点恢复，不在点击事件里另写一套世界状态。
  clock=Number(selected>=0);
  if(selected>=0)el('back').focus({preventScroll:true});
  dirty=true;
};
el('replay').onclick=replay;
el('pause').onclick=()=>pause(!paused);
el('opening-sound').onclick=el('soundscape').onclick=()=>{keeper.dismiss();admission.toggle()};
el('back').onclick=()=>back();
el('home').onclick=reset;
el('plus').onclick=()=>setZoom(1.25);
el('minus').onclick=()=>setZoom(.8);
el('index').onclick=()=>directory.showModal();
el('close').onclick=()=>directory.close();
directory.onclick=e=>{if(e.target===directory)directory.close()};
directory.querySelectorAll<HTMLButtonElement>('[data-target]').forEach((b,i)=>b.onclick=()=>enter(i));
el('fullscreen').hidden=!document.fullscreenEnabled;
el('fullscreen').onclick=async()=>{
  if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();
};
document.addEventListener('fullscreenchange',()=>{
  const label=document.fullscreenElement?'退出全屏':'进入全屏';
  el('fullscreen').title=label;el('fullscreen').setAttribute('aria-label',label);
});
function connect(){
  if(selected>=0||clock)reset();
  hover=-1;hold=false;mx=my=-400;f.driftX=f.driftY=0;
  speed=vertical=0;aim=f.zoom;f.glow.fill(0);f.cursor=[-400,-400];
  keeper.dismiss();guardians.leave();thread.begin();
}
el('connect-stars').onclick=connect;
el('more-stars').onclick=()=>{library.dialog.close();connect()};
function jump(target:string){
  if(!ready)return;
  if(f.intro<duration)skip();
  if(target==='wall'||target==='gates'){
    const dest=el(target==='wall'?'wish-rack':'station');
    dest.scrollIntoView({block:'center',behavior:'instant'});dest.focus({preventScroll:true});return;
  }
  scrollTo({top:0,behavior:'instant'});
  if(target==='tour')tour.start();
  if(target==='night')el('night-map').click();
  if(target==='ribbon'){el('atlas-button').click();document.getElementById('view-ribbon')?.click()}
  if(target==='book'||target==='mine')showAlbum(target==='mine');
  if(target==='capsule')el('time-star').click();
  if(target==='connect')connect();
  if(target==='radio'&&el('radio-play').getAttribute('aria-pressed')!=='true')el('radio-play').click();
  if(target==='meteor'&&el('meteor-toggle').getAttribute('aria-pressed')!=='true')el('meteor-toggle').click();
  if(target==='festival'){
    if(selected>=0||clock)reset();
    if(el('festival-options').hidden)el('festival-toggle').click();
  }
  if(target==='scope'){
    el('inspect-sky').click();
    const button=el<HTMLButtonElement>('scope-toggle');
    const enable=()=>{
      if(heavens.dialog.open&&button.getAttribute('aria-pressed')!=='true')button.click();
    };
    if(!button.disabled)enable();
    else{
      const observer=new MutationObserver(()=>{if(!button.disabled){observer.disconnect();enable()}});
      observer.observe(button,{attributes:true,attributeFilter:['disabled']});
      heavens.dialog.addEventListener('close',()=>observer.disconnect(),{once:true});
    }
  }
}
commands.querySelectorAll<HTMLAnchorElement>('[data-tool],[data-world-link]').forEach(a=>a.onclick=e=>{
  if(!ready||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();commands.close();
  if(a.dataset.tool){jump(a.dataset.tool);return}
  if(f.intro<duration)skip();
  scrollTo({top:0,behavior:'instant'});enter(patterns.findIndex(p=>p.id===a.dataset.worldLink));
});
motion.onchange=()=>{reduce=motion.matches;raining.sync();festival.wake();rooftop.update(new Date(),reduce||paused,sunClock.hour(new Date()));if(reduce){lamps.ground();skip()}dirty=true};
window.addEventListener('resize',()=>{size();hold=false;labelWidth=0});
document.fonts.addEventListener('loadingdone',()=>{hold=false;labelWidth=0;dirty=true});
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden){calendar();dirty=true}
  if(!document.hidden&&f.intro<duration)last=0;
});
sky.addEventListener('webglcontextlost',e=>{e.preventDefault();useFallback()});
function useFallback(){
  guardians.fallback();sky.hidden=true;chart.hidden=false;stage.dataset.renderer='canvas';dirty=true;
  el('river').style.opacity='1';paint=createFallback(chart);
}
async function boot(){
  const fonts=Promise.all([document.fonts.load('16px Atlas','星'),document.fonts.load('26px Brush','学')]);
  setScript();size();calendar();
  heavens.draw(Date.now(),true);
  // 星表失败时仍可游览浑天仪。下载和栅格化与场景预热并行。
  void heavens.load();
  await fonts.catch(()=>{});
  try{
    paint=await createSky(sky,f,guardians.flow);
    stage.dataset.renderer='webgl2';chart.hidden=true;
    // 起镜前实际绘制一次所有材质，避免在第一次穿环时编译字带程序。
    f.intro=6.35;camera(f);f.draw.fill(1);paint(f);
  }catch(error){console.warn('WebGL2',error);useFallback()}
  micro.preloadFilm(f);
  // 远方地貌在开场前完成分帧预备，点击时只切换已完成的画布，不再阻塞跃迁。
  await micro.preloadFar(f);
  const tick=()=>{calendar();window.setTimeout(tick,60000-Date.now()%60000)};
  window.setTimeout(tick,60000-Date.now()%60000);
  // 预合成一次山景、字形和印章。留在各自的合成层上，直到片尾。
  f.intro=duration;camera(f);placeLabels();
  intro(0);
  frame.style.opacity='1';
  await Promise.all([...stage.querySelectorAll('img')].filter(im=>!im.closest('.range')).map(im=>im.decode().catch(()=>{})));
  render(0);stage.dataset.ready='';
  // 字形与山景已经进入合成器，等待 GPU 完成首个提交后再开始计时。
  if(!reduce&&!skipRequested){
    // 按真实合成间隔和排队延迟判断预热，另设墙钟兜底，避免后台暂停 rAF 后一直等加载星。
    await new Promise<void>(resolve=>{
      let stable=0,previous=0,raf=0;
      const done=()=>{cancelAnimationFrame(raf);clearTimeout(timer);resolve()};
      const timer=window.setTimeout(done,2400);
      const warm=(now:number)=>{
        stable=now-previous<22&&performance.now()-now<14?stable+1:0;previous=now;
        if(stable>=16||skipRequested||reduce){done();return}
        render(0);raf=requestAnimationFrame(warm);
      };
      raf=requestAnimationFrame(warm);
    });
  }
  ready=true;
  if(skipRequested||reduce)skip();
  else{openingLight.begin();intro(0)}
  render(0);
  if(returnIndex>=0)labels[returnIndex].focus({preventScroll:true});
  if(direct){
    scrollTo(0,0);
    if(directWorld>=0){
      enter(directWorld);
      clock=1;
      // 分享直达没有上一幅题诗。零时长首帧先换好题名，再发布到达状态并撤下加载星。
      showDetail(directWorld,0,true);
      render(0);
    }
    else if(isDirection(directCard))guardians.open(directCard);
  }
  seed.hidden=true;
  if(directTool){
    const url=new URL(location.href);url.searchParams.delete('tool');history.replaceState(history.state,'',url);
    // 由文章页过来时保留用户手动开声的选择权。
    if(directTool==='radio')el('radio-play').focus();else jump(directTool);
  }
  descent(stage,motion,()=>paused);
  requestAnimationFrame(loop);
}
void boot();
