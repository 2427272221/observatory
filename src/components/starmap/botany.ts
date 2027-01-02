import {random,tau} from './math';

type Pen=CanvasRenderingContext2D;
type Point=[number,number];

// 以 320 × 260 为一幅边角小景。树枝自画外长入，花、叶、落瓣与积雪从同一套枝梢取点。
function draw(canvas:HTMLCanvasElement,month:number,bank:boolean){
  const rng=random(bank?37081:69041),pen=canvas.getContext('2d')!;
  const pine=month===1||month===12,plum=month>=2&&month<=4,lotus=month>=5&&month<=8;
  const spring=month===3,fall=month===4||month===11;
  const name=pine?'松':plum?'梅':lotus?'荷':'桂';
  canvas.width=960;canvas.height=780;pen.scale(3,3);
  pen.lineCap='round';pen.lineJoin='round';
  function stroke(path:Path2D,color:string,width:number){
    pen.strokeStyle=color;pen.lineWidth=width;pen.stroke(path);
  }
  function dot(x:number,y:number,r:number,color:string){
    pen.beginPath();pen.arc(x,y,r,0,tau);pen.fillStyle=color;pen.fill();
  }
  function leaf(x:number,y:number,angle:number,size:number,color:string,wide=.27){
    pen.save();pen.translate(x,y);pen.rotate(angle);pen.scale(size,size*wide);
    pen.beginPath();pen.moveTo(0,0);pen.bezierCurveTo(.23,-.82,.72,-.69,1,0);
    pen.bezierCurveTo(.66,.68,.25,.74,0,0);pen.fillStyle=color;pen.fill();
    pen.beginPath();pen.moveTo(0,0);pen.lineTo(.76,-.04);pen.lineWidth=.054;
    pen.strokeStyle='#ffe7ad9c';pen.stroke();pen.restore();
  }
  function flower(x:number,y:number,r:number){
    const a=rng()*tau,n=plum?5:4;
    const pigment=plum?(rng()>.5?'#fac8b8':'#ed9890'):(month===10?'#ffca6c':'#f1db91');
    for(let k=0;k<n;k++)dot(x+r*.51*Math.cos(a+k*tau/n),y+r*.51*Math.sin(a+k*tau/n),r*.46,pigment);
    dot(x,y,r*.32,plum?'#ae4440':'#db8934');
    for(let j=0;j<5;j++)dot(x+r*.32*Math.cos(j*1.26),y+r*.32*Math.sin(j*1.26),r*.073,'#fff4b4');
  }
  if(lotus)pond(pen,rng,month,leaf,dot);
  else{
    const tips:Point[]=[];
    function bough(x:number,y:number,a:number,length:number,w:number,depth:number){
      const q=a+.57*(rng()-.52),u=x+Math.cos(q)*length,v=y+Math.sin(q)*length;
      const bend=length*(.16-rng()*.29);
      const path=new Path2D();path.moveTo(x,y);path.quadraticCurveTo((x+u)/2,(y+v)/2+bend,u,v);
      stroke(path,'#101626',w+1.3);stroke(path,plum?'#65463e':'#334444',w);
      pen.save();pen.translate(0,-w*.37);stroke(path,'#d9b983a3',Math.max(.5,w*.12));pen.restore();
      if(depth<=1)tips.push([u,v]);
      if(depth===0)return;
      bough(u,v,q+(rng()-.5)*.51,length*.78,w*.66,depth-1);
      bough(u,v,q+(depth%2?.9:-.92),length*(.59+rng()*.24),w*.52,depth-1);
    }
    bough(-14,bank?205:224,-.52,90,16,5);
    bough(-7,183,-1.25,63,9,4);
    for(const [x,y] of tips){
      if(pine){
        for(let j=0;j<36;j++){
          const a=-Math.PI+.17+rng()*2.94,r=7+rng()*19;
          const path=new Path2D();path.moveTo(x,y);path.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r*.67);
          stroke(path,['#315451','#619186','#88a496','#bbccad'][j%4],.65+rng()*.77);
        }
        if(rng()<(month===1?.87:.53)){
          const snow=new Path2D();snow.moveTo(x-17,y-8);snow.bezierCurveTo(x-9,y-16,x+3,y-16,x+13,y-9);
          stroke(snow,'#a4bacd',5);stroke(snow,'#e4eef0',3);
          dot(x+9,y-6,2.3,'#f3f6f4');
        }
      }else if(plum){
        if(month===4)leaf(x,y,-rng()*3,13,'#7d9b72',.53);
        if(!fall||rng()>.54)flower(x,y,(spring?5:2.6)+rng()*4);
        if(spring||rng()>.62)flower(x+5+rng()*6,y-7,2+rng()*3);
        dot(x-6,y-2,2.2,'#e69a88');
      }else{
        for(let j=0;j<(fall?2:5);j++)leaf(x,y,rng()*tau,9+rng()*17,
          fall?['#ab6447','#dda54e','#a29559'][j]:['#457057','#375850','#6f926a','#a8a772','#71936a'][j],.45);
        if(!fall||rng()>.66)for(let j=0;j<6;j++)flower(x+rng()*16-8,y+rng()*14-7,2.3+rng()*1.5);
      }
    }
    if(fall)for(let i=0;i<17;i++)leaf(60+rng()*218,152+rng()*99,rng()*tau,plum?7:14,plum?'#ffc3b8':'#e5ae56',.73);
  }
  const parent=canvas.parentElement!;
  parent.dataset.plant=name;parent.dataset.month=String(month);
  parent.setAttribute('aria-label',month+'月 · '+name+(pine?'上积雪':fall?'随风飘落':'花'));
}

function pond(p:Pen,rng:()=>number,month:number,leaf:(x:number,y:number,a:number,r:number,color:string,wide?:number)=>void,dot:(x:number,y:number,r:number,c:string)=>void){
  for(const [x,y,r] of [[51,176,62],[178,194,81],[115,225,44],[267,211,34]]){
    p.beginPath();p.ellipse(x,y+10,r*1.19,r*.39,0,0,tau);
    p.strokeStyle='#a5d0bb85';p.lineWidth=1.3;p.stroke();
    p.beginPath();p.ellipse(x,y,r,r*.32,-.09,.41,tau+.13);p.lineTo(x,y);p.closePath();
    const wash=p.createRadialGradient(x,y,0,x,y,r);
    wash.addColorStop(0,'#88aa81');wash.addColorStop(1,'#235657');p.fillStyle=wash;p.fill();
    for(let i=0;i<25;i++){
      const a=i*.25+.44;p.beginPath();p.moveTo(x,y);
      p.lineTo(x+Math.cos(a)*r*.91,y+Math.sin(a)*r*.28-Math.cos(a)*r*.083);
      p.strokeStyle='#cee4bb66';p.lineWidth=.63;p.stroke();
    }
    for(let i=0;i<6;i++)dot(x+(rng()-.5)*r*1.25,y+(rng()-.5)*r*.3,1+rng()*1.5,'#ddfff1cf');
  }
  for(const [x,y,s] of [[87,94,1],[194,137,.65],[145,67,.48]]){
    p.beginPath();p.moveTo(x,y);p.quadraticCurveTo(x-16,y+36,x-7,188);p.lineWidth=2.8;p.strokeStyle='#8f9962';p.stroke();
    const bud=month===5||s<.55;
    for(let i=0;i<13;i++){
      const a=(i%2?-1:1)*(1-i/13)*(bud?.34:1.57);
      leaf(x,y,a-Math.PI/2,s*(39+rng()*21),['#efa9ab','#e6949c','#f6c5c1','#fff1db'][i%4],.51);
    }
    if(!bud)for(let i=0;i<17;i++)dot(x+(rng()-.5)*19*s,y-rng()*12*s,1.8*s,'#ffd872');
    if(month===8)leaf(x+36,224,rng()*tau,17,'#e8a49f',.64);
  }
}
export function botany(){
  const plates=['town-scene','mountains'].map(id=>{
    const box=document.createElement('div'),plate=document.createElement('canvas');
    box.className='botany';box.setAttribute('role','img');box.append(plate);
    for(let i=0;i<3;i++)box.append(document.createElement('i'));
    document.getElementById(id)!.append(box);return plate;
  });
  let last=-1;
  return (month:number)=>{
    if(month===last)return;
    last=month;plates.forEach((plate,i)=>draw(plate,month,!i));
  };
}
