/** 仅在制作素材时运行。保留原山脊，将不透明的两重近山分离出来。 */
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
const file=name=>fileURLToPath(new URL('../public/art/'+name+'.webp',import.meta.url));
let seed=7201;
const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const clamp=x=>Math.min(1,Math.max(0,x));
const lerp=(a,b,s)=>a+(b-a)*s;
const sq=x=>x*x, bell=x=>Math.exp(-x*x);
const table=Array.from({length:65536},()=>2*rng()-1);
function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y);
  const at=(a,b)=>table[((b&255)<<8)+(a&255)];
  const u=x-i,v=y-j;
  return lerp(lerp(at(i,j),at(i+1,j),u),lerp(at(i,j+1),at(i+1,j+1),u),v);
}
const fbm=(x,y)=>noise(x,y)+.57*noise(x*2.3,y*2.1)+.33*noise(x*5.1,y*4.2)+.15*noise(x*11,y*12)+.08*noise(x*24,y*22);
const encode=(data,width,height,name,q=88)=>sharp(data,{raw:{width,height,channels:4}}).webp({quality:q,alphaQuality:96,effort:5}).toFile(file(name));

async function hills(){
  const {data,info:{width:w,height:h}}=await sharp(file('hills')).raw().toBuffer({resolveWithObject:true});
  const top=Buffer.alloc(data.length),near=Buffer.alloc(data.length);
  const clusters=[.052,.221,.304,.684,.788,.93];
  for(let x=0;x<w;x++){
    const village=Math.max(...clusters.map(u=>bell((x/w-u)/.033)));
    let border=h;
    for(let y=0;y<h;y++){
      const i=(y*w+x)*4,alpha=data[i+3];
      if(!alpha)continue;
      const lamp=data[i]>data[i+2]+12;
      if(alpha===255)border=Math.min(border,y);
      for(let k=0;k<3;k++){
        const stone=data[i+k];
        if(alpha===255){
          const relief=(.6+.4*noise(x/130,y/70))*[6,10,15][k];
          near[i+k]=Math.min(255,stone*(lamp?.37+village*1.08:1.14)+relief);
        }else{
          top[i+k]=Math.min(255,stone*(lamp?.28+village*1.03:.87));
        }
      }
      // 近山背后多留一截出血，视差移动时不会透出天空。
      top[i+3]=alpha===255?245:alpha;
      if(alpha===255){
        near[i+3]=255;
        const src=(Math.max(0,border-1)*w+x)*4;
        for(let k=0;k<3;k++)top[i+k]=Math.round(lerp(top[src+k], [14,32,49][k],clamp((y-border)/120)));
      }
    }
  }
  await encode(top,w,h,'peaks');
  await encode(near,w,h,'ridge',92);
}
async function mist(){
  const w=1440,h=300,rgba=Buffer.alloc(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4,u=x/w,v=y/h;
    const d=v-.5+.072*fbm(7*u,3*v);
    const n=fbm(9*u,15*d+.87*noise(5*u,6*v));
    const veil=bell(d*4)*(.54+.24*n)+.21*bell((d-.055*n)*12);
    rgba.set([152,191,205,Math.round(255*clamp(veil)*clamp(Math.min(u,1-u)*14)*clamp(Math.min(v,1-v)*9))],i);
  }
  await encode(rgba,w,h,'mist',76);
}
await hills();
await mist();
