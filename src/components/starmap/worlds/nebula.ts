import type { Pair, Vec } from '../catalog';
import { random, smooth, tau } from '../math';
import { arc, halo, line, night, rim, type Plate, type Scene } from './ink';
import { soft } from './light';

// 只用带种子的几何分布生成星云。每个簇的形状、空间中心、局部倾角与呼吸相位各自独立。
const islands = [
  [-.316,-.018,.075,.133,.062,-.79],
  [-.137,-.218,-.073,.107,.075,.34],
  [.026,.034,.082,.155,.089,-.55],
  [.25,-.152,.013,.116,.055,-.72],
  [.313,.093,-.12,.074,.051,.85],
  [.137,.228,.055,.116,.062,-.12],
  [-.189,.181,-.09,.074,.073,-.72],
];
const colors=[0x438de0,0x5fb3ee,0x88d5f7,0xd2eeff,0xfff5dc,0xeb715b];

export function nebula(p:Plate):Scene {
  const {w,h,x,y,paper:c,portrait,unit}=p;
  const ctx=p.light;
  const rng=random(3527801);
  const radius=portrait?Math.min(w*1.24,h*.77):Math.min(w*.811,h*1.08);
  const normal=()=>rng()+rng()+rng()+rng()-2;
  const swatches=[1,2,0,3,5,1,2];
  night(p,682,['#030719','#081835','#040b1e']);
  halo(c,x,y,.57*radius,'#123d7188');
  // 稀疏的外圈弧线给出旋转参照，刻度没有实际测量含义。
  c.save();c.translate(x,y);c.rotate(portrait?-1.13:-.32);
  c.scale(1,.71);
  arc(c,0,0,radius*.481,'#b0daff43',.72,.14,5.8);
  rim(c,0,0,radius*.49,180,'#9fcdf452',10);
  c.setLineDash([2,7]);
  arc(c,0,0,radius*.454,'#80b3db70',.8);
  c.restore();
  line(c,[[x-4,y],[x+4,y]],'#eed59b99');
  line(c,[[x,y-4],[x,y+4]],'#eed59b99');
  const groups=islands.map(([u,v,z,sx,sy,angle],g)=>{
    const center:Vec=portrait?[v,-u,z]:[u,v,z];
    const buckets=Array.from({length:colors.length*3},()=>[] as number[]);
    const sin=Math.sin(angle),cos=Math.cos(angle);
    const count=[1270,1130,1940,1230,490,1040,790][g];
    for(let i=0;i<count;i++){
      const stray=rng()<.124?1.68:1;
      const a=normal(),b=normal(),d=normal();
      const theta=tau*rng();
      const dx=a*sx*stray,dy=(b+.39*Math.sin(a*3.5+g)-.22*a*a)*sy*stray;
      const xx=dx*cos-dy*sin,yy=dy*cos+dx*sin;
      const zz=sy*(d*.98+.41*Math.cos(3*a+g));
      const tone=rng()<.68?swatches[g]:Math.floor(rng()*5);
      const bright=rng()**3;
      const size=bright>.8?2:bright>.19?1:0;
      buckets[tone*3+size].push(portrait?yy:xx,portrait?-xx:yy,zz,theta);
    }
    return {center,buckets};
  });
  const slots:Pair[]=groups.map(()=>[0,0]);
  let yaw=0,tilt=0;
  return {slots,
    turn(dx,dy){yaw+=dx;tilt+=dy},
    draw(time,[mx,my],_still,_focus,arrival){
      // 粒子绕各自的深度轴分离，再落回对应点簇，末帧恢复原坐标。
      const scatter=smooth(.13,.49,arrival)*(1-smooth(.49,.93,arrival));
      const a=yaw+.085*Math.sin(time*.135),b=tilt+.053*Math.sin(time*.23);
      const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
      ctx.begin(true);
      for(const [g,{center,buckets}] of groups.entries()){
        const t=time*.58+g*.91;
        const scale=1+.055*Math.sin(t);
        const u=center[0]+.009*Math.cos(t*.7),v=center[1]+.007*Math.sin(t*.85),k=center[2];
        const ax=u*ca+k*sa,az=k*ca-u*sa;
        const ay=v*cb-az*sb,depth=v*sb+az*cb;
        const perspective=radius/(1-.45*depth);
        const pt=slots[g];
        pt[0]=x+ax*perspective;pt[1]=y+ay*perspective;
        ctx.point(pt[0],pt[1],perspective*.19,swatches[g]===5?0xbb3826:0x227bd4,.16,soft);
        for(let j=0;j<buckets.length;j++){
          const data=buckets[j];
          if(!data.length)continue;
          const level=j%3;
          const color=colors[Math.floor(j/3)];
          const alpha=(.41+.235*level)*(.86+.39*depth);
          const size=(1.23+.87*level)*unit;
          for(let i=0;i<data.length;i+=4){
            const dx=data[i]*scale,dy=data[i+1]*scale,dz=data[i+2]*scale;
            const z=dz*ca-dx*sa;
            const d=depth+dy*sb+z*cb;
            const mag=1/(1-.45*d);
            let xx=x+(ax+dx*ca+dz*sa)*radius*mag;
            let yy=y+(ay+dy*cb-z*sb)*radius*mag;
            // 研究点云在指针附近被轻轻推开，留下一个可感知的空腔。
            if(scatter){
              const theta=data[i+3]+scatter*(1.1+dz*4),radius=perspective*scatter*(.08+.52*Math.abs(dz)+.34*Math.abs(Math.sin(data[i+3]*6)));
              xx+=Math.cos(theta)*radius;yy+=Math.sin(theta)*radius;
            }else if(mx>=0&&my>=0){
              const ux=xx-mx,uy=yy-my,r2=ux*ux+uy*uy;
              if(r2<48400){
                const push=(1-Math.sqrt(r2)/220)**2;
                xx+=ux*.16*push;yy+=uy*.16*push;
              }
            }
            const r=.5*size*mag*(1+.1*Math.sin(t+data[i+3]));
            ctx.point(xx,yy,r,color,alpha);
          }
        }
      }
      ctx.end();
    }};
}
