import type { Pair } from '../catalog';
import { clamp, mix, random, tau } from '../math';
import { arc, canvas, dot, halo, line, night, type Ink, type Plate, type Scene } from './ink';
import { soft } from './light';

// 轴头与卷边各画一次。卷心留给内容系统，不在纸上印题名或仿造文字。
export function roller(c:Ink,y:number) {
  const metal=c.createLinearGradient(0,y-7,0,y+7);
  ['#402611','#ae7136','#ffeab0','#e5b366','#78451e','#351e18','#ba8849']
    .forEach((color,i)=>metal.addColorStop(i/6,color));
  c.fillStyle=metal;c.fillRect(-98,y-4.5,196,9);
  const lacquer=c.createLinearGradient(0,y-6,0,y+6);
  ['#99734f','#26324a','#080d1b','#493023'].forEach((color,i)=>lacquer.addColorStop(i/3,color));
  c.fillStyle=lacquer;c.fillRect(-87,y-6,174,12);
  for(const side of [-1,1]){
    c.fillStyle=metal;
    for(const x of [78,81,86,94])c.fillRect(x*side,y-6,side*(x>82?4:1.3),12);
    c.fillRect(97*side,y-7,4*side,14);
  }
}

function mount(index:number,x:number,y:number,w:number,h:number) {
  // 绢本以卷宽为基准，保持轴头、绦带和金线在窄屏上的比例。
  const k=w/160,d=h/k/2,top=-d+43,bottom=d-49;
  const layer=canvas(w*1.4,h+152*k,2);
  // 先在独立底片上合并三千多笔织纹，只向合成画布提交一张纹理。
  const source=canvas(layer.width,layer.height,1);
  const c=source.getContext('2d',{willReadFrequently:true})!;
  c.scale(2,2);
  const rand=random(513+index);
  c.translate(w*.7,h/2+76*k);c.scale(k,k);
  c.lineCap='round';
  const gold='#f5cd84',pale='#fae7ba',ink='#153654';
  line(c,[[-59,-d],[0,-d-34],[59,-d]],'#ad7841',2.4);
  line(c,[[-59,-d],[0,-d-34],[59,-d]],pale,.8);
  dot(c,0,-d-34,3,gold);arc(c,0,-d-34,7,gold,.9);
  line(c,[[0,-d-41],[0,-d-70]],'#ffdb9070',1);
  const silk=c.createLinearGradient(-80,0,80,0);
  const trim=index===2?'#235363':'#253e5f';
  ['#8a6339','#102036',trim,'#0a1e36','#866a42'].forEach((s,i)=>silk.addColorStop([0,.03,.62,.97,1][i],s));
  c.fillStyle=silk;c.fillRect(-80,-d,160,2*d);
  // 织锦回纹只落在天头、地脚。纸面的云纹来自同心细弧。
  for(let j=0;j<2;j++){
    const v=j?bottom:-d;
    for(let row=0;row<4;row++)for(let col=-4;col<=4;col++){
      const u=col*19+row%2*9;
      for(const r of [8.8,5.6,2.2])arc(c,u,v+row*10+10,r,'#d5a76040',.95,Math.PI,tau);
    }
  }
  const face=c.createLinearGradient(0,top,0,bottom);
  const colors=index===2?['#8c754c','#e9c78c','#f6e6c4','#ebd5ab','#b4915d','#5b3d28']:
    index%2?['#686044','#b7aba0','#ddd5be','#b5bfb7','#718080','#4b493e']:
    ['#484c4b','#7b989f','#b3bec0','#799294','#536777','#35383b'];
  colors.forEach((s,i)=>face.addColorStop([0,.055,.32,.82,.963,1][i],s));
  c.fillStyle=face;c.fillRect(-70,top,140,bottom-top);
  for(let i=0;i<3200;i++){
    const u=rand()*154-77,v=rand()*d*2-d;
    c.fillStyle=rand()<.46?'#53351714':'#ffffdd20';
    c.fillRect(u,v,.35+rand()*.7,.4+rand()*4);
  }
  for(const side of [-1,1]){
    for(const u of [69,73,78])line(c,[[u*side,-d],[u*side,d]],gold,u===78?1.8:.8);
    for(const v of [top,bottom]){
      line(c,[[-73,v],[73,v]],gold,1.7);
      const s=v===top?1:-1;
      line(c,[[side*62,v+s*23],[side*62,v+s*9],[side*48,v+s*9]],ink+'8a',.85);
    }
    for(let i=top+28;i<bottom-24;i+=6)
      line(c,[[59*side,i],[(59-((i-top-28)%30?3:8))*side,i]],ink+'70',.93);
  }
  // 残缺的星表弧、疏朗的经线、无字的朱砂方印。
  c.save();c.beginPath();c.rect(-54,top+18,108,bottom-top-36);c.clip();
  for(let i=-2;i<=2;i++)line(c,[[i*21,top+18],[i*21,bottom-18]],ink+'30',.68);
  for(const r of [26,35,37,58,124,128,151,186])arc(c,0,0,r,ink+'59',.72);
  for(let i=0;i<72;i++){
    const a=i*tau/72,r=i%6?39:44;
    line(c,[[37*Math.cos(a),37*Math.sin(a)],[r*Math.cos(a),r*Math.sin(a)]],ink+'9f',.65);
  }
  const track:Pair[]=[];
  for(let j=0;j<7;j++){
    const u=(rand()-.5)*74,v=top+32+(bottom-top-64)*(j+.28*rand())/6.3;
    if(Math.hypot(u,v)>25)track.push([u,v]);
  }
  line(c,track,ink+'62',.75);
  for(const [u,v] of track){dot(c,u,v,2.4,ink+'9e');dot(c,u,v,1.05,pale)}
  c.restore();
  halo(c,0,0,38,'#fff5cbbe');dot(c,0,0,12,'#1c3953');
  arc(c,0,0,11,gold,1.35);arc(c,0,0,6,gold,1);
  if(index===2){
    c.save();c.translate(-34,bottom-31);c.rotate(-.055);
    c.strokeStyle='#ac3728';c.lineWidth=2;c.strokeRect(-8,-9,16,18);
    c.fillStyle='#af3e2a';c.fillRect(-5,-6,10,12);dot(c,0,0,2,'#f5cc8a');c.restore();
  }
  for(const v of [-d,d])roller(c,v);
  const u=index%2?-56:56;
  line(c,[[u,d+4],[u,d+38]],gold,1.6);
  dot(c,u,d+17,4.3,'#ad3923');arc(c,u,d+17,4.3,gold,.9);
  for(let j=-3;j<=3;j++)line(c,[[u+j*.55,d+29],[u+2+j*1.36,d+56+rand()*6]],j%2?'#b34329':'#e58346',1.3);
  dot(c,u,d+29,3.3,gold);
  layer.getContext('2d')!.drawImage(source,0,0);
  const style=layer.style;
  style.width=w*1.4+'px';style.height=h+152*k+'px';
  style.left=(x-w*.7)+'px';style.top=(y-h/2-76*k)+'px';
  style.transformOrigin='center';

  return {x,y,w,h,style,layer,amount:0};
}

// 底片和五幅绢本可以逐帧画，也可以在未预热时同步画。缓存不持有访客的指针状态。
export function* scrollPlates(p:Plate){
  const {w,h,x,y,unit,paper:c,light}=p;
  const narrow=w/h<.87,rng=random(1407);
  night(p,4241,['#040a1c','#0a1e3c','#0e2b4e','#060e23']);
  halo(c,x,y,w*.46,'#316899b0',h/w);
  const span=Math.min(w*.74,h*1.29),r=narrow?w*.61:span*.493;
  c.save();c.translate(x,y);c.rotate(-.23);c.scale(1,narrow?1.31:.57);
  for(const k of [.84,1,1.024,1.29,1.43]){
    c.setLineDash(k===.84?[3,8]:[]);arc(c,0,0,r*k,'#e8bb733d',.88);
  }
  c.setLineDash([]);
  for(let i=0;i<480;i++){
    const a=i*tau/480,u=Math.cos(a),v=Math.sin(a);
    const d=r+(i%10===0?13:3)*unit;
    line(c,[[u*r,v*r],[u*d,v*d]],'#f3c78257',.84);
    if(i%30===0)dot(c,u*r,v*r,3*unit,'#efcc88');
  }
  c.restore();
  for(let i=0;i<2350;i++){
    const t=rng(),u=w*t,v=h*(.68-.4*t+.23*(rng()+rng()+rng()-1.5));
    dot(c,u,v,(.22+rng()**3)*unit,rng()<.68?'#adcbef74':'#fed28bac');
  }
  const layout=narrow?[
    [.17,.675,.216,.266,-.055],[.235,h<700?.407:.374,.188,.214,.057],[.5,.521,.295,.376,-.015],
    [.748,.338,.196,.241,-.055],[.834,.632,.207,.269,.049]
  ]:[
    [-.395,.509,.107,.37,-.065],[-.219,.389,.14,.49,.049],[0,.505,.17,.585,-.018],
    [.218,.433,.139,.475,-.054],[.397,.55,.106,.35,.07]
  ];
  yield c.canvas;
  const pages:ReturnType<typeof mount>[]=[];
  for(const [i,[a,b,d,e]] of layout.entries()){
    const width=narrow?Math.min(d*w,e*h*.48):d*span;
    const height=Math.min(e*h,width*(narrow?3.15:3.6));
    const page=mount(i,narrow?w*a:x+a*span,b*h,width,height);
    pages.push(page);
    yield page.layer;
  }
  const slots=pages.map<Pair>(s=>[s.x,s.y]);
  const dust=Array.from({length:128},()=>[rng()*w,rng()*h,rng()*tau,rng()+.25]);
  return {layers:[c.canvas,...pages.map(s=>s.layer)],open};
  function open():Scene {
    for(const page of pages)page.amount=0;
    let chosen=-1,lastX=-1,lastY=-1,last=0;
    return {slots,turn(dx,dy){
      const dir=Math.sign(dx+dy);
      chosen=chosen<0?(dir>0?0:4):(chosen+dir+5)%5;
    },draw(time,[mx,my],still,focus){
      if(mx!==lastX||my!==lastY)chosen=-1;
      lastX=mx;lastY=my;
      const speed=still?1:1-Math.exp(-Math.max(0,time-last)*7.6);
      last=time;
      light.begin();
      for(const [i,s] of pages.entries()){
        const a=time*.33+i*1.84,dx=Math.sin(a)*unit*4,dy=Math.cos(a*.86)*unit*9;
        const wind=!still&&mx>=0&&my>=0?clamp(1-Math.hypot(mx-s.x,my-s.y)/270):0;
        const windX=(s.x-mx)*.022*wind,windY=(s.y-my)*.014*wind;
        const u=s.x+dx+windX,v=s.y+dy+windY;
        slots[i][0]=u;slots[i][1]=v;
        const dist=Math.hypot(Math.max(0,Math.abs(mx-u)-s.w*.43),Math.max(0,Math.abs(my-v)-s.h*.47));
        const target=focus>=0?Number(i===focus):chosen>=0?Number(chosen===i):clamp(1-dist/(s.w*.38));
        s.amount=mix(s.amount,target,speed);
        const angle=layout[i][4]+.013*Math.sin(a*.64);
        s.style.transform='translate3d('+(dx+windX)+'px,'+(dy+windY)+'px,0) rotate('+angle+'rad) scale('+(1+.032*s.amount)+','+(.94+.098*s.amount)+')';
        s.style.filter='brightness('+(.83+(i===2?.13:0)+.22*s.amount).toFixed(3)+')';
        light.point(u,v,s.w*.19,0xffd785,.08+.3*s.amount,soft);
      }
      for(const [u,v,t,size] of dust){
        const pulse=.5+.5*Math.cos(time*.79+t);
        light.point(u+8*Math.sin(time*.28+t),(v+h-time*size*3%h)%h,size*unit,0xffd786,.68*pulse);
      }
      light.end();
    }};
  }
}
