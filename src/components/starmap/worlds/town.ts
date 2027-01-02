import type { Pair } from '../catalog';
import { clamp, random, tau } from '../math';
import { arc, dot, halo, line, night, type Ink, type Plate, type Scene } from './ink';
import { soft } from './light';

type Lamp=[number,number,number,number];

function mountains(p:Plate){
  const {w,h,paper:c,unit}=p;
  const rng=random(381);
  // 同一片谷地，从天际的雪青一直收进乌青。每道山脊细分后再叠雾。
  const colors=['#52688a','#334f71','#213e64','#102c4a','#0a1c35'];
  for(const [i,color] of colors.entries()){
    const ridge:Pair[]=[];
    function split(x:number,y:number,u:number,v:number,depth:number){
      if(!depth){ridge.push([x,y]);return}
      const mid=(x+u)/2,z=(y+v)/2+(rng()-.5)*(u-x)*.47;
      split(x,y,mid,z,depth-1);split(mid,z,u,v,depth-1);
    }
    const floor=(.43+i*.04)*h;
    let x=-.05*w,y=floor-h*.094;
    while(x<w){
      const u=x+w*(.062+.123*rng());
      const v=floor-h*(.53*Math.abs(u/w-.47)**1.7+.096*rng());
      split(x,y,u,v,6);x=u;y=v;
    }
    c.beginPath();c.moveTo(-w*.1,h);
    for(const [u,v] of ridge)c.lineTo(u,v);
    c.lineTo(x,y);c.lineTo(x,h);c.fillStyle=color;c.fill();
    line(c,ridge,'#a0c3e24d',.7*unit);
    const mist=c.createLinearGradient(0,floor-h*.12,0,floor+h*.07);
    mist.addColorStop(0,'#7c9fcb00');mist.addColorStop(1,i<2?'#aabcd393':'#5684b154');
    c.fillStyle=mist;c.fillRect(0,floor-.12*h,w,.19*h);
    for(let j=0;j<9;j++)halo(c,w*rng(),floor-h*.06*rng(),w*.32,'#adcde422',h/w*.055);
  }
}
function pine(c:Ink,x:number,y:number,h:number,rng:()=>number){
  c.save();c.translate(x,y);c.scale(h,h);c.rotate((rng()-.5)*.18);
  c.fillStyle='#031022';c.beginPath();c.moveTo(0,-1);
  for(let j=1;j<15;j++){
    const v=j*.055;c.lineTo(-(.035+v*.19)*(.6+.5*rng()),-1+v);c.lineTo(-v*.066,-1+v-.024);
  }
  c.lineTo(-.016,0);c.lineTo(.016,0);
  for(let j=14;j>0;j--){
    const v=j*.055;c.lineTo(v*.072,-1+v-.02);c.lineTo((.035+v*.18)*(.6+.5*rng()),-1+v);
  }
  c.fill();c.restore();
}

// 檐角、瓦脊、椽子共享一条起翘的轮廓。塔楼比民居多一层金线和斗拱。
function roof(c:Ink,x:number,y:number,r:number,tower:boolean,lit:boolean){
  const rise=tower?.46:.32,edge=tower?.213:.095;
  c.save();c.translate(x,y);c.scale(r,r);
  c.beginPath();c.moveTo(-1,-edge);
  c.quadraticCurveTo(-.72,.006,-.51,-rise);c.lineTo(.48,-rise);
  c.quadraticCurveTo(.71,-.02,1,-edge);
  c.quadraticCurveTo(.84,.138,0,.116);c.quadraticCurveTo(-.78,.14,-1,-edge);
  c.fillStyle='#040f22';c.fill();
  c.lineWidth=(tower?1.12:.67)/r;c.strokeStyle=tower?'#e6b26fad':'#7ca5c278';c.stroke();
  for(let i=-6;i<=6;i++){
    const u=i/6;
    line(c,[[.46*u,-rise],[.78*u,.018-u*u*edge*.4]],'#89afd838',.56/r);
  }
  line(c,[[-.54,-rise],[.52,-rise]],lit?'#f5c687c9':'#83a5c182',1.07/r);
  if(tower||lit){
    c.beginPath();c.moveTo(-.96,-edge+.041);c.quadraticCurveTo(-.82,.105,0,.061);
    c.quadraticCurveTo(.74,.09,.96,-edge+.041);
    c.lineWidth=(tower?1.4:.66)/r;c.strokeStyle=tower?'#ffd88e':'#daa059c2';c.stroke();
    for(let i=-10;i<=10;i++){
      const a=i/11;dot(c,a,.073-edge*a**4,(tower?1.1:.65)/r,'#ffcf79');
    }
  }
  c.restore();
}

// 普通入境可同步完成。巡游在空闲帧依次铺夜空、远岸、灯楼、水面和屋舍。
export function town(p:Plate):Scene {
  const job=townLayers(p);
  let part=job.next();
  while(!part.done)part=job.next();
  return part.value;
}
export function* townLayers(p:Plate):Generator<void,Scene> {
  const {w,h,unit,light}=p;
  const c=p.paper;
  const narrow=w/h<.87,rng=random(8763),scale=Math.min(w/9.2,h/6.6);
  const lamps:Lamp[]=[],slots:Pair[]=[];
  const towerX=w*(narrow?.686:.69),ground=h*.515,R=Math.min(.069*w,.089*h)*(narrow?1.73:1);
  const towerY=ground-R*1.94;
  function lamp(x:number,y:number,r:number,grade=1){
    lamps.push([x,y,r,rng()*tau]);
    halo(c,x,y,r*9,'#ff802e44');
    halo(c,x,y,r*3.4,'#ffa03295');
    dot(c,x,y,r*grade,'#ffe7a3');
  }
  function lantern(x:number,y:number){
    slots.push([x,y]);
    const r=5.7*unit;
    line(c,[[x,y-r*2.2],[x,y+r*2.3]],'#efbb72',.86);
    halo(c,x,y,r*6,'#eb70265b');
    c.beginPath();c.ellipse(x,y,r,r*1.19,0,0,tau);
    c.fillStyle='#a74825';c.fill();c.strokeStyle='#ffcf86';c.lineWidth=1;c.stroke();
    for(const side of [-1,1])line(c,[[x-r*.68,y+side*r*1.12],[x+r*.68,y+side*r*1.12]],'#ffe29d',1.7);
    lamp(x,y,r*.59);
  }
  night(p,942,['#030a1e','#12335f','#ab805c','#0a223f','#051022']);
  halo(c,w*.56,h*.432,w*.51,'#ffce8e80',h/w*.24);
  halo(c,towerX,towerY,R*3.4,'#98c7fa50');
  c.save();c.translate(towerX,towerY);c.rotate(-.36);
  for(const r of [2.3,2.38,3.65])arc(c,0,0,R*r,'#a5c4e037',.82,3.29,6.23);
  for(let i=0;i<97;i++){
    const a=3.33+i*.029,u=Math.cos(a),v=Math.sin(a);
    line(c,[[2.3*R*u,2.3*R*v],[(2.3*R+(i%6?2:7))*u,(2.3*R+(i%6?2:7))*v]],'#ffda966a',.76);
    if(i%12===0)dot(c,2.3*R*u,2.3*R*v,1.55*unit,'#ffdaa7');
  }
  c.restore();
  yield;
  mountains(p);
  halo(c,w*.468,h*.545,w*.285,'#ffa4554f',.19*h/w);
  // 远岸灯火沿着山路聚散，不能点击。
  for(let j=0;j<13;j++){
    const v=h*(.48+j*.009);
    for(let i=0;i<140;i++){
      const t=rng(),x=w*t,y=v+h*(.009*Math.sin(18*t+j*.57)+.006*rng()-.078*(t-.5)**2);
      if(rng()>.51+.32*Math.cos(43*t+j*.89))continue;
      const r=(.27+rng()**2*1.1)*unit;
      dot(c,x,y,r,'#ffcf82cf');
      if(rng()<.11)lamp(x,y,r);
    }
  }
  yield;
  // 观星楼独占一座山脊，楼顶浑仪对准天幕刻弧。
  c.beginPath();c.moveTo(towerX-R*3.3,ground+h*.109);
  for(let i=-70;i<=70;i++){
    const t=i/24;
    c.lineTo(towerX+t*R,ground+R*(-.044+Math.abs(t)**1.4*.26+.087*rng()));
  }
  c.lineTo(w,h);c.lineTo(0,h);c.fillStyle='#08182a';c.fill();
  for(let i=0;i<80;i++){
    const t=(rng()<.5?-1:1)*(.78+1.7*rng());
    pine(c,towerX+t*R,ground+R*(Math.abs(t)**1.4*.26+.12),R*(.23+.61*rng()),rng);
  }
  for(let level=0;level<3;level++){
    const y=ground-R*(.405+level*.538),r=R*(1-.143*level);
    c.fillStyle='#050e1e';c.fillRect(towerX-r*.625,y,r*1.25,R*.56);
    halo(c,towerX,y+R*.26,r*.92,'#ff9d3842',.45);
    for(let i=-4;i<=4;i++){
      const u=towerX+i*r*.128;
      c.fillStyle=i%2?'#ef9e47':'#ffd77d';c.fillRect(u-r*.041,y+R*.149,r*.082,R*.26);
      c.fillStyle='#622f1b';c.fillRect(u,y+R*.149,.8,R*.26);
      c.fillRect(u-r*.041,y+R*.239,r*.082,1);
    }
    for(const a of [.44,.49])line(c,[[towerX-.74*r,y+R*a],[towerX+.74*r,y+R*a]],'#c18953',1);
    roof(c,towerX,y,r,true,true);
    for(const s of [-1,1]){
      line(c,[[towerX+s*.839*r,y-r*.042],[towerX+s*.839*r,y+r*.18]],'#ffdc91',.85);
      lamp(towerX+s*.839*r,y+r*.18,unit*1.83);
    }
  }
  const orbit=towerY-.218*R;
  line(c,[[towerX,orbit-.36*R],[towerX,orbit+.39*R]],'#ffda8e',1.35);
  for(const angle of [0,.76,-.64]){
    c.beginPath();c.ellipse(towerX,orbit,R*.239,R*(angle?.09:.239),angle,0,tau);
    c.lineWidth=1.08;c.strokeStyle='#ffcf7c';c.stroke();
  }
  lantern(towerX,ground-R*1.201);
  yield;
  // 弯曲的水巷把密处的灯和前景倒影隔开。
  const river=(t:number)=>w*(.506-.071*Math.sin(t*6.13)+.054*t);
  const radius=(t:number)=>w*(.012+.207*t**1.43);
  const level=(t:number)=>h*(.564+.436*t);
  const water=c.createLinearGradient(0,level(0),0,h);
  ['#e3a467','#3b5674','#1a3d62','#0a203e','#030a1c'].forEach((v,i)=>water.addColorStop(i/4,v));
  c.fillStyle=water;c.fillRect(0,level(0),w,h-level(0));
  for(let i=0;i<1900;i++){
    const t=rng(),u=(rng()-.5)*1.97,v=level(t),x=river(t)+u*radius(t);
    const warm=Math.abs(u)>.73||Math.abs(u+.17*Math.sin(t*6))<.14;
    c.globalAlpha=rng()*.73*(1-t*.58);
    line(c,[[x,v],[x+(.13+rng())*scale*.24*t,v]],warm?'#ffbc5d':rng()<.5?'#7499b4':'#05132b',.35+1.1*t);
  }
  c.globalAlpha=1;
  const bank=(t:number,s:number)=>river(t)+s*radius(t);
  for(const s of [-1,1]){
    c.beginPath();c.moveTo(s<0?0:w,h);
    for(let j=120;j>=0;j--)c.lineTo(bank(j/120,s),level(j/120));
    c.lineTo(s<0?0:w,level(0));c.fillStyle='#051327';c.fill();
    for(let j=0;j<185;j++){
      const t=rng(),x=bank(t,s),y=level(t);
      if(j%6)dot(c,x+s*rng()*8,y,(.36+.93*t)*unit,'#f2ac54');
      else lamp(x,y,(.74+1.31*t)*unit);
    }
  }
  function house(x:number,y:number,r:number,mark=false){
    const lit=mark||rng()<.6;
    const height=r*(.44+rng()*.38);
    c.fillStyle=lit?'#122238':'#071227';c.fillRect(x-r*.78,y,r*1.56,height);
    for(let i=-3;i<=3;i++){
      if(!lit||rng()<.41)continue;
      const u=x+i*r*.18,v=y+height*.34;
      c.fillStyle=rng()<.72?'#ffc064':'#db6b32';
      c.fillRect(u-r*.049,v,r*.103,height*.412);
      if(i===-2||i===3)lamp(u,v+height*.2,.036*r);
    }
    roof(c,x,y,r,false,lit);
    if(mark)lantern(x+r*.59,y+r*.32);
  }
  for(let row=0;row<9;row++){
    // 远岸屋群密集，按行分摊绘制，普通入境仍在同一遍生成相同笔画。
    yield;
    const t=.018+row**1.39*.052;
    const r=scale*(.067+.056*row);
    for(const side of [-1,1]){
      let x=bank(t,side)+side*r*1.46;
      while(x>-r&&x<w+r){
        const y=level(t)-r*(.4+rng()*.6);
        house(x,y,r*(.59+.65*rng()));
        x+=side*r*(1.21+rng()*.65);
      }
    }
  }
  yield;
  // 拱桥和它的灯影。只在桥洞外铺石，保留水面。
  const t=.415,bx=river(t),by=level(t),br=radius(t)*1.28;
  c.save();c.translate(bx,by);c.scale(1,Math.min(.58,h/w*.71));
  c.beginPath();c.arc(0,0,br,Math.PI,tau);c.lineTo(br*.73,0);c.arc(0,0,br*.73,tau,Math.PI,true);
  c.fillStyle='#0e1a2b';c.fill();
  for(const k of [.73,.97,1.08])arc(c,0,0,br*k,'#c69357',1.35,Math.PI,tau);
  for(let j=0;j<=30;j++){
    const a=Math.PI+j*Math.PI/30;
    line(c,[[br*.94*Math.cos(a),br*.94*Math.sin(a)],[br*1.1*Math.cos(a),br*1.1*Math.sin(a)]],'#edbf77',1.2);
    if(j%3===0)dot(c,br*1.09*Math.cos(a),br*1.09*Math.sin(a),1.6*unit,'#ffebac');
  }
  c.restore();
  const houses=narrow?[[.251,.55],[.109,.69],[.317,.788],[.609,.637],[.833,.728]]:
    [[.329,.563],[.197,.712],[.384,.809],[.61,.651],[.854,.741]];
  for(const [a,b] of houses){
    const r=scale*(.276+.76*(b-.53));
    house(w*a-.59*r,h*b-.32*r,r,true);
  }
  for(const side of [-1,1])for(let i=0;i<31;i++){
    const u=rng()**1.5;
    pine(c,w*((side===1?1:0)-side*u*.33),h*1.03,h*(.06+.27*(1-u)*rng()),rng);
  }
  // 以河道自身的弯曲和透视为准。碎金由桥下向近处延伸，窄处自然收束。
  const flecks=Array.from({length:138},()=>{
    const t=.447+rng()*.546;
    return {t,offset:(rng()+rng()-1)*.28,phase:rng()*tau,size:.14+.86*rng()**2};
  });
  let lastTouch=-10;
  function ripples(time:number,mx:number,my:number,still:boolean){
    const depth=(my/h-.564)/.436;
    const touched=depth>.42&&depth<1&&Math.abs(mx-river(depth))<radius(depth);
    if(touched)lastTouch=time;
    const boost=still?Number(touched):1-clamp((time-lastTouch)*.52);
    const flow=(t:number)=>river(t)+radius(t)*(.17*Math.sin(t*16+time*.45)-.06);
    for(const {t,offset,phase,size} of flecks){
      const x=flow(t)+radius(t)*offset,y=level(t)+Math.sin(phase+time*1.2)*1.9;
      const r=(.035+.09*size)*radius(t);
      const alpha=(.21+.26*boost)*size*(1+.76*Math.sin(phase+time*1.8));
      light.point(x,y,Math.min(radius(t)*.27,20),0xff9b36,alpha*.27,soft);
      light.streak(x-r,y,x+r,y,unit*(.64+1.14*size),0xffd16f,alpha);
    }
    // 沿光路错开三簇涟漪，远小近大。用断续弧线保留水纹之间的暗隙。
    for(const [i,t] of [.535,.708,.889].entries()){
      const x=flow(t),y=level(t);
      for(let k=0;k<3;k++){
        const age=(time*.24+i*.37+k/3)%1;
        const r=radius(t)*(.08+.48*age);
        const ry=Math.min(.17*r,h*.021)*(.58+.51*t);
        const strength=(.47+.33*boost)*Math.sin(age*Math.PI);
        for(let j=0;j<44;j++){
          const a=j*tau/44,b=a+tau/44;
          const v=strength*(.47+.53*Math.sin(3*a+i+age*2.6)**2);
          if(v<.07)continue;
          light.streak(x+r*Math.cos(a),y+ry*Math.sin(a),x+r*Math.cos(b),y+ry*Math.sin(b),
            (.8+.66*t)*unit,0xffde95,v);
        }
      }
    }
  }
  return {slots,drift:t=>[w*.009*Math.sin(t*.155),h*.004*Math.cos(t*.13)],draw(time,[mx,my],still){
    light.begin(true);
    ripples(time,mx,my,still);
    for(const [x,y,r,phase] of lamps){
      const proximity=mx>=0&&my>=0?clamp(1-Math.hypot(mx-x,my-y)/210):0;
      const s=(.5+.47*Math.sin(phase+time*(.59+phase*.08)))*(1+.72*proximity*proximity);
      light.point(x,y,r*6.8,0xff9828,.24*s,soft);
      light.point(x,y,r*1.87,0xffedaf,s*.66,soft);
    }
    // 每隔一段时间才有一颗流星，减少动态效果时连尾迹也不画。
    const pass=(time+1.23)%10.7;
    if(pass<1.53&&!still){
      const t=pass/1.53,strength=Math.sin(t*Math.PI);
      const x=w*(.802-.493*t),y=h*(.084+.202*t);
      for(let i=0;i<30;i++){
        const a=i/30,b=(i+1)/30;
        light.streak(x+w*.138*a,y-h*.056*a,x+w*.138*b,y-h*.056*b,1.35*unit,0xffedc9,strength*(1-a)**2);
      }
      light.point(x,y,9*unit,0xfbe6bd,strength*.74,soft);
      light.point(x,y,1.64*unit,0xfff9da,strength);
    }
    light.end();
  }};
}
