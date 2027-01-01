import {type Id} from './catalog';
import {clamp,mix,random,smooth,tau,type Frame} from './math';
import {brush,canvas,arc,dot,flare,halo,line,rim,type Ink} from './worlds/ink';
import {roller} from './worlds/scrolls';

// 进出共用归一化时钟，半途折返从同一帧倒放。点云和线路直接由各自的世界绘制。
type Shot={c:Ink;w:number;h:number;x:number;y:number;s:number;t:number};
const gold='#f5d390',ice='#c9e9ff';
const base=()=>document.querySelector<HTMLCanvasElement>('#artwork canvas');
function jewel(c:Ink,x:number,y:number,r:number){
  halo(c,x,y,r*4,'#ffb238ad');
  flare(c,x,y,r*1.6,gold);dot(c,x,y,r*.29,'#fffce5');
}

// 转场只裁切和旋转已经栅格化的绢、纸与星盘，避免首帧集中提交路径和渐变。
function scrollTextures(){
  const d=145;
  function texture(w:number,h:number,paint:(c:Ink)=>void){
    const image=canvas(w,h,4),c=image.getContext('2d',{willReadFrequently:true})!;
    c.scale(4,4);c.translate(w/2,h/2);paint(c);
    return image;
  }
  const silk=texture(160,290,c=>{
    const silk=c.createLinearGradient(-80,0,80,0);
    ['#ba8a4b','#11213a','#274458','#102338','#d5a957'].forEach((v,i)=>silk.addColorStop([0,.04,.47,.96,1][i],v));
    c.fillStyle=silk;c.fillRect(-80,-d,160,2*d);
    const leaf=c.createLinearGradient(0,-d,0,d);
    ['#8c6237','#eac489','#f6e8c8','#e2c993','#906134'].forEach((v,i)=>leaf.addColorStop([0,.14,.45,.87,1][i],v));
    c.fillStyle=leaf;c.fillRect(-69,-d+5,138,2*d-10);
    for(const sign of [-1,1])for(const x of [69,73,77])line(c,[[x*sign,-d],[x*sign,d]],gold,.76);
  });
  const ink=texture(136,280,c=>{
    for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(-70,160);
      for(let i=-70;i<=70;i+=2){
        const v=Math.sin(i*.084+j*1.7)*14+Math.cos(i*.22+j)*4+Math.sin(i*.84)*1.7;
        c.lineTo(i,62+v+17*j);
      }
      c.lineTo(70,160);c.fillStyle=['#77869055','#49667866','#193952ae'][j];c.fill();
    }
    for(let i=-3;i<=3;i++)line(c,[[i*19,-140],[i*19,140]],'#61443232',.4);
    for(const r of [24,38,41,58,105,108])arc(c,0,-6,r,'#1939579e',.62);
    c.strokeStyle='#88271d';c.lineWidth=1;c.strokeRect(-54,98,12,15);c.fillStyle='#ae3727';c.fillRect(-52,100,8,11);
  });
  const dial=texture(104,104,c=>{
    rim(c,0,0,42,84,'#294c65a0',7);
    c.beginPath();c.ellipse(0,0,50,14,-1,0,tau);c.strokeStyle='#a7773c';c.stroke();
    for(let i=0;i<7;i++)dot(c,34*Math.sin(i*1.7),26*Math.cos(i*1.7),1.7,'#214059');
  });
  const bar=texture(204,16,c=>roller(c,0));
  const star=texture(24,24,c=>{
    arc(c,0,0,9,'#b26d27');dot(c,0,0,5,'#17344a');jewel(c,0,0,2.8);
  });
  return {silk,ink,dial,bar,star};
}
function scroll({c,w,h,t}:Shot,map:ReturnType<typeof scrollTextures>){
  // 展开中间一幅绢本，卷面随镜头越过画框。轴头直接沿用文字世界的金漆轴。
  const narrow=w/h<.87,k0=Math.min(w*(narrow?.53:.285),h*.53)/160;
  const open=smooth(.05,.52,t),d=9+136*open;
  const k=mix(k0*.68,k0,smooth(0,.35,t))+(Math.max(w/112,h/200)-k0)*smooth(.42,.81,t)**1.8;
  c.save();c.translate(w*.5,h*.5);c.rotate(.095*(1-open)-.028);c.scale(k,k);
  c.drawImage(map.silk,-80,-d,160,2*d);
  c.save();c.beginPath();c.rect(-68,-d+6,136,2*d-12);c.clip();
  c.drawImage(map.ink,-68,-140,136,280);
  c.translate(0,-6);c.rotate(t*.75);
  c.drawImage(map.dial,-52,-52,104,104);
  c.restore();
  for(const sign of [-1,1])c.drawImage(map.bar,-102,d*sign-8,204,16);
  c.drawImage(map.star,-12,-18,24,24);
  c.restore();
}

// 一次生成多层水痕。铺开的方向只取自原有缓动时钟，折返时原路退墨。
function washTexture(){
  const sheet=canvas(768,768,1),c=brush(sheet,1),rand=random(83);
  c.translate(384,384);
  for(let j=0;j<24;j++){
    c.beginPath();
    for(let i=0;i<=384;i++){
      const a=tau*i/384;
      const r=330-j*4+11*Math.sin(a*13+j*.2)+8*Math.sin(29*a)+18*Math.sin(a*5)+rand()*13;
      c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
    }
    c.closePath();c.fillStyle=j<6?'#32475835':'#03091763';c.fill();
  }
  for(let i=0;i<480;i++){
    const a=rand()*tau,r=300+rand()*76;
    dot(c,Math.cos(a)*r,Math.sin(a)*r,rand()**4*7+.45,'#0512249e');
  }
  return sheet;
}
function streetHouse(){
  const layer=canvas(320,420,1),c=brush(layer,1);
  // 一侧的檐口、格窗、灯笼与吊穗，各进深层共享这张透明底片。
  c.fillStyle='#0a1527';c.fillRect(113,60,212,360);
  for(let row=0;row<2;row++){
    const y=42+row*141;
    c.fillStyle='#18273a';c.fillRect(110,y,210,125);
    for(let i=0;i<6;i++){
      const x=132+i*35;
      c.fillStyle=(i+row)%3?'#e2914b':'#9e5233';c.fillRect(x,y+37,25,59);
      c.fillStyle='#502e26';c.fillRect(x+11,y+37,3,59);
      for(let j=1;j<5;j++)c.fillRect(x,y+37+j*11,25,2);
      halo(c,x+12,y+64,53,'#ffa13853');
    }
    c.beginPath();c.moveTo(45,y-12);c.quadraticCurveTo(90,y+26,213,y-35);
    c.lineTo(330,y-40);c.lineTo(330,y+28);c.lineTo(85,y+30);c.closePath();
    c.fillStyle='#050c19';c.fill();c.lineWidth=2;c.strokeStyle='#a47b54';c.stroke();
    c.fillStyle='#623828';c.fillRect(117,y+32,7,140);
    const x=91;
    line(c,[[x,y+24],[x,y+119]],'#d99c5c',2);
    halo(c,x,y+78,90,'#f44a16ac');
    c.beginPath();c.ellipse(x,y+77,20,27,0,0,tau);
    c.fillStyle='#ed5828';c.fill();halo(c,x,y+79,21,'#ffe383',1.3);
    for(const v of [51,102])line(c,[[x-9,y+v],[x+9,y+v]],gold,3);
    for(let j=-2;j<=2;j++)line(c,[[x,y+115],[x+2*j,y+139]],'#da652e',2);
  }
  return layer;
}
function street({c,w,h,t}:Shot,house:HTMLCanvasElement){
  const dive=smooth(0,.72,t),x=w*(.5+.048*Math.sin(t*6)),y=h*(.24+.23*dive);
  c.save();c.translate(x,y);c.rotate(-.14*(1-dive));
  const street=c.createLinearGradient(0,0,0,h*.67);
  street.addColorStop(0,'#eda358');street.addColorStop(.16,'#8d4534');street.addColorStop(1,'#09172d');
  c.beginPath();c.moveTo(0,0);c.lineTo(1.44*w,h);c.lineTo(-1.44*w,h);c.closePath();
  c.fillStyle=street;c.fill();
  halo(c,0,0,h*.37,'#ffb75ec9',.47);
  for(let j=-4;j<=4;j++)line(c,[[0,0],[j*.33*w,h]],'#f4be7863',1);
  for(let i=27;i>=0;i--){
    // 摄影机不断越过近处的灯，近景位移按深度的倒数放大。
    const z=i+1-9*(t*t+.5*t);
    if(z<=.24)continue;
    const k=1/z,unit=Math.min(h,w*1.43)*k;
    const b=(.74+.64*(1-dive))*h*k;
    const dx=unit*.62;
    line(c,[[-dx,b],[dx,b]],'#fec07448',1.3);
    for(const dir of [-1,1]){
      c.save();c.scale(dir,1);
      c.drawImage(house,dx*.66,b-1.35*unit,unit,1.36*unit);
      c.restore();
      const u=dir*dx*.98,v=b-unit*.54;
      halo(c,u,v,.19*unit,'#ffc1507d');dot(c,u,v,.021*unit,'#ffe599');
      line(c,[[u,b],[u*(1+.29*k),b*(1+.29*k)]],'#ffa65294',Math.max(.8,unit*.018));
    }
  }
  c.restore();
}

function orbit({c,w,h,t}:Shot){
  const surface=base();if(!surface)return;
  const k=smooth(.03,.89,t),zoom=1+3.45*(1-k)**2;
  const x=w*(w/h<.87?.5:.535),y=h*(w/h<.87?.449:.422)+h*(1-k)*.25;
  c.save();c.translate(x,y);c.rotate(.26*(k-1));c.scale(zoom,zoom);
  c.drawImage(surface,-x,-h*(w/h<.87?.449:.422),w,h);
  c.restore();
  const r=Math.max(h*.394,.6*w,(.535*w)**2/(.44*h)+.11*h)*zoom;
  const a=(t-.55)*Math.min(1.3,w/r*1.3);
  c.save();c.translate(x,y+r);
  for(const i of [0,1,2]){
    const d=r+(.085+i*.043)*h;
    c.setLineDash(i===1?[2,6]:[]);
    arc(c,0,0,d,i===1?'#f9cd88bb':'#9acfff80',1,Math.PI,tau);
  }
  c.setLineDash([]);
  for(let i=0;i<32;i++){
    const angle=a-i*1.6/r,d=r+h*.128;
    dot(c,Math.sin(angle)*d,-Math.cos(angle)*d,2.1-i*.054,'#fff3c3');
  }
  jewel(c,Math.sin(a)*(r+.128*h),-Math.cos(a)*(r+.128*h),14);
  c.restore();
}

function needle({c,w,h,x,y,t}:Shot){
  const r=Math.min(w*(w/h<=1.2?.236:.149),h*.246);
  const drop=smooth(.15,.435,t);
  const px=x+1.65*r,py=y-1.5*r;
  c.save();c.translate(px,py);c.scale(r/150,r/150);
  c.rotate(-.79*(1-drop));
  const body=c.createLinearGradient(-50,0,10,40);
  body.addColorStop(0,'#d4a660');body.addColorStop(.5,'#fff3c8');body.addColorStop(1,'#906443');
  c.lineCap='round';c.lineJoin='round';
  c.beginPath();c.moveTo(0,0);c.lineTo(-64,123);c.lineTo(-131,158);
  c.strokeStyle='#030919';c.lineWidth=14;c.stroke();
  c.strokeStyle=body;c.lineWidth=10;c.stroke();c.strokeStyle='#8a673b';c.lineWidth=2;c.stroke();
  dot(c,0,0,26,'#12233b');arc(c,0,0,26,gold,2);rim(c,0,0,20,36,gold);
  dot(c,0,0,10,gold);dot(c,0,0,5,'#0a1527');
  c.translate(-131,158);c.rotate(-.55);
  c.fillStyle=body;c.fillRect(-22,-11,43,22);c.fillStyle='#0e2035';c.fillRect(-17,-8,30,16);
  c.fillStyle='#ef7140';c.fillRect(-21,-6,4,12);c.restore();
  if(drop<1)return;
  const nx=px-r*.99,ny=py+r*1.12;
  jewel(c,nx,ny,r*.1);
  for(let i=0;i<5;i++){
    const phase=clamp((t-.43-i*.061)*2.05);
    if(!phase)continue;
    c.globalAlpha=(1-phase)**1.4;
    arc(c,nx,ny,phase*r*3.32,i%2?ice:gold,1.35+.008*r);
    arc(c,nx,ny,phase*r*3.32+4,'#cdeaff73',.75);
  }
  c.globalAlpha=1;
}

// 八片光圈合拢后，胶卷纵向走一格，露出下一帧的雪山。
function shutter({c,w,h,t,x,y,s}:Shot){
  const close=smooth(.055,.43,t)*(1-smooth(.56,.89,t));
  const r=Math.hypot(w,h)*.76,hole=(1-close)*r;
  c.save();c.translate(x,y);c.rotate(.56*close);
  for(let j=0;j<8;j++){
    c.rotate(tau/8);
    const corner=Math.tan(Math.PI/8)*hole;
    c.beginPath();c.moveTo(hole,-corner);c.lineTo(hole,corner);
    c.lineTo(hole+r,corner+r);c.lineTo(hole+1.6*r,-corner);c.closePath();
    const steel=c.createLinearGradient(hole,0,hole+.44*r,.28*r);
    steel.addColorStop(0,'#425472');steel.addColorStop(.24,'#1b2d4a');steel.addColorStop(1,'#07142a');
    c.fillStyle=steel;c.fill();c.lineWidth=1;c.strokeStyle='#9cb4bc98';c.stroke();
    line(c,[[hole,-corner],[hole,corner]],gold,1.6);
  }
  c.restore();
  const travel=smooth(.375,.68,t),edge=clamp(s*.052,20,46);
  c.save();c.globalAlpha=smooth(.14,.3,t)*(1-smooth(.68,.94,t));
  const pitch=h/16,shift=travel*h;
  for(const side of [0,w-edge]){
    c.fillStyle='#090f19';c.fillRect(side,0,edge,h);
    c.fillStyle='#e9d7ad';
    for(let i=-16;i<=16;i++){
      c.beginPath();c.roundRect(side+edge*.28,i*pitch+shift,edge*.44,pitch*.49,2);c.fill();
    }
  }
  const strip=shift-h*.02;
  c.fillStyle='#040818';c.fillRect(edge,strip,w-2*edge,h*.04);
  line(c,[[edge,strip],[w-edge,strip]],'#efbb73',1);
  halo(c,w-edge,strip,s*.51,'#fc702481',.39);
  c.restore();
}
function cloudBrush(){
  const layer=canvas(540,260,1),ctx=brush(layer,1),rng=random(4182);
  for(let i=0;i<172;i++){
    const x=64+rng()*412;
    const y=122+Math.sin(x*.023)*16+(rng()-.5)*70;
    const r=Math.min(20+rng()*81,x,540-x,y,260-y);
    halo(ctx,x,y,r,i%3?'#a5c3d63d':'#effbff4a',.84);
  }
  return layer;
}
function mist({c,w,h,t}:Shot,brush:HTMLCanvasElement){
  const fog=Math.sin(smooth(.01,.975,t)*Math.PI);
  halo(c,w*.51,h*.53,w*.94,'#b4d9ef85',1.15*h/w);
  for(let i=0;i<8;i++){
    const u=(i%2?1:-1)*(1-fog)*.72;
    const y=h*(1.06-i*.118-.33*t);
    const x=w*(.5+u+.18*Math.sin(i*3.7+t*6));
    const width=Math.max(w*1.65,h);
    c.globalAlpha=.52*fog;
    c.drawImage(brush,x-width*.5,y-h*.38,width,h*.76);
  }
  c.globalAlpha=1;
}
const durations:Record<Id,number>={text:1.78,life:1.76,far:1.84,sound:1.72,research:1.78,make:1.72,image:1.48,visual:1.88};

export function passages(){
  const layer=document.getElementById('passage') as HTMLCanvasElement;
  const skip=document.getElementById('pass-skip')!;
  let bloom:HTMLCanvasElement|undefined;
  let textures:ReturnType<typeof scrollTextures>|undefined;
  const c=layer.getContext('2d')!,house=streetHouse(),cloud=cloudBrush();
  function clear(){
    if(layer.hidden)return;
    layer.hidden=skip.hidden=true;
    layer.removeAttribute('data-scene');
  }
  function draw(id:Id,f:Frame,t:number){
    if(t<=0||t>=1){clear();return}
    const {w,h}=f,s=Math.min(w,h),portrait=w/h<=1.2;
    const shot={w,h,c,t,s,x:w*(portrait?.5:.563),y:h*(portrait?.535:.49)};
    if(layer.hidden)layer.hidden=skip.hidden=false;
    if(layer.dataset.scene!==id)layer.dataset.scene=id;
    // 只在转场期间启用透明底片，点云和线路不重复开栅格层。
    const drawn=id!=='make'&&id!=='research';
    const ratio=drawn?Math.min(1.65,devicePixelRatio,Math.sqrt(1080000/(w*h))):0;
    const width=Math.round(w*ratio)||1,height=Math.round(h*ratio)||1;
    if(layer.width!==width||layer.height!==height){
      layer.width=width;layer.height=height;c.setTransform(width/w,0,0,height/h,0,0);
    }
    if(!drawn)return;
    c.clearRect(0,0,w,h);
    layer.style.opacity=String(smooth(.005,.17,t)*(1-smooth(id==='far'?.69:.745,.988,t)));
    c.save();
    if(id==='text'){
      scroll(shot,textures??=scrollTextures());
      const r=Math.hypot(w,h)*.9*smooth(.085,.72,t);
      if(r>0)c.drawImage(bloom??=washTexture(),w/2-r,h/2-r,r*2,r*2);
    }
    if(id==='life')street(shot,house);
    if(id==='far')orbit(shot);
    if(id==='sound')needle(shot);
    if(id==='image')shutter(shot);
    if(id==='visual')mist(shot,cloud);
    c.restore();
  }
  function warmScroll(){
    if(!layer.hidden||textures)return;
    const map=scrollTextures();
    // 使用独立画布提交完整材质，不改变正在使用的转场层。
    const sample=canvas(384,384,1);
    scroll({c:brush(sample,1),w:384,h:384,x:0,y:0,s:0,t:.48},map);
    textures=map;bloom??=washTexture();
    if(typeof createImageBitmap==='function')void createImageBitmap(sample).then(b=>b.close()).catch(()=>{});
  }
  return {draw,clear,warmScroll,seconds:(id:Id)=>durations[id]};
}
