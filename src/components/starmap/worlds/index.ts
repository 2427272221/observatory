import type { Id, Pair } from '../catalog';
import { clamp, tau, type Frame } from '../math';
import { plate, type Scene } from './ink';
import { lights } from './light';
import { circuit } from './circuit';
import { nebula } from './nebula';
import { film } from './film';
import type {Playback} from '../player';
import { vinylPlanet } from './vinyl';
import { scrollPlates } from './scrolls';
import { town } from './town';
import { earth } from './earth';

const artists={make:circuit,research:nebula,image:film,sound:vinylPlanet,text:scrollPlates,life:town,far:earth};
type World=keyof typeof artists;
export const isMicro=(id:Id):id is World=>id in artists;
export type Entry={title:string;href:string;point:{x:number;y:number};brightness:number;cover:string};

export function worlds(attachRoof:()=>void,playback:(still:boolean)=>Playback){
  const root=document.getElementById('micro')!;
  const art=document.getElementById('artwork')!;
  const pins=document.getElementById('pins')!;
  const sheets=document.getElementById('sheets')!;
  const status=document.getElementById('sheet')!;
  let scene:Scene|undefined,id:World,entries:Entry[]=[];
  let live:ReturnType<typeof lights>|undefined;
  let width=0,height=0,sheet=0;
  let links:{node:HTMLAnchorElement;index:number}[]=[];
  let pressed:Pair|undefined;
  // 天文星表异步就绪、整分钟校时和天空切换只影响上层。静止的境内光点
  // 只在底片、朝向、按下位置或键盘焦点改变时才需要重新提交。
  let lastX=NaN,lastY=NaN,lastScale=NaN;
  let frozen=false,frozenFocus=-1;
  let drag:{x:number;y:number;pointer:number}|undefined;
  type CachedFrame={base:HTMLCanvasElement;scene:Scene;w:number;h:number;ratio:number};
  let farFrame:CachedFrame|undefined;
  let farPending:Promise<CachedFrame>|undefined;

  type Rolls={layers:HTMLCanvasElement[];open:()=>Scene};
  let rolls:{w:number;h:number;ratio:number;art:Rolls}|undefined;
  let ticket=0;
  function matchRolls(w:number,h:number){
    if(rolls?.w===w&&rolls.h===h&&rolls.ratio===Math.min(devicePixelRatio,2))return rolls.art;
  }
  function warmText(f:Frame,prime:()=>void){
    const {w,h}=f,ratio=Math.min(devicePixelRatio,2);
    if(matchRolls(w,h)||!live)return;
    const mark=++ticket,{pen,layer}=live;
    let job:ReturnType<typeof scrollPlates>|undefined;
    // 每个空闲帧只提交一张纹理。快照促使浏览器落实延迟绘制，不读回像素。
    const next=async()=>{
      if(mark!==ticket||f.w!==w||f.h!==h||Math.min(devicePixelRatio,2)!==ratio)return;
      try{
        if(!job){
          job=scrollPlates(plate(w,h,pen,true));
          if(!scene){
            if(layer.width!==Math.round(w*ratio))layer.width=Math.round(w*ratio);
            if(layer.height!==Math.round(h*ratio))layer.height=Math.round(h*ratio);
            prime();
          }
          schedule();return;
        }
        const piece=job.next();
        if(piece.done){rolls={w,h,ratio,art:piece.value};return}
        if(typeof createImageBitmap==='function')(await createImageBitmap(piece.value)).close();
        schedule();
      }catch{/* 低内存、画布丢失等情况交给实际入场绘制。 */}
    };
    function schedule(){
      requestAnimationFrame(()=>{
        if(typeof requestIdleCallback==='function')requestIdleCallback(next,{timeout:140});
        else void next();
      });
    }
    schedule();
  }

  // 雪原与 1.3 万粒星尘是程序绘制的静帧。起镜前在独立画布上完成栅格化，
  // 首次进入只挂载这块底片。不同尺寸只保留最新一份。
  let filmFrame:{base:HTMLCanvasElement;scene:Scene;w:number;h:number;ratio:number}|undefined;
  function preloadFilm({w,h}:Frame){
    const ratio=Math.min(devicePixelRatio,2);
    if(filmFrame&&filmFrame.w===w&&filmFrame.h===h&&filmFrame.ratio===ratio)return filmFrame;
    live??=lights();
    const p=plate(w,h,live.pen,true);
    filmFrame={base:p.paper.canvas,scene:film(p),w,h,ratio};
    return filmFrame;
  }
  function preloadFar({w,h}:Frame){
    const ratio=Math.min(devicePixelRatio,2);
    if(farFrame&&farFrame.w===w&&farFrame.h===h&&farFrame.ratio===ratio)return Promise.resolve(farFrame);
    if(farPending)return farPending;
    live??=lights();
    const p=plate(w,h,live.pen,true);
    farPending=earth(p).then(scene=>{
      const frame={base:p.paper.canvas,scene,w,h,ratio};
      farFrame=frame;farPending=undefined;
      return frame;
    });
    return farPending;
  }
  function farPlaceholder(p:Frame){
    const ratio=Math.min(devicePixelRatio,2);
    const plateFrame=plate(p.w,p.h,live!.pen,true);
    const {paper:c,w,h,unit}=plateFrame;
    nightPlaceholder(c,w,h);
    const slots:Pair[]=[
      [.142*w,.715*h],[.32*w,.551*h],[.427*w,.735*h],
      [.586*w,.533*h],[.733*w,.681*h],[.882*w,.584*h]
    ];
    const r=Math.min(w,h)*.42;
    c.save();c.strokeStyle='#8eb4df99';c.lineWidth=1.2*unit;c.beginPath();c.arc(w*.535,h*.78,r,Math.PI,tau);c.stroke();c.restore();
    return {base:plateFrame.paper.canvas,scene:{slots,draw(){live!.pen.begin(true);live!.pen.end()}},w:p.w,h:p.h,ratio};
  }
  function nightPlaceholder(c:CanvasRenderingContext2D,w:number,h:number){
    const gradient=c.createLinearGradient(0,0,0,h);
    for(const [i,color] of ['#030817','#0d1c3a','#132a48','#020b18'].entries())gradient.addColorStop(i/3,color);
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
  }
  function layout(f:Frame){
    pressed=undefined;frozen=false;
    lastScale=NaN;width=f.w;height=f.h;
    live??=lights();
    const {layer,pen}=live;
    if(id==='text'){
      ticket++;
      let sheets=matchRolls(width,height);
      if(!sheets){
        const p=plate(width,height,pen,true),job=scrollPlates(p);
        let piece=job.next();
        while(!piece.done)piece=job.next();
        sheets=piece.value;
        rolls={w:width,h:height,ratio:p.ratio,art:sheets};
      }
      scene=sheets.open();
      art.replaceChildren(...sheets.layers,layer);
    }else if(id==='image'){
      const cached=preloadFilm(f);
      scene=cached.scene;
      art.replaceChildren(cached.base,layer);
    }else if(id==='far'){
      const ratio=Math.min(devicePixelRatio,2);
      const cached=farFrame&&farFrame.w===width&&farFrame.h===height&&farFrame.ratio===ratio;
      if(cached){
        scene=farFrame!.scene;
        art.replaceChildren(farFrame!.base,layer);
      }else{
        const placeholder=farPlaceholder(f);
        scene=placeholder.scene;
        art.replaceChildren(placeholder.base,layer);
        void preloadFar(f);
      }
    }else{
      const p=plate(width,height,pen,id==='life');
      art.replaceChildren(p.paper.canvas,layer);
      scene=id==='sound'?vinylPlanet(p,playback):artists[id](p) as Scene;
      if(id==='life')attachRoof();
    }
    const base=art.firstElementChild as HTMLCanvasElement;
    if(layer.width!==base.width)layer.width=base.width;
    if(layer.height!==base.height)layer.height=base.height;
    pins.dataset.world=id;
  }
  function paginate(page:number){
    frozen=false;
    if(!scene)return;
    const count=scene.slots.length;
    const pages=Math.ceil(entries.length/count);
    sheet=pages?(page+pages)%pages:0;
    sheets.hidden=pages<2;
    status.textContent=pages>1?(sheet+1)+' / '+pages:'';
    const free=scene.slots.map((_,i)=>i);
    links=entries.slice(sheet*count,(sheet+1)*count).map(item=>{
      // 从日期和标签的稳定坐标选择星位，冲突时使用下一空位。
      let index=Math.floor((item.point.x+.37*item.point.y)%1*count);
      while(!free.includes(index))index=(index+1)%count;
      free.splice(free.indexOf(index),1);
      const node=document.createElement('a');
      node.className='pin';node.href=item.href;node.setAttribute('aria-label',item.title);
      node.style.setProperty('--size',(9+item.brightness*2)+'px');
      if(id==='image'&&item.cover){
        const thumb=document.createElement('img');
        thumb.src=item.cover;thumb.alt='';thumb.decoding='async';
        node.append(thumb);
      }
      const name=document.createElement('span');
      name.textContent=item.title;node.append(name);
      return {node,index};
    });
    pins.replaceChildren(...links.map(link=>link.node));
    lastScale=NaN;
    locate();
  }
  function locate(scale=1,dx=0,dy=0){
    if(!scene||(!scene.turn&&lastScale===scale&&lastX===dx&&lastY===dy))return;
    lastScale=scale;lastX=dx;lastY=dy;
    for(const {node,index} of links){
      const [u,v]=scene.slots[index];
      const x=Math.round((width/2+(u-width/2)*scale+dx)*8)/8;
      const y=Math.round((height/2+(v-height/2)*scale+dy)*8)/8;
      node.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)';
      const pad=Math.min(124,width*.3);
      node.style.setProperty('--shift',(clamp(x,pad,width-pad)-x)+'px');
      node.classList.toggle('below',y<128);
    }
  }
  document.getElementById('prev-stars')!.onclick=()=>paginate(sheet-1);
  document.getElementById('next-stars')!.onclick=()=>paginate(sheet+1);
  art.onpointerdown=e=>{
    if(!scene?.turn||e.button||drag)return;
    drag={x:e.clientX,y:e.clientY,pointer:e.pointerId};
    art.setPointerCapture(e.pointerId);art.classList.add('held');
  };
  art.onpointermove=e=>{
    if(!drag||drag.pointer!==e.pointerId)return;
    const k=4/Math.min(width,height);
    frozen=false;
    scene?.turn?.((e.clientX-drag.x)*k,(e.clientY-drag.y)*k);
    drag.x=e.clientX;drag.y=e.clientY;
  };
  function release(){
    if(drag&&art.hasPointerCapture(drag.pointer))art.releasePointerCapture(drag.pointer);
    drag=undefined;art.classList.remove('held');
  }
  art.onlostpointercapture=art.onpointercancel=release;
  return {
    preloadFilm,warmText,
    start(target:World,items:Entry[],f:Frame){
      id=target;entries=items;
      layout(f);
      paginate(0);
      root.querySelectorAll<HTMLElement>('[data-chart]').forEach(chart=>chart.hidden=chart.dataset.chart!==id);
      root.style.opacity='0';root.hidden=false;root.inert=true;
    },
    preloadFar,
    press(x:number,y:number){pressed=[x,y];frozen=false},
    draw(f:Frame,still:boolean,arrival:number){
      if(!scene)return;
      if(f.w!==width||f.h!==height)layout(f);
      if(id==='far'&&farFrame&&farFrame.w===width&&farFrame.h===height&&scene!==farFrame.scene){
        layout(f);
      }
      if(root.style.opacity!==String(f.world))root.style.opacity=String(f.world);
      if(!f.world)return;
      const [x,y]=scene.drift&&!still?scene.drift(f.time):[0,0];
      const dx=Math.round(x*8)/8,dy=Math.round(y*8)/8;
      const scale=(scene.drift?1.024:1)+.11*(1-f.world);
      if(lastX!==dx||lastY!==dy||lastScale!==scale){
        art.style.transform=scale===1?'':'translate3d('+dx+'px,'+dy+'px,0) scale('+scale+')';
      }
      // 静止时只保留本次按下的命中位置，移动和松手不改变已点亮的线路或卷轴。
      if(!still&&id!=='life')pressed=undefined;
      const focus=links.find(link=>link.node===document.activeElement)?.index??-1;
      if(still&&frozen&&focus===frozenFocus)return;
      frozen=still&&arrival===1;frozenFocus=focus;
      scene.draw(f.time,pressed??f.cursor,still,focus,arrival);
      if(!still&&id==='life')pressed=undefined;
      locate(scale,dx,dy);
    },
    turn(key:string){
      if(!scene?.turn||root.inert)return false;
      frozen=false;
      scene.turn(key==='ArrowRight'?.15:key==='ArrowLeft'?-.15:0,
        key==='ArrowDown'?.15:key==='ArrowUp'?-.15:0);
      return true;
    },
    activate(on:boolean){
      root.inert=!on;
      if(!on)release();
    },
    clear(){
      release();root.inert=root.hidden=true;
      scene=undefined;links=[];entries=[];
      art.replaceChildren();pins.replaceChildren();
    }
  };
}
