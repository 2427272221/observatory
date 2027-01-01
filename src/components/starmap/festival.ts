import {festivalAt,type Feast} from './festival-date';
import {random,tau} from './math';

const festivalLines:Record<Feast,string>={
  元宵:'猜中了吗？水里那盏圆灯，是天上的月亮。',
  中秋:'留了一块月饼，等你来分这一轮月。',
  除夕:'旧岁的最后一盏灯，送你平安到新年。',
  跨年:'数到第一朵烟花，把新年的心愿放进河里吧。'
};

// 一次画好花灯与倒影，水流只改变这些小底片的位置。
function floatLight(hue:number){
  const tile=document.createElement('canvas');tile.width=112;tile.height=136;
  const ink=tile.getContext('2d')!;
  ink.translate(56,52);
  const halo=ink.createRadialGradient(0,0,1,0,0,55);
  halo.addColorStop(0,'#ffdc87');halo.addColorStop(.2,'#ff9f3bac');halo.addColorStop(.48,'#ff6c2436');halo.addColorStop(1,'#ff511400');
  ink.fillStyle=halo;ink.fillRect(-56,-52,112,110);
  for(let i=-2;i<=2;i++){
    ink.save();ink.rotate(i*.64);
    ink.fillStyle='hsl('+hue+' 92% '+(64-Math.abs(i)*6)+'%)';
    ink.beginPath();ink.moveTo(0,11);ink.quadraticCurveTo(-12,-2,0,-21);ink.quadraticCurveTo(12,-2,0,11);ink.fill();
    ink.restore();
  }
  ink.fillStyle='#fffbbe';ink.beginPath();ink.ellipse(0,-7,3,10,0,0,tau);ink.fill();
  for(let j=0;j<10;j++){
    ink.globalAlpha=.72-j*.07;
    ink.fillStyle=j%3?'#ffb14f':'#fff5a0';
    ink.fillRect(Math.sin(j*4)*4-11+j,14+j*6,22-j*1.8,j%2?1.5:3);
  }
  return tile;
}
function scene(canvas:HTMLCanvasElement,town:boolean){
  const c=canvas.getContext('2d')!,rng=random(245);
  // 三朵烟花共用一次预绘的升空尾焰，避免在逐帧路径分配渐变。
  const rocket=document.createElement('canvas');rocket.width=2;rocket.height=320;
  const ink=rocket.getContext('2d')!,fire=ink.createLinearGradient(0,0,0,320);
  fire.addColorStop(0,'#ffde92');fire.addColorStop(1,'#f1893c00');
  ink.fillStyle=fire;ink.fillRect(0,0,2,320);
  const tiles=[floatLight(13),floatLight(28),floatLight(42)];
  const lights=Array.from({length:138},()=>({u:rng(),v:rng()**2,k:rng(),tile:tiles[Math.floor(rng()*3)]})).sort((a,b)=>a.v-b.v);
  const sparks=Array.from({length:76},(_,i)=>{const a=i*tau/76,r=.38+rng()*.65;return [Math.sin(a)*r,Math.cos(a)*r,rng()]});
  const colors=['#ffdf80','#ff9697','#97e6dc','#ffe9ab'];
  let w=0,h=0;
  function size(){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const ratio=Math.min(devicePixelRatio,1.65,Math.sqrt(1020000/(width*height)));
    w=canvas.width=Math.round(width*ratio);
    h=canvas.height=Math.round(height*ratio);
  }
  function paint(t:number){
    if(!w)size();
    if(!w)return;
    const unit=Math.min(w,h);
    c.clearRect(0,0,w,h);
    for(const {u,v,k,tile} of lights){
      const x=(u+t*(.0025+.005*v))%1;
      const y=(town?.69:.814)+v*(town?.26:.166);
      const size=(.016+.039*v+.013*k)*unit;
      c.globalAlpha=.67+.26*Math.cos(k*19+2*t);
      c.drawImage(tile,w*(.5+(x-.5)*(.36+.63*v))-.5*size,h*y+Math.sin(t*1.43+k*11)*2-.46*size,size,size*1.22);
    }
    for(let j=0;j<3;j++){
      const time=t+1.75+j*1.37,round=Math.floor(time/4.1),age=time%4.1;
      const x=w*([.253,.716,.502][j]+.062*Math.sin(round*4+j));
      const y=h*([.28,.37,.23][j]+.054*Math.cos(round*6+j));
      const r=unit*(j===2?.132:.191);
      if(age<.7){
        const rise=y+(h*.79-y)*(1-age/.7)**2;
        c.globalAlpha=.89;c.drawImage(rocket,x,rise,2,.14*h);
        continue;
      }
      const a=age-.7;
      if(a>2.65)continue;
      c.strokeStyle=colors[(round+j)%4];c.lineWidth=Math.max(1,unit*.00165);
      const out=1-Math.exp(-a*2.18),trail=1-Math.exp(-Math.max(0,a-.085)*2.18);
      c.beginPath();
      for(const [vx,vy,k] of sparks){
        if(a>1.34+k*1.24)continue;
        c.moveTo(x+r*vx*trail,y+r*(vy*trail+.112*(a-.07)**2));
        c.lineTo(x+r*vx*out,y+r*(vy*out+.112*a*a));
      }
      c.globalAlpha=.95*(1-a/2.65)**1.25;c.stroke();
      c.fillStyle='#fff6bd';
      for(const [vx,vy,k] of sparks){
        if(a>1.34+k*1.24)continue;
        c.globalAlpha=Math.max(0,(1-a/2.65)*(.72+.28*Math.cos(18*a+19*k)));
        c.fillRect(x+r*vx*out,y+r*(vy*out+.112*a*a),2.3,2.3);
      }
    }
  }
  return {size,paint};
}

export function illuminations(say:(line:string,caption:string)=>void,still:()=>boolean){
  const get=(id:string)=>document.getElementById(id)!;
  const stage=get('stage'),menu=get('festival-menu'),toggle=get('festival-toggle'),panel=get('festival-options');
  const options=[...panel.querySelectorAll<HTMLButtonElement>('[data-feast]')];
  const surfaces=[get('festival-sky'),get('festival-river')] as HTMLCanvasElement[];
  let views:ReturnType<typeof scene>[]=[];
  let choice:Feast|'auto'|'off'='auto',active:Feast|undefined,queued=false;
  let time=0,last=0,raf=0;
  function frame(now:number){
    raf=0;
    if(!active||document.hidden||document.querySelector('dialog[open]'))return;
    const y=scrollY,h=innerHeight;
    const above=y<h&&stage.dataset.mode==='explore'&&!stage.dataset.world;
    const below=y>0&&y<h*2;
    if(!above&&!below)return;
    if(last)time+=Math.min(.08,(now-last)*.001);
    last=now;
    if(above)views[0].paint(time);
    if(below)views[1].paint(time);
    if(!still())raf=requestAnimationFrame(frame);
  }
  function wake(){
    if(!active||raf)return;
    last=0;raf=requestAnimationFrame(frame);
  }
  function resize(){for(const view of views)view.size();wake()}
  function announce(){
    if(!active||!queued||stage.dataset.mode!=='explore'||stage.dataset.world||scrollY>innerHeight*.5||document.hidden)return;
    if(!get('watch-hint').hidden)return;
    queued=false;say(festivalLines[active],active+'灯会');
  }
  function update(now:Date,chosen=false){
    const next=choice==='auto'?festivalAt(now):choice==='off'?undefined:choice;
    if(active===next&&!chosen)return;
    active=next;
    for(const b of options)b.setAttribute('aria-pressed',String(b.dataset.feast===choice));
    for(const canvas of surfaces)canvas.hidden=!active;
    toggle.title=active?active+'灯会 · '+(choice==='auto'?'当晚':'预览'):'节日灯会预览';
    toggle.setAttribute('aria-label',toggle.title);
    get('feast-face').textContent=active||'灯会';
    queued=!!active;
    if(active){
      stage.dataset.festival=active;
      if(!views.length)views=surfaces.map((surface,i)=>scene(surface,i===1));
      resize();announce();
    }else{
      delete stage.dataset.festival;
      if(get('watch-words').querySelector('small')!.textContent?.endsWith('灯会'))get('watch-words').hidden=true;
    }
  }
  function close(focus=false){
    panel.hidden=true;toggle.setAttribute('aria-expanded','false');
    if(focus)toggle.focus({preventScroll:true});
  }
  toggle.onclick=()=>{
    if(!panel.hidden){close();return}
    panel.hidden=false;toggle.setAttribute('aria-expanded','true');
    options.find(b=>b.dataset.feast===choice)?.focus({preventScroll:true});
  };
  for(const b of options)b.onclick=()=>{
    choice=b.dataset.feast as typeof choice;
    close(true);get('watch-hint').hidden=true;update(new Date(),true);
  };
  menu.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='Escape')close(true);
    if(!panel.hidden&&['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();
      const i=options.indexOf(document.activeElement as HTMLButtonElement);
      options[(i+options.length+(e.key==='ArrowUp'?-1:1))%options.length].focus();
    }
  };
  const leave=(e:Event)=>{if(!panel.hidden&&!menu.contains(e.target as Node))close()};
  document.addEventListener('pointerdown',leave,true);document.addEventListener('focusin',leave);
  const observe=new MutationObserver(()=>{wake();announce()});
  observe.observe(stage,{attributes:true,attributeFilter:['data-mode','data-world']});
  observe.observe(get('watch-hint'),{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('close',wake,true);
  window.addEventListener('scroll',wake,{passive:true});
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',wake);
  return {update,wake};
}
