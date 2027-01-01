import {lodges} from './catalog';
import type {Frame} from './math';

type Catalog={stars:{x:number;y:number;mag:number}[];lines:Record<string,number[][]>};
type Album={sighted:(name:string)=>string|undefined;observe:(name:string)=>void};
type Label=[string,number];

// 星图底图、指针命中和放大镜共用当前恒星时与极距。镜边的星也可选，不限制为宿内成员。
export function telescope(chart:HTMLCanvasElement,f:Frame,album:Album,choose:(name:string)=>void){
  const el=(id:string)=>document.getElementById(id)!;
  const glass=el('eyepiece') as HTMLCanvasElement,pen=glass.getContext('2d')!;
  const toggle=el('scope-toggle') as HTMLButtonElement,stamp=el('scope-stamp') as HTMLButtonElement;
  const info=el('scope-info'),sheet=el('almanac');
  let catalog:Catalog|undefined,names:Label[]|undefined,loading=false;
  let selected=-1,open=false,mansion='角',pointed=false;
  const groups=new Map<number,string>();
  let group:number[]=[];
  const buttons=[...el('mansions').querySelectorAll<HTMLButtonElement>('button')];
  function badges(){
    for(const b of buttons){
      const name=b.textContent!;
      b.toggleAttribute('data-found',!!album.sighted(name));
    }
    el('scope-count').textContent=buttons.filter(b=>b.hasAttribute('data-found')).length+' / 28';
  }
  function attach(data:Catalog){
    catalog=data;toggle.disabled=false;
    for(const name of lodges)for(const i of data.lines[name].flat())groups.set(i,name);
    badges();
  }
  async function loadNames(){
    if(!catalog||loading||names)return;
    loading=true;
    try{
      const res=await fetch(import.meta.env.BASE_URL.replace(/\/?$/,'/')+'sky/names.bin');
      if(!res.ok||!res.body)throw Error('星名不可用');
      const labels=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).json();
      if(labels.length!==catalog.stars.length)throw Error('星表版本不符');
      names=labels;
    }catch{names=undefined}
    loading=false;describe();
  }
  function describe(){
    if(!open||selected<0)return;
    const name=groups.get(selected);
    const label=names?.[selected];
    el('scope-name').textContent=label?.[0]??(loading?'查找星名…':'星名暂不可用');
    el('magnitude').textContent=(name?name+'宿 · ':'')+'视星等 '+(label?.[1]??catalog!.stars[selected].mag).toFixed(2);
    const seen=name&&album.sighted(name);
    stamp.disabled=!name||!!seen;
    stamp.textContent=!name?'宿外星':seen?'已打卡':'打卡 '+name+'宿';
    el('scope-next').textContent=group.includes(selected)?'下一星 ›':'回到'+mansion+'宿';
  }
  function draw(){
    if(!open||!catalog||selected<0)return;
    const star=catalog.stars[selected],a=f.spin,n=chart.width;
    const u=.5+.283*(star.x*Math.cos(a)-star.y*Math.sin(a));
    const v=.5+.283*(star.x*Math.sin(a)+star.y*Math.cos(a));
    // 放大镜中心直接对准原星，超过盘缘时平移镜圈而保留十字准星。
    const r=.186,zoom=2.8;
    const x=Math.min(1-r,Math.max(r,u)),y=Math.min(1-r,Math.max(r,v));
    const dim=glass.width,d=dim/2,span=2*r/zoom,px=(u-x)*d/r,py=(v-y)*d/r;
    glass.style.left=x*100+'%';glass.style.top=y*100+'%';
    pen.fillStyle='#071326';pen.fillRect(0,0,dim,dim);
    pen.drawImage(chart,0,0,n,n,d+px-u*dim/span,d+py-v*dim/span,dim/span,dim/span);
    pen.save();pen.translate(d+px,d+py);pen.strokeStyle='#ffe3a2';pen.lineWidth=2;
    pen.beginPath();pen.arc(0,0,24,0,Math.PI*2);
    for(let j=0;j<4;j++){pen.rotate(Math.PI/2);pen.moveTo(0,32);pen.lineTo(0,68)}
    pen.stroke();pen.restore();
    pen.save();pen.translate(d,d);pen.strokeStyle='#f0cb8399';pen.lineWidth=1.5;pen.beginPath();
    for(let j=0;j<72;j++){pen.rotate(Math.PI/36);pen.moveTo(0,d-5);pen.lineTo(0,d-(j%6?12:22))}
    pen.stroke();pen.restore();
  }
  function focus(name:string){
    if(!catalog)return;
    mansion=name;group=[...new Set(catalog.lines[name].flat())];
    if(!pointed)selected=group[0];
    describe();draw();
  }
  function aim(i:number){
    selected=i;
    const name=groups.get(i);
    if(name&&name!==mansion){
      pointed=true;choose(name);pointed=false;
    }else{describe();draw()}
  }
  // 镜内也按放大后的像素反投影，手指与鼠标点到的星即为读数目标。
  function pick(e:PointerEvent|MouseEvent){
    if(!catalog||!open)return;
    const rect=chart.getBoundingClientRect(),glassRect=glass.getBoundingClientRect();
    let x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height;
    const a=f.spin,star=catalog.stars[selected];
    if(Math.hypot(e.clientX-glassRect.x-glassRect.width/2,e.clientY-glassRect.y-glassRect.height/2)<glassRect.width/2){
      const u=.5+.283*(star.x*Math.cos(a)-star.y*Math.sin(a));
      const v=.5+.283*(star.x*Math.sin(a)+star.y*Math.cos(a));
      x=u+(x-u)/2.8;y=v+(y-v)/2.8;
    }
    const dx=x-.5,dy=y-.5;
    const sx=(dx*Math.cos(a)+dy*Math.sin(a))/.283,sy=(dy*Math.cos(a)-dx*Math.sin(a))/.283;
    let distance=Infinity,best=-1;
    for(const [i,s] of catalog.stars.entries()){
      if(s.x*s.x+s.y*s.y>1.64**2)continue;
      const d=(s.x-sx)**2+(s.y-sy)**2;
      if(d<distance){distance=d;best=i}
    }
    if(best>=0)aim(best);
  }
  chart.onclick=pick;
  chart.onpointermove=e=>{if(open&&e.buttons===1&&e.pointerType!=='mouse')pick(e)};
  function set(value:boolean){
    open=value;sheet.toggleAttribute('data-scope',open);
    toggle.setAttribute('aria-pressed',String(open));
    glass.hidden=info.hidden=!open;
    if(open){void loadNames();badges();focus(mansion);sheet.scrollTop=0}
  }
  toggle.onclick=()=>set(!open);
  el('scope-next').onclick=()=>aim(group[(group.indexOf(selected)+1)%group.length]);
  stamp.onclick=()=>{
    const name=groups.get(selected);
    if(!name)return;
    album.observe(name);badges();describe();
  };
  sheet.addEventListener('close',()=>set(false));
  window.addEventListener('storage',()=>{if(sheet.hasAttribute('open')){badges();describe()}});
  return {attach,focus,draw,badges};
}
