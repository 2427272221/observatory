import {weatherCanvas} from './weather';
import {patterns,lodges,terms} from './catalog';
import {onHoop,pose} from './engraving';
import {nodeAt,project,random,smooth,tau,type Frame} from './math';

// WebGL2 不可用时仍使用相同的透视投影、空间命中、刻度和镜头路径。
export function createFallback(canvas:HTMLCanvasElement){
  const ctx=canvas.getContext('2d')!;
  const rng=random(704);
  const dust=Array.from({length:840},()=>[rng()*tau,rng(),rng()]);
  let w=0,h=0,level=-1;
  return (f:Frame)=>{
    if(w!==f.w||h!==f.h||level!==f.quality){
      level=f.quality;w=f.w;h=f.h;
      const scale=[.7,1,1.4][level];
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
      ctx.setTransform(scale,0,0,scale,0,0);ctx.textAlign='center';
    }
    ctx.clearRect(0,0,w,h);
    weatherCanvas(ctx,f);
    ctx.strokeStyle=ctx.fillStyle='#f4ce88';ctx.lineWidth=.55+f.daylight*.95;
    for(let i=0;i<4;i++){
      const p=pose(f,i);
      ctx.globalAlpha=p.reveal*(.86-(.46-.42*f.daylight)*smooth(4.4,6.35,f.intro))*(1-f.travel);
      if(ctx.globalAlpha===0)continue;
      for(const dir of [-1,1]){
        ctx.beginPath();
        for(let j=0;j<=120;j++){
          const [x,y,z]=project(f,onHoop(p,i,dir*(p.gap+(Math.PI-p.gap)*j/120)));
          if(z>1)ctx.lineTo(x,y);else ctx.moveTo(x,y);
        }
        ctx.stroke();
      }
      const row=i===2?lodges:i===1?terms:[];
      if(i===2)ctx.globalAlpha*=1+1.12*f.lodges;
      for(const [j,glyph] of row.entries()){
        const [x,y,z]=project(f,onHoop(p,i,tau*(j/row.length-.5-p.spin)));
        if(z>0&&w>500)ctx.fillText(glyph,x,y-5);
      }
    }
    const [rx,ry]=f.captionHalf;
    for(let i=0;i<f.captions.length;i+=3){
      if(f.captions[i+2]>.5)ctx.clearRect(f.captions[i]-rx,f.captions[i+1]-ry,rx*2,ry*2);
    }
    ctx.lineWidth=1.1;
    patterns.forEach((group,i)=>{
      if(f.draw[i]<=0)return;
      const pts=group.points.map((_,j)=>nodeAt(f,i,j));
      ctx.globalAlpha=Math.min(1,1+.73*f.glow[i])*Math.min(1,f.draw[i]*2)*(1-f.world);
      for(const [a,b] of group.edges){
        if(pts[a][2]<=.2||pts[b][2]<=.2)continue;
        ctx.beginPath();ctx.moveTo(pts[a][0],pts[a][1]);ctx.lineTo(pts[b][0],pts[b][1]);ctx.stroke();
      }
      if(f.daylight===1&&f.glow[i]<=0&&!f.flare)return;
      ctx.globalAlpha*=1-f.daylight*(1-f.flare)*(1-Math.max(0,f.glow[i]));
      ctx.shadowColor='#ffbd52';ctx.shadowBlur=12;
      for(const [j,[x,y,z]] of pts.entries()){
        if(z<=.2)continue;
        ctx.beginPath();ctx.arc(x,y,1+Math.max(f.flare,group.points[j][3])*3,0,tau);ctx.fill();
      }
      ctx.shadowBlur=0;
    });
    if(f.gather||f.flare){
      ctx.strokeStyle='#ffe1a0';ctx.lineWidth=1.3;
      for(let j=0;j<[90,185,270][level];j++){
        const [a,k,s]=dust[j],r=(.06+.56*k)*Math.min(w,h)*(1-f.gather*(.68+.3*s));
        const u=a+f.gather*(1.6+3*s),x=r*Math.cos(u),y=r*Math.sin(u);
        const tail=1+(.1*f.gather-.2*f.streak)*s;
        ctx.globalAlpha=(f.gather+f.flare)*(.38+.62*s);
        ctx.beginPath();ctx.moveTo(f.cx+x,f.cy+y);ctx.lineTo(f.cx+x*tail+1,f.cy+y*tail);ctx.stroke();
      }
    }
    if(f.warp>.001){
      ctx.globalAlpha=f.warp*(1-f.world);
      ctx.lineWidth=1;
      for(let i=0;i<[280,560,840][level];i++){
        const [a,k,t]=dust[i];
        const d=(k+f.travel*.86)%1;
        const x=Math.cos(a)*w*.7,y=Math.sin(a)*h*.7;
        ctx.strokeStyle=t>.57?'#ffda8ec7':'#bfdaffad';
        const start=d*(1-.31*f.warp*t);
        ctx.beginPath();ctx.moveTo(f.cx+x*start,f.cy+y*start);
        ctx.lineTo(f.cx+x*d,f.cy+y*d);ctx.stroke();
      }
    }
  };
}
