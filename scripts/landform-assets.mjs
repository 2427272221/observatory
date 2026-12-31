// 原创底片。云的亮边、山石皴纹、松针与竹叶全部离线生成，浏览器只合成已有图层。
// node scripts/landform-assets.mjs
import sharp from 'sharp';
import {mkdirSync} from 'node:fs';
const dir='public/art/landform';
mkdirSync(dir,{recursive:true});
let seed=91322;
const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const {min,max,abs,sin,cos,exp,pow,floor,round}=Math;
const clip=x=>min(1,max(0,x)),lerp=(a,b,x)=>a+(b-a)*x;
const smooth=x=>clip(x)**2*(3-2*clip(x));
const noiseMap=Float32Array.from({length:65536},()=>rnd()-.5);
function noise(x,y){
  const a=floor(x),b=floor(y),u=smooth(x-a),v=smooth(y-b);
  const lookup=(x,y)=>noiseMap[(x&255)+((y&255)<<8)];
  return lerp(lerp(lookup(a,b),lookup(a+1,b),u),lerp(lookup(a,b+1),lookup(a+1,b+1),u),v);
}
function fractal(x,y,n=6){
  let s=0,a=1;
  while(n--){s+=noise(x,y)*a;const p=x*1.87+y*.91;x=p;y=y*1.87-p*.46+14.97;a*=.53}
  return s;
}
async function plate(name,w,h,paint){
  const data=Buffer.alloc(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const rgba=paint(i/w,j/h,i,j);
    const k=4*(i+j*w);
    if(rgba)for(let c=0;c<4;c++)data[k+c]=round(clip(rgba[c])*255);
  }
  const r=await sharp(data,{raw:{width:w,height:h,channels:4}}).webp({quality:91,alphaQuality:93}).toFile(dir+'/'+name+'.webp');
  console.log(name,r.size);
}
const blend=(a,b,k)=>a.map((v,i)=>lerp(v,b[i],clip(k)));
// 云团先由疏密不一的隆起勾出外沿，再以分形噪声吹散，保留下缘的水平风切。
const banks=[
  [.02,.55,.16,.30],[.105,.53,.093,.19],[.18,.57,.09,.17],[.235,.61,.066,.12],[.29,.65,.083,.086],
  [.95,.59,.16,.23],[.86,.585,.094,.14],[.79,.61,.105,.092],[.725,.634,.061,.065],
  [.21,.235,.12,.054],[.31,.253,.10,.027],[.53,.18,.16,.019],[.77,.315,.098,.021],
  [.93,.197,.11,.052],[.658,.239,.085,.016],[.33,.71,.18,.05],[.64,.74,.3,.047],
];
await plate('banks',1800,960,(x,y)=>{
  if(y<.1||y>.85)return;
  const g=fractal(12*x+3.4,10*y+5),small=fractal(75*x,46*y,4);
  const u=x+.014*g+.005*small,v=y+.06*g+.02*small+.022*(x-.5);
  let a=-10;
  for(const [cx,cy,w,h] of banks){
    if(abs(u-cx)>w*1.55)continue;
    a=max(a,(1-((u-cx)/w)**2-((v-cy)/(h*(v>cy?.53:1)))**2)*min(h,.13));
  }
  const streak=fractal(5*x,54*y+1.9*g);
  const d=a+.013*streak;
  const strands=smooth((streak+.14)*1.6)*smooth((.139-abs(y-.6-.04*g))/.16);
  const cover=max(.93*smooth((d+.013)/.028),.26*strands,.21*smooth((d+.084)/.084));
  if(!cover)return;
  const high=clip(.43+g*.78+small*.29+streak*.22+.37*exp(-abs(d)*69)+(.52-y)*1.36);
  return [...blend([.34,.56,.71],[1,.992,.89],high),cover*smooth((y-.1)/.056)*smooth((.85-y)/.15)];
});
// 主画面中间是低谷。峰顶的侧锋、背阴与水中的倒像共用同一条轮廓。
const profiles=[
 [.25,.27,.16,.32,.24,.36,.29,.42,.37,.45,.40,.46,.30,.34,.22,.32,.14,.24,.28],
 [.24,.15,.32,.31,.39,.33,.41,.52,.45,.54,.48,.52,.42,.39,.44,.28,.31,.22,.31],
 [.12,.22,.20,.39,.35,.45,.54,.57,.60,.63,.55,.56,.50,.43,.37,.31,.33,.19,.11],
 [.28,.32,.36,.50,.53,.65,.64,.72,.74,.78,.71,.69,.59,.62,.47,.40,.27,.23,.24],
];
function elevation(x,k){
  const row=profiles[k],s=clip(x)*17.9999,i=floor(s);
  return lerp(row[i],row[i+1],s-i)+.082*fractal(29*x,k+5)+.025*fractal(171*x,17*k)+.011*noise(800*x,8);
}
function slopes(x,y){
  let result=[.68,.85,.85,0];
  for(let k=0;k<4;k++){
    const rim=elevation(x,k),d=y-rim;
    if(d<0||k===3&&y>.67)continue;
    const mist=clip(.16+1.9*d+.098*fractal(x*7,y*29));
    const tex=fractal(82*x+8*y,3*y+k,5);
    const normal=elevation(x-.008,k)-elevation(x+.008,k);
    const face=clip(.42+normal*3.8+tex*.73+.128*noise(x*900,y*14));
    const wash=blend([.028,.134,.195],[.35,.63,.65],(.83-k*.249)*(.68+face*.45));
    result=[...blend(wash,[.74,.888,.88],mist*(.99-.166*k)),.68+.103*k];
  }
  return result;
}
await plate('ravine',2048,520,(x,y)=>{
  const water=.678,below=y>water;
  const ripple=below?fractal(x*14,y*231,4):0;
  const u=below?x+.016*ripple:x;
  const v=below?water-(y-water)*1.75+.094*ripple:y;
  let [r,g,b,a]=slopes(u,v);
  if(!below){
    const vapor=smooth((fractal(x*7.1,y*34.8)+.34)*1.88)*smooth(1-abs(y-.493)*5.2);
    return [...blend([r,g,b],[.91,.959,.946],.52*vapor),max(a,vapor*.53)*smooth((water-y)*43+.25)];
  }
  const sun=exp(-abs(x-.601+ripple*.16)*23);
  const shine=pow(clip(.47+ripple+.1*noise(x*77,y*520)),5)*(.23+.88*sun);
  const river=blend([.028,.14,.206],[.54,.81,.82],.46-(y-water)*1.28+sun*.16);
  return [...blend(blend(river,[r,g,b],.52*a),[1,.93,.69],shine),smooth((1-y)*6.2)];
});
let s='';
function draw(d,c,attr=''){s+='<path fill="'+c+'" d="'+d+'" '+attr+'/>'}
function line(d,c,w,opacity=1){draw(d,'none','stroke="'+c+'" stroke-width="'+w+'" opacity="'+opacity+'" stroke-linecap="round"')}
function oval(x,y,rx,ry,c,opacity=1){s+='<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+c+'" opacity="'+opacity+'"/>'}
async function art(name,w,h){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w*2+'" height="'+h*2+'" viewBox="0 0 '+w+' '+h+'">'+s+'</svg>';
  const result=await sharp(Buffer.from(svg)).webp({quality:94,alphaQuality:96}).toFile(dir+'/'+name+'.webp');
  console.log(name,result.size);s='';
}
// 苍松。树皮轮廓和向光的断皴分开，按扇面散针，不用重复剪影。
draw('M0 411L0 260Q60 258 107 290L174 317L201 352L265 380L334 411Z','#061727');
draw('M0 266L79 281L143 320L197 342L158 313L100 278L0 248Z','#27505a');
for(let i=0;i<160;i++){
  const x=rnd()*188,y=258+x*.49+rnd()*48;
  line('M'+x+' '+y+'l'+(5+rnd()*16)+' '+(2+rnd()*10),i%3?'#091d2c':'#547473',.42+1.8*rnd(),.48);
}
draw('M0 351Q79 299 83 247Q83 206 135 211Q202 220 193 175Q189 158 206 139Q180 141 178 169Q190 199 144 189Q105 176 86 191Q57 208 44 242Q35 275 0 273Z','#061925');
draw('M0 288Q56 266 58 235Q96 178 133 199Q165 208 185 192Q168 185 145 191Q87 151 49 222L25 260L0 264Z','#28484a');
for(const [d,w] of [['M47 259Q69 197 103 199T179 201',2],['M76 212Q30 191 31 135T5 80',10],['M87 203Q59 156 95 116T86 73',8],['M109 195Q138 181 163 137T216 94',6],['M178 194Q231 177 256 201T321 188',6],['M187 171Q193 122 259 130T306 106',4],['M106 196Q169 167 156 98T193 35',8],['M159 118L127 103L105 69',4]]){
 line(d,'#0c222b',w);s+='<g transform="translate(-1,-2)">';line(d,'#587061',w*.21,.85);s+='</g>';
}
for(let j=0;j<28;j++){
 const x=33+rnd()*61;
 line('M'+x+' '+(299-x*.64)+'q-8 -28 19 -56','#987758',.5+rnd(),.34);
}
for(const [x,y,r] of [[193,36,57],[110,69,50],[41,90,65],[212,94,40],[147,100,35],[293,107,44],[244,131,34],[15,156,60],[103,130,38],[65,167,39],[320,185,45],[264,193,49],[140,166,38]]){
 for(let b=0;b<16;b++){
  const u=x+(rnd()-.5)*r*1.52,v=y+(rnd()-.52)*r*.48;
  line('M'+x+' '+(y+6)+'Q'+u+' '+(y+11)+' '+u+' '+v,'#0b2629',1.7);
  const tint=v<y-3?'#1f4a43':'#0c3233';
  oval(u,v,r*.28,r*.132,tint);
  for(let n=0;n<38;n++){
    const a=rnd()*4.75-.8,d=(.13+.32*rnd())*r;
    const xx=u+d*cos(a),yy=v-.78*d*sin(a);
    line('M'+u+' '+v+'Q'+(u+d*.74*cos(a))+' '+(yy+2)+' '+xx+' '+yy,rnd()<.16&&yy<y-6?'#91a277':rnd()>.46?tint:'#061d27',.34+rnd()*.95,.9);
  }
 }
}
await art('pine',380,410);
// 竹竿逐节收细，叶梢以一笔收锋。
for(let i=0;i<13;i++){
 const x=160+i*17+rnd()*12,k=(rnd()-.29)*.5,top=20+100*rnd();
 const c=i<5?'#1d4b4d':'#092330';
 const stem=y=>x+k*(y-415);
 for(let y=425;y>top;y-=45){
  const u=stem(y);
  line('M'+u+' '+y+'l'+(-45*k)+' -45',c,2+y*.011);
  line('M'+(u-2)+' '+y+'l'+(-45*k)+' -44','#7da079',.9,.56);
  line('M'+(u-4)+' '+y+'h8','#9dab78',1,.78);
  for(const dir of [-1,1]){
   if(rnd()<.31)continue;
   const reach=dir*(23+rnd()*42),v=y-24-rnd()*22;
   line('M'+u+' '+y+'q'+(reach*.44)+' -44 '+reach+' '+(v-y),c,1.34);
   for(let j=0;j<8;j++){
    const k=.32+j*.095;
    s+='<g transform="translate('+(u+reach*k)+' '+(y+(v-y)*k-10*sin(3.14*k))+') rotate('+(dir*90-90+(rnd()-.51)*110)+') scale('+(rnd()*.6+.55)+')">';
    draw('M0 0Q15 -6 39 9Q14 3 0 0',rnd()<.13?'#517562':c);s+='</g>';
   }
  }
 }
}
await art('bamboo',340,425);
