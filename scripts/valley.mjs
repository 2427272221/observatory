// 画面的上 20% 保持透明。投影前的山脊、题签共用同一套地形坐标。
import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
const file=name=>fileURLToPath(new URL('../public/art/'+name+'.webp',import.meta.url));
let seed=52497;
const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const clamp=x=>Math.min(1,Math.max(0,x)),mix=(a,b,t)=>a+(b-a)*t,bell=x=>Math.exp(-x*x);
const table=Array.from({length:65536},()=>2*rng()-1);
function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y);
  const at=(a,b)=>table[((b&255)<<8)+(a&255)];
  const u=x-i,v=y-j;
  return mix(mix(at(i,j),at(i+1,j),u),mix(at(i,j+1),at(i+1,j+1),u),v);
}
const fbm=(x,y)=>noise(x,y)+.57*noise(x*2.3,y*2.1)+.33*noise(x*5.1,y*4.2)+.18*noise(x*11,y*12)+.08*noise(x*24,y*22);
const terrain=[
  [[0,.52],[.1,.37],[.17,.42],[.235,.29],[.26,.36],[.31,.32],[.41,.49],[.47,.4],[.51,.47],[.62,.35],[.65,.41],[.68,.32],[.71,.36],[.775,.27],[.81,.356],[.85,.32],[.91,.47],[1,.41]],
  [[0,.44],[.17,.52],[.25,.46],[.30,.52],[.338,.441],[.351,.458],[.389,.392],[.42,.48],[.44,.475],[.49,.56],[.51,.55],[.56,.586],[.68,.49],[.75,.505],[.82,.47],[.936,.36],[1,.39]],
  [[0,.51],[.17,.49],[.27,.6],[.35,.58],[.46,.687],[.51,.62],[.56,.66],[.607,.56],[.632,.57],[.666,.498],[.71,.59],[.733,.554],[.78,.46],[.81,.497],[.89,.393],[1,.43]],
  [[0,.54],[.11,.49],[.193,.56],[.22,.54],[.29,.666],[.36,.65],[.43,.74],[.48,.76],[.52,.816],[.56,.78],[.62,.81],[.763,.682],[.79,.711],[.91,.617],[1,.53]],
  [[0,.53],[.13,.685],[.198,.78],[.25,.77],[.347,.86],[.41,.86],[.5,.95],[.537,.912],[.588,.93],[.677,.81],[.72,.8],[.796,.685],[.838,.694],[.88,.616],[1,.62]]
];
const w=2400,h=1080;
function pine(x,y,r){
  const ink='#060d20';
  let shape='',side=rng()<.5?1:-1;
  const bow=side*r*.15;
  shape+='<path fill="'+ink+'" d="M'+(x-r*.038)+' '+(y+4)+'q'+bow+' '+(-r*.6)+' '+(bow+r*.04)+' '+(-r)+'q0 '+(r*.6)+' '+(-bow+r*.04)+' '+r+'z"/>';
  for(let j=0;j<8;j++){
    const t=.39+j*.08,u=x+bow*(t+.1),v=y-t*r;
    const a=u+(rng()*.26+.06)*r*side*(1.36-t),b=v-r*(.08+rng()*.11);
    side*=-1;
    shape+='<path fill="none" stroke="'+ink+'" stroke-width="'+Math.max(.8,r*.021)+'" d="M'+u+' '+v+' Q'+a+' '+v+' '+a+' '+b+'"/>';
    for(let k=0;k<6;k++){
      shape+='<ellipse fill="'+ink+'" cx="'+(a+r*(rng()-.5)*.25)+'" cy="'+(b+r*(rng()-.5)*.057)+'" rx="'+(r*(.038+rng()*.072))+'" ry="'+(r*(.021+.03*rng()))+'"/>';
    }
  }
  return shape;
}
for(const [i,knots] of terrain.entries()){
  const data=Buffer.alloc(w*h*4);
  const edge=new Float32Array(w);
  const dark=[[23,44,84],[13,31,64],[8,22,51],[6,16,38],[4,9,22]][i];
  const bright=[[90,120,163],[64,95,145],[41,70,118],[22,42,79],[11,22,49]][i];
  const anchor=i===1?.389:i===2?.666:0;
  for(let x=0;x<w;x++){
    const u=x/w,idx=knots.findIndex(p=>p[0]>u);
    const [a,b]=knots[idx-1],[c,d]=knots[idx];
    const quiet=anchor?1-bell((u-anchor)*105):1;
    const rough=(.019*fbm(u*49,19*i)+.006*fbm(u*171,11*i)+.003*fbm(u*572,i))*quiet;
    const z=(mix(b,d,(u-a)/(c-a))+rough)*h;
    edge[x]=z;
    for(let y=Math.floor(z);y<h;y++){
      const o=4*(w*y+x),v=y/h,depth=v-z/h;
      const m=fbm(13*u+i,v*6);
      // 顺山势斜向皴擦，深沟与被月光照亮的高线交替。
      const warped=u+.025*m+.01*fbm(46*u,v*21)+(.4-u)*depth*.47;
      const stroke=fbm(warped*149,v*8);
      const gouge=fbm(warped*55,v*9);
      const wash=clamp(.48+gouge*.22+stroke*.15+.17*m)*(.92-.45*clamp(depth*5));
      const veil=clamp((.54+.22*fbm(8*u,20*depth))*bell((v-(.51+.117*i))*10));
      const gold=clamp(.77+.6*gouge+.42*stroke)*(.86*bell(depth*733)+.16*bell(depth*58));
      const mica=clamp((stroke+gouge*.6-1.32)*3)*rng()*.36*bell(depth*9);
      const grain=(rng()-.5)*5;
      for(let k=0;k<3;k++)data[o+k]=Math.round(255*clamp((mix(dark[k],bright[k],wash)+
        veil*[52,61,79][k]+(gold+mica)*[203,152,81][k]+grain)/255));
      data[o+3]=Math.round([206,245,255,255,255][i]*clamp(y-z+1));
    }
  }
  let shapes='';
  if(i>=3)for(let j=0;j<180;j++){
    const x=Math.floor(rng()*w);
    if(x>.38*w&&x<.62*w)continue;
    shapes+=pine(x,edge[x]+4,(.18+rng()**3)*(i===3?32:73));
  }
  if(i>0&&i<4){
    for(let j=0;j<13;j++){
      const u=(anchor&&j===0?anchor:rng()*.8+.1);
      for(let k=0;k<22;k++){
        const t=(k-11)/11,x=Math.floor((u+.024*t+.003*rng())*w);
        const y=edge[x]+(j===0?9:34)+Math.sin(t*4)*6+21*rng();
        const a=rng(),r=.53+a*(.8+.43*i);
        shapes+='<circle cx="'+x+'" cy="'+y+'" r="'+r*4+'" fill="#e79141" opacity=".08"/><rect x="'+x+'" y="'+y+'" width="'+r*1.38+'" height="'+r+'" fill="#ffcb75" opacity="'+(.2+.8*a)+'"/>';
      }
    }
  }
  const raw=sharp(data,{raw:{width:w,height:h,channels:4}});
  if(shapes)raw.composite([{input:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">'+shapes+'</svg>')}]);
  await sharp(await raw.png().toBuffer()).extract({left:0,top:h/5,width:w,height:h*.8}).resize(1600,576).webp({quality:91,alphaQuality:91,effort:5}).toFile(file('range-'+i));
  console.log('山脊',i,'灯位',anchor,edge[Math.round(w*anchor)]/h);
}
