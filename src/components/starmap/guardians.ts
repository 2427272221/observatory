import {lodges} from './catalog';
import {duration,type Frame} from './math';
import {lodgeAt} from './engraving';
import {quadrants} from './quadrants';

const compass=['east','south','west','north'] as const;
type Direction=typeof compass[number];
const order:Direction[]=['north','east','south','west'];
const seventh=(i:number)=>order[Math.floor(i/7)];
const get=(id:string)=>document.getElementById(id)!;

function direction(x:number,y:number,f:Frame){
  if(x<0||y<0||x>f.w||y>f.h||f.destination>=0||f.intro<duration)return null;
  const u=x/f.w,v=y/f.h;
  if(u<.09&&v>.3&&v<.84)return 'west';
  if(u>.91&&v>.3&&v<.84)return 'east';
  if(v<.27&&u>.26&&u<.75)return 'north';
  if(v>.72&&u>.235&&u<.76)return 'south';
  const lodge=lodgeAt(f,x,y);
  if(lodge>=0)return seventh(lodge);
  if(v<.32&&u>.26&&u<.75)return 'north';
  if(v>.7&&u>.235&&u<.76)return 'south';
  if(v>.18&&v<.88){
    if(u<.225)return 'west';
    if(u>.775)return 'east';
  }
  return null;
}

export function createGuardians(invalidate:()=>void){
  const card=get('bestiary') as HTMLDialogElement;
  const canvas=get('guardians') as HTMLCanvasElement;
  const flow=quadrants(),ctx=canvas.getContext('2d')!;
  let fallback=false,lastSpin=Infinity,lastRadius=0,lastDirection:Direction|null=null;
  const focus=get('directions'),seals=compass.map(id=>get('summon-'+id));
  let selected:Direction|null=null,fromLodge:Direction|null=null;
  // 方位的初始锚点由 CSS 指定，实际落款避开题诗、月亮、星座与控件。
  let nextLayout=-1,placed:HTMLElement|undefined;
  function arrange(node:HTMLElement,f:Frame,still:boolean){
    if(!still&&placed===node&&f.time<nextLayout)return;
    nextLayout=f.time+.32;
    const stage=get('stage').getBoundingClientRect();
    const south=node===seals[1];
    const boxes=Array.from(document.querySelectorAll<HTMLElement>(
      'header,.calendar,footer,.tools,#motto,#luna,.label,#planets span:not(.compact)'
    ),n=>{
      const b=n.getBoundingClientRect();
      // 给文字、生活多留一圈空白，包括墨底、星芒和慢速旋转的位移。
      if(south&&(n.dataset.id==='text'||n.dataset.id==='life')){
        const gap=Math.min(36,f.w*.054);
        return new DOMRect(b.x-gap,b.y-gap,b.width+gap*2,b.height+gap*2);
      }
      return b;
    }).filter(b=>b.width&&b.height);
    const w=node.offsetWidth/2,h=node.offsetHeight/2;
    const free=(x:number,y:number)=>{
      if(x<w+2||x>f.w-w-2||y<h+5||y>f.h-h-5)return false;
      x+=stage.left;y+=stage.top;
      return !boxes.some(b=>x+w+3>b.left&&x-w-3<b.right&&y+h+5>b.top&&y-h-5<b.bottom);
    };
    const current=node.getBoundingClientRect();
    if(placed===node&&free(current.left+w-stage.left,current.top+h-stage.top))return;
    placed=node;
    const x=node.offsetLeft,y=node.offsetTop;
    for(let n=0;n<34;n++){
      // 先沿小圆找最靠近原位的空白，不在标签每次平移时重新选点。
      for(let i=0;i<=n*6;i++){
        const a=i*Math.PI/(3*n||1),dx=Math.round(8*n*Math.cos(a)),dy=Math.round(8*n*Math.sin(a));
        if(free(x+dx,y+dy)){
          node.style.translate=dx+'px '+dy+'px';
          return;
        }
      }
    }
    node.style.translate='';
  }
  window.addEventListener('resize',()=>{placed=undefined});
  function choose(id:Direction|null){
    if(id===selected)return;
    selected=id;placed=undefined;
    seals.forEach((node,i)=>node.classList.toggle('lit',compass[i]===id));
    invalidate();
  }
  function open(id:Direction){
    if(card.open||focus.inert)return;
    choose(id);
    const i=order.indexOf(id)*7;
    get('beast-name').textContent=seals[compass.indexOf(id)].textContent;
    get('beast-stars').textContent=lodges.slice(i,i+7).join('　');
    const image=new Image();
    image.alt=get('beast-name').textContent+'原画';
    image.src=import.meta.env.BASE_URL.replace(/\/?$/,'/')+'art/guardians/'+id+'-full.webp';
    get('beast-art').replaceChildren(image);
    card.showModal();
  }
  get('beast-close').onclick=()=>card.close();
  card.onclick=e=>{if(e.target===card)card.close()};
  card.onclose=()=>{get('beast-art').replaceChildren();invalidate()};
  // 触屏首次在星图上松手后，浏览器可能向刚刚浮现的同位置按钮补发 click。
  // 只接收从落款本身按下的指针，键盘和辅助技术的激活不受影响。
  let pressed:EventTarget|null=null;
  document.addEventListener('pointerdown',e=>{pressed=e.target},true);
  seals.forEach((node,i)=>{
    node.onfocus=()=>choose(compass[i]);
    node.onblur=()=>{if(!card.open&&selected===compass[i])choose(null)};
    node.onclick=e=>{if(!e.detail||pressed===node)open(compass[i])};
    node.onpointerleave=e=>{
      if(e.pointerType!=='touch'&&!card.open&&!get('field').contains(e.relatedTarget as Node|null))choose(null);
    };
  });
  // 天象面板关闭后，沿用最后一次实际指向的宿。
  const mansions=get('mansions');
  function follow(e:Event){
    const s=(e.target as HTMLElement).closest('button')?.textContent;
    const i=s?lodges.indexOf(s):-1;
    if(i>=0)fromLodge=seventh(i);
  }
  for(const event of ['focusin','pointerover','click'])mansions.addEventListener(event,follow);
  get('almanac').addEventListener('close',()=>{
    if(!focus.inert&&fromLodge)choose(fromLodge);
    fromLodge=null;
  });

  return {
    card,flow,
    fallback(){fallback=true},
    clear(){choose(null);focus.inert=false},
    world(){choose(null);focus.inert=true},
    leave(){if(!card.open)choose(null)},
    hover(x:number,y:number,f:Frame){
      const id=direction(x,y,f);
      choose(id);return !!id;
    },
    tap(x:number,y:number,f:Frame,touch:boolean){
      const id=direction(x,y,f);
      if(id&&(!touch||id===selected))open(id);
      else choose(id);
    },
    update(f:Frame,dt:number,still:boolean,connect:(c:CanvasRenderingContext2D,start:number,ink:string,alpha:number)=>void){
      const light=flow.update(f,dt,selected?compass.indexOf(selected):-1,still);
      const hidden=f.travel>=.37||f.intro<5.18||(!fallback&&!selected);
      if(canvas.hidden!==hidden)canvas.hidden=hidden;
      if(hidden){lastDirection=null;return}
      const {w,h}=f,ratio=Math.min(devicePixelRatio,2);
      const resized=canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio);
      if(resized){
        canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
        ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
      }
      if(selected)arrange(seals[compass.indexOf(selected)],f,still);
      // 恒星时移动不足半像素时保留连线，不反复清空全屏画布。
      if(!fallback&&light){
        const alpha=String(light.alpha);
        if(canvas.style.opacity!==alpha)canvas.style.opacity=alpha;
        if(!resized&&lastDirection===selected&&lastRadius===f.radius&&Math.abs(lastSpin-f.spin)*f.radius<.3)return;
      }
      ctx.clearRect(0,0,w,h);
      if(fallback){canvas.style.opacity='1';flow.fallback(ctx)}
      if(selected&&light){
        connect(ctx,order.indexOf(selected)*7,light.ink,fallback?light.alpha:1);
        if(f.atlas){lastDirection=selected;lastSpin=f.spin;lastRadius=f.radius}
      }
    }
  };
}
