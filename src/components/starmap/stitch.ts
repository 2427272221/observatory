import {patterns,type Pair} from './catalog';
import {nodeAt,random,tau,type Frame} from './math';
import {day} from './dates';

const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const key='observatory:constellations:v1';
const stars=patterns.flatMap((p,i)=>p.points.map((_,j):Pair=>[i,j]));
type Drawing={name:string;path:number[];shape:Pair[];created:string;visible:boolean};
const validName=(s:unknown):s is string=>typeof s==='string'&&!!s.trim()&&[...s].length<=8;
const valid=(d:Drawing)=>d&&validName(d.name)&&typeof d.visible==='boolean'&&typeof d.created==='string'
  &&Array.isArray(d.path)&&d.path.length>1&&d.path.every(i=>Number.isInteger(i)&&stars[i])
  &&new Set(d.path).size>1&&Array.isArray(d.shape)&&d.shape.length===d.path.length
  &&d.shape.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&n>=0&&n<=1));

// 连线跟随三维星位。卡面保留命名时的视角，换屏、旋转或缩放都不会重排图案。
function fit(points:Pair[]):Pair[]{
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  const max=Math.max(1,w,h);
  return points.map(([u,v])=>[.5+(u-x-w/2)*.96/max,.5+(v-y-h/2)*.96/max]);
}
function stroke(c:CanvasRenderingContext2D,shape:Pair[],size:number){
  c.save();c.lineWidth=size/240;c.lineJoin='round';c.strokeStyle='#f0ce87';
  c.beginPath();for(const [x,y] of shape)c.lineTo(x*size,y*size);c.stroke();
  c.fillStyle='#fff1c2';c.shadowColor='#ffc74c';c.shadowBlur=.023*size;
  for(const [x,y] of shape){c.beginPath();c.arc(x*size,y*size,.012*size,0,tau);c.fill()}
  c.restore();
}
function postcard(d:Drawing){
  const sheet=get<HTMLCanvasElement>('own-print'),c=sheet.getContext('2d')!;
  const sky=c.createRadialGradient(540,765,32,540,775,920);
  sky.addColorStop(0,'#1e3f54');sky.addColorStop(.69,'#0b1d35');sky.addColorStop(1,'#050c1c');
  c.fillStyle=sky;c.fillRect(0,0,1080,1620);
  const rng=random(1592);
  for(let i=0;i<1300;i++){
    c.fillStyle='rgba(255,234,184,'+(.15+.65*rng())+')';
    const r=.5+2*rng()**4;c.fillRect(1080*rng(),1620*rng(),r,r);
  }
  c.strokeStyle='#e5bb755f';c.lineWidth=2;
  for(const inset of [42,54])c.strokeRect(inset,inset,1080-2*inset,1620-2*inset);
  for(const r of [338,411,428,439]){
    c.beginPath();c.arc(540,750,r,0,tau);c.stroke();
  }
  c.save();c.translate(540,750);c.fillStyle='#edcc87';
  for(let i=0;i<120;i++){c.rotate(tau/120);c.fillRect(-1,411,2,i%5?7:18)}
  c.restore();
  c.save();c.translate(235,445);stroke(c,d.shape,610);c.restore();
  c.textAlign='center';c.fillStyle='#f5d498';c.font='34px Atlas, serif';
  c.fillText('观 星 台　·　私 藏 星 图',540,166);
  c.fillStyle='#fff2cf';c.font='88px Brush, KaiTi, serif';c.fillText(d.name,540,1336,900);
  c.fillStyle='#edc87e';c.font='28px Atlas, serif';c.fillText(d.created+'　·　'+new Set(d.path).size+' 星',540,1411);
  c.fillStyle='#b13b28';c.fillRect(470,1458,140,61);c.strokeStyle='#f1c38a';c.strokeRect(475,1463,130,51);
  c.fillStyle='#fff0cd';c.font='bold 28px Georgia, serif';c.fillText('pub.kk',540,1498);
  const save=get<HTMLAnchorElement>('own-save');
  save.download='观星台-'+d.name+'.png';save.href=sheet.toDataURL('image/png');
  get<HTMLDialogElement>('my-card').showModal();
}

export function stitch(f:Frame,invalidate:()=>void,openBook:()=>void){
  const stage=get('stage'),layer=document.querySelector<SVGSVGElement>('#threads')!;
  const help=get('stitch-help'),bar=get('stitch-bar'),mine=get('own-list');
  const dialog=get<HTMLDialogElement>('naming'),input=get<HTMLInputElement>('star-name');
  const error=get('line-error'),start=get('connect-stars');
  let drawings:Drawing[]=[],path:number[]=[],positions:Pair[]=[],active=false,blocked=false;
  let prior='',last=-1,lastAt=0;
  function read(){
    try{
      const values=JSON.parse(localStorage.getItem(key)??'[]');
      if(!Array.isArray(values)||!values.every(valid))throw Error();
      drawings=values;blocked=false;
    }catch{drawings=[];blocked=true}
  }
  function change(next:Drawing[]){
    try{
      if(blocked)throw Error();
      localStorage.setItem(key,JSON.stringify(next));drawings=next;list();invalidate();return true;
    }catch{
      get('own-note').textContent=error.textContent='未能保存，请检查本地存储权限和可用空间。';
      return false;
    }
  }
  function list(){
    get('own-count').textContent=drawings.length+' 幅 ›';
    get('own-note').textContent=blocked?'无法读取本地星座。':drawings.length?'星图上的淡金线随星位移动。':'先去星图点「连星」，为两颗以上的星牵线。';
    mine.replaceChildren(...drawings.map((d,i)=>{
      const item=document.createElement('li'),figure=document.createElement('canvas');
      figure.width=figure.height=180;const c=figure.getContext('2d')!;c.translate(12,12);stroke(c,d.shape,156);
      const label=document.createElement('strong');label.textContent=d.name;
      const meta=document.createElement('small');meta.textContent=d.created+' · '+new Set(d.path).size+' 星';label.append(meta);
      const actions=document.createElement('div');
      const button=(name:string,fn:(b:HTMLButtonElement)=>void)=>{
        const b=document.createElement('button');b.textContent=name;b.onclick=()=>fn(b);actions.append(b);return b;
      };
      const toggle=button(d.visible?'已显示':'已隐藏',()=>change(drawings.map((a,j)=>i===j?{...a,visible:!d.visible}:a)));
      toggle.setAttribute('aria-pressed',String(d.visible));
      button('分享卡',()=>postcard(d));
      button('删除',b=>{
        if(b.textContent==='确认删除'){change(drawings.filter((_,j)=>i!==j));return}
        b.textContent='确认删除';b.onblur=()=>b.textContent='删除';
      });
      item.append(figure,label,actions);return item;
    }));
  }
  const spots=stars.map(([i,j],n)=>{
    const point=document.createElementNS(layer.namespaceURI,'circle') as SVGCircleElement;
    point.setAttribute('r','4');point.setAttribute('data-star',String(n));
    const name=document.createElementNS(layer.namespaceURI,'title');name.textContent=patterns[i].name+' · '+(j+1);
    point.setAttribute('role','button');
    point.setAttribute('aria-label',name.textContent);
    point.tabIndex=n===0?0:-1;
    point.onkeydown=e=>{
      const step=['ArrowDown','ArrowRight'].includes(e.key)?1:['ArrowUp','ArrowLeft'].includes(e.key)?-1:0;
      if(step||e.key==='Home'||e.key==='End'){
        e.preventDefault();
        const i=e.key==='Home'?0:e.key==='End'?spots.length-1:(n+step+spots.length)%spots.length;
        point.tabIndex=-1;spots[i].tabIndex=0;spots[i].focus({preventScroll:true});
      }else if(e.key==='Enter'||e.key===' '){
        e.preventDefault();
        if(path.at(-1)!==n){path.push(n);update()}
      }
    };
    point.append(name);return point;
  });
  function update(){
    const count=new Set(path).size;
    help.textContent=(count?count+' 星 · ':'')+'依次点星，双击结束 · 方向键选星，回车连线';
    get<HTMLButtonElement>('undo-point').disabled=!path.length;
    get<HTMLButtonElement>('finish-line').disabled=count<2;
    invalidate();
  }
  function stop(){
    if(!active)return;
    active=false;path=[];last=-1;stage.removeAttribute('data-stitch');
    bar.hidden=true;start.setAttribute('aria-pressed','false');
    start.focus({preventScroll:true});
    get('beads').replaceChildren();get('draft').setAttribute('d','');dialog.close();invalidate();
  }
  function begin(){
    if(active){stop();return}
    active=true;stage.setAttribute('data-stitch','');
    bar.hidden=false;start.setAttribute('aria-pressed','true');input.value='';
    get('beads').replaceChildren(...spots);update();
    layer.setAttribute('aria-hidden','false');
    spots.find(s=>s.tabIndex===0)?.focus({preventScroll:true});
  }
  function finish(){
    if(!active||dialog.open||new Set(path).size<2)return;
    error.textContent='';dialog.showModal();input.focus();
  }
  layer.onclick=e=>{
    if(!active)return;
    const r=layer.getBoundingClientRect();
    let best=matchMedia('(pointer:coarse)').matches?24:17,found=-1;
    positions.forEach(([x,y],i)=>{
      const distance=Math.hypot(e.clientX-r.x-x,e.clientY-r.y-y);
      if(distance<best){best=distance;found=i}
    });
    if(found<0)return;
    const now=performance.now();
    if(last===found&&now-lastAt<425){finish();return}
    last=found;lastAt=now;
    if(path.at(-1)!==found){path.push(found);update()}
  };
  layer.ondblclick=finish;
  get('undo-point').onclick=()=>{last=-1;path.pop();update()};
  get('finish-line').onclick=finish;
  get('stop-line').onclick=stop;
  get('revise').onclick=()=>dialog.close();
  get('own-close').onclick=()=>get<HTMLDialogElement>('my-card').close();
  input.oninput=()=>{
    if([...input.value].length>8)input.value=[...input.value].slice(0,8).join('');
    error.textContent='';
  };
  dialog.querySelector('form')!.onsubmit=e=>{
    e.preventDefault();
    const name=input.value.trim();
    if(!validName(name)){error.textContent='请输入一至八个字。';return}
    if(new Set(path).size<2)return;
    const shape=fit(path.map(i=>positions[i]));
    read();
    if(!change([{name,path,shape,created:day(new Date()),visible:true},...drawings]))return;
    stop();openBook();
  };
  window.addEventListener('storage',e=>{
    if(!e.key||e.key===key){read();list();invalidate()}
  });
  read();list();
  function draw(show:boolean){
    const render=show&&(active||drawings.some(d=>d.visible));
    if(layer.getAttribute('aria-hidden')!==String(!render))layer.setAttribute('aria-hidden',String(!render));
    if(!render)return;
    positions=stars.map(([i,j])=>{const [x,y]=nodeAt(f,i,j);return [Math.round(x*4)/4,Math.round(y*4)/4]});
    const line=(indices:number[])=>indices.length?'M'+indices.map(k=>positions[k].join(' ')).join('L'):'';
    const gold=drawings.filter(d=>d.visible).map(d=>line(d.path)).join('');
    if(gold!==prior){get('gilding').setAttribute('d',gold);prior=gold}
    if(!active)return;
    get('draft').setAttribute('d',line(path));
    for(const [i,point] of spots.entries()){
      point.setAttribute('cx',String(positions[i][0]));point.setAttribute('cy',String(positions[i][1]));
      point.classList.toggle('joined',path.includes(i));
    }
  }
  return {begin,stop,draw,get active(){return active}};
}
