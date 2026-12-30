import {patterns,lodges,type Pattern,type Id} from './catalog';
import {directions,mansionNames,type Direction} from './compass';
import {random,tau} from './math';
import {arc,dot,flare,halo,line,rim,type Ink} from './worlds/ink';
import {paintYear,type Year} from './years';

type Subject={world:Id}|{card:Direction}|Year;
const gold='#efd293',cream='#fff3d5';
const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;

// 年轮卡只接收每月汇总。所有卡片都不绘制个人文字和地址栏参数。
function constellation(c:Ink,p:Pattern){
  const xs=p.points.map(a=>a[0]),ys=p.points.map(a=>a[1]);
  const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
  const scale=239/Math.max(...p.points.map(([x,y])=>Math.hypot(x-cx,y-cy)));
  const stars=p.points.map(([x,y,,v])=>({x:(x-cx)*scale,y:(cy-y)*scale,v}));
  for(const [i,j] of p.edges){
    const a=stars[i],b=stars[j];
    line(c,[[a.x,a.y],[b.x,b.y]],'#ffd4874f',6);
    line(c,[[a.x,a.y],[b.x,b.y]],gold,2);
  }
  for(const {x,y,v} of stars){
    halo(c,x,y,89*v,'#ffc25a8c');flare(c,x,y,29*v,cream);
    dot(c,x,y,4+4*v,'#fffbe6');arc(c,x,y,13+5*v,'#ffdb9588',1.8);
  }
}
function paint(c:Ink,subject:Subject,title:string,art?:HTMLImageElement){
  const p='world' in subject?patterns.find(p=>p.id===subject.world):undefined;
  const n='year' in subject?0:'card' in subject?8+directions.indexOf(subject.card):patterns.indexOf(p!);
  const rnd=random(2028+59*n);
  const ink=['#174960','#314061','#324079','#245868','#325976','#4b3b66','#3b5260','#25476d','#164e52','#653337','#385475','#344665'][n];
  const night=c.createLinearGradient(0,0,0,1620);
  ['#030e21',ink,'#101e33','#071323'].forEach((v,i)=>night.addColorStop([0,.53,.78,1][i],v));
  c.fillStyle=night;c.fillRect(0,0,1080,1620);
  for(let i=0;i<3200;i++){
    const x=rnd()*1080,y=i%2?rnd()*1460:1160-x*.72+(rnd()+rnd()+rnd()-1.5)*293;
    const r=.45+rnd()**5*2.7;
    if(r>2.85)halo(c,x,y,4.8*r,'#d3deff6a');
    dot(c,x,y,r,i%5?'#e3edffa1':'#ffe5aecc');
  }
  // 三重山影，山脊用固定种子的细碎起伏收边。
  for(let k=0;k<3;k++){
    c.beginPath();c.moveTo(0,1620);
    for(let x=0;x<=1080;x+=3){
      const y=1360+63*k-Math.abs(x-490)*.27+32*Math.sin(x*.014+2*k)+12*Math.cos(x*.046)+12*rnd();
      c.lineTo(x,y);
    }
    c.lineTo(1080,1620);c.fillStyle=['#2a445caa','#142940ec','#061427'][k];c.fill();
    c.strokeStyle='#e3c88868';c.lineWidth=1.5;c.stroke();
  }
  if('year' in subject)paintYear(c,subject);
  else{
    c.save();c.translate(436,795);
    for(const radius of [284,303,351,362,401])arc(c,0,0,radius,'#eac183a8',1.8);
    rim(c,0,0,361,144,'#f6d28c',6);
    for(let i=0;i<28;i++){
      c.save();c.rotate(i*tau/28);
      c.textAlign='center';c.font='24px Atlas,serif';c.fillStyle=gold;c.fillText(lodges[i],0,-316);
      dot(c,0,-388,2.6,gold);c.restore();
    }
    if(p)constellation(c,p);
    else if(art){
      const side=Math.min(art.naturalWidth,art.naturalHeight);
      c.save();c.beginPath();c.arc(0,0,279,0,tau);c.clip();
      c.drawImage(art,(art.naturalWidth-side)*.5,(art.naturalHeight-side)*.36,side,side,-280,-280,560,560);
      c.restore();
    }
    c.restore();
  }
  c.strokeStyle='#d4b47799';c.lineWidth=2;c.strokeRect(28,28,1024,1564);
  c.strokeRect(39,39,1002,1542);
  for(const x of [39,1041])for(const y of [39,1581])flare(c,x,y,14,gold);
  c.fillStyle=gold;c.textAlign='center';c.font='38px Atlas,serif';c.fillText('观  星  台',540,158);
  line(c,[[342,186],[738,186]],'#ecc48099',1.5);flare(c,540,186,11,gold);
  if(!('year' in subject)){
    c.fillStyle=cream;c.font='112px Brush,serif';
    [...title].forEach((ch,i)=>c.fillText(ch,912,362+i*132));
    c.font='30px Atlas,serif';c.fillStyle=gold;
    const caption='card' in subject?mansionNames(subject.card).join('  ·  '):p!.verse;
    c.fillText(caption,522,1294);
    c.save();c.translate(912,605);c.rotate(-.056);
    c.fillStyle='#bb3926';c.fillRect(-38,-59,76,118);
    c.strokeStyle='#f6c796';c.lineWidth=2;c.strokeRect(-33,-54,66,108);
    c.font='44px Brush,serif';c.fillStyle=cream;c.fillText('观',0,-9);c.fillText('星',0,40);c.restore();
  }
  c.font='italic 49px Georgia,serif';c.fillStyle=cream;c.fillText('pub.kk',540,1495);
  c.font='22px monospace';c.fillStyle=gold;c.fillText('·  '+('year' in subject?subject.year:String(n+1).padStart(2,'0'))+'  ·',540,1540);
}

export function sharing(){
  const dialog=get<HTMLDialogElement>('share-sheet'),image=get<HTMLCanvasElement>('postcard');
  const download=get<HTMLAnchorElement>('save-png'),url=get<HTMLInputElement>('share-url'),note=get('share-note');
  let generation=0;
  function release(){
    generation++;
    if(download.hasAttribute('href'))URL.revokeObjectURL(download.href);
    download.removeAttribute('href');
  }
  async function show(subject:Subject){
    release();const run=generation;
    const target=new URL(import.meta.env.BASE_URL.replace(/\/?$/,'/'),location.origin);
    const annual='year' in subject;
    url.hidden=get('copy-link').hidden=annual;
    const title=annual?subject.year+'年轮星环':'world' in subject?patterns.find(p=>p.id===subject.world)!.name:get('beast-name').textContent!.slice(-2);
    const art='card' in subject?get('beast-art').querySelector('img')!:undefined;
    if('card' in subject)target.searchParams.set('card',subject.card);
    else if('world' in subject)target.searchParams.set('world',subject.world);
    url.value=annual?'':target.href;image.hidden=true;note.textContent='正在绘制…';
    image.setAttribute('aria-label',title+' · 观星台分享卡');
    download.download='观星台-'+title+'-pub.kk.png';
    dialog.showModal();
    try{
      await Promise.all([document.fonts.load('112px Brush',title),document.fonts.load('30px Atlas','星'),art?.decode()]);
      if(run!==generation)return;
      paint(image.getContext('2d')!,subject,title,art);
      const png=await new Promise<Blob|null>(ok=>image.toBlob(ok,'image/png'));
      if(run!==generation)return;
      if(!png)throw Error('PNG');
      download.href=URL.createObjectURL(png);image.hidden=false;note.textContent='1080 × 1620 · PNG';
    }catch{if(run===generation)note.textContent=annual?'出图失败，请重试。':'出图失败，可复制下方直达链接。'}
  }
  get('copy-link').onclick=async()=>{
    try{await navigator.clipboard.writeText(url.value);note.textContent='已复制直达链接'}
    catch{url.focus();url.select();note.textContent='链接已选中，请手动复制'}
  };
  get('share-close').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  dialog.onclose=release;
  return {dialog,show};
}
