// 八帧套色小版画，图文署名 pub.kk，CC BY 4.0。制版不依赖远程图片。
import sharp from 'sharp';
import {writeFileSync} from 'node:fs';

const plates=[
  ['life','market','六点的橘子','fragment','2026-03-08','市集 晨光','菜摊借了一小块太阳，找零的时候送给我。','清晨的遮篷下，竹筐盛满橘子，日轮从屋脊升起',
   '到市集时，太阳还没越过那排瓦。卖橘子的人先揭了篷布，整条街忽然亮了半截。\n\n她把一只带叶的塞进我手里，说这个皮薄，路上吃。剥到第二瓣，屋脊上才露出今天的太阳。'],
  ['make','tenon','留一线给春天','project','2026-04-17','木作 榫卯','给旧凳配一根新横档。','两块错开的木料，榫头对准长方形卯眼',
   '榫头往卯眼里送了三次。头一次卡在门口，第二次进去一半，抽出来，看见木头的肩上有一道发亮的细痕。\n\n沿着亮处刮掉一层薄屑。再推，咔哒一声，旧凳子的四只脚终于一起碰到了地。'],
  ['research','microscope','一滴水的边界','article','2026-03-28','显微镜 观察','调焦轮转过半圈，水滴多出一层岸。','弯臂显微镜旁，圆形视野内有数枚细小的椭圆',
   '低倍镜下，水滴的边缘是一道黑色的弧。弧边停着一只透明的小舟。我把它画在本子上，旁边空出一格，等它动一动。\n\n碰了碰载玻片，整片海都在动。那一格里最后写的是，手要离桌子远一点。'],
  ['visual','woodcut','刻出一场雪','gallery','2026-02-02','版画 雪','白纸上，最深的刀痕最亮。','靛蓝山峦、赭红日轮与留白的雪线',
   '在梨木板上刻夜山，先舍去一条路，再舍去几枝细松。最后才拿三角刀，沿山脊轻轻走了一遍。\n\n揭纸的时候，那条路通向了另一边。雪也落到了左肩上。'],
  ['image','projector','空座位的电影','fragment','2026-05-09','放映机 胶片','片尾过了，灰尘还在演。','双盘老放映机投出一束金色的光',
   '楼上的老放映机有两只耳朵，一只越来越轻，另一只慢慢重起来。\n\n字幕跑完，银幕白了。有人在最后一排抖开大衣，光柱里就又下了一场雪。'],
  ['sound','gramophone','铜花开口','fragment','2026-02-19','留声机 唱针','在第一声歌唱之前，先听到屋子。','木匣上的唱片与一朵卷边的铜喇叭',
   '留声机的喇叭朝着窗，像一朵不肯合拢的铜花。针落下去，先是一阵细沙，然后有人轻轻清了清嗓子。\n\n听到这里，我也坐直了一点。'],
  ['text','rubbing','石头的背面','article','2026-05-20','碑拓 墨','一张湿纸把石头上的风带回屋。','刻有山水纹样的石碑、白纸和拓包',
   '纸贴上碑面，软刷顺着凹处一点点按下去。拓包从淡处起，扑，扑，扑。树影来过几次，纸上的黑才渐渐匀了。\n\n揭下这一张，指尖忽然很轻。一块抱不动的石头，现在能卷起来，搁进袖里。'],
  ['far','lighthouse','隔一阵，海就亮了','place','2026-04-30','海岸 灯塔','在两次扫过的灯光之间数浪。','红白灯塔立在岬角，光束扫过远帆和层层海浪',
   '潮声把岬角围了起来。我坐在最末一级台阶，试着在灯塔两次照到鞋尖之间，数清上岸的浪。\n\n第三回数到一半，一条小船从黑里浮出来。甲板上也有人，朝岸边举了一下手电。']
];
const ink='#11263a',sea='#326073',fog='#83a39b',paper='#f5dfaf',rust='#c35738',gold='#e9a65c';
const path=(d,fill=ink,stroke='none',w=2)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
const cut=(d,color=paper,w=2)=>path(d,'none',color,w);
const disc=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const turn=(x,y,r,svg)=>'<g transform="translate('+x+' '+y+') rotate('+r+')">'+svg+'</g>';
const oval=(x,y,w,h,c)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" fill="'+c+'"/>';
const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
const reel=x=>turn(x,108,0,disc(0,0,78,ink)+disc(0,0,70,gold)+disc(0,0,66,ink)+repeat(6,i=>turn(0,0,i*60,disc(0,-42,18,fog)))+disc(0,0,9,paper));
const horizon=path('M0 260 95 190 140 215 300 85 413 189 505 150 580 221 688 167 800 240V420H0Z',sea)+
  path('M0 269 95 184 140 209 300 80 407 181 312 114 350 159 288 117 212 171 234 143 131 237 80 213Z',paper);
const water=repeat(16,i=>cut('M-20 '+(290+i*9)+'q65 -16 122 0t122 0t122 0t122 0t122 0t122 0t122 0',i%4?fog:paper,2));
const pine=(x,y,s)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+path('M-3 0 0-180 6 0 M0-179 -29-110 -10-122 -43-66 -18-74 -53-22 1-42 48-26 16-78 39-68 11-130 29-118Z')+'</g>';
const scenes=[
  disc(553,128,75,rust)+path('M0 227 110 155 239 225 361 182 490 242 662 160 800 212V420H0Z',sea)+
    rect(97,40,12,290,ink)+rect(407,40,12,290,ink)+repeat(7,i=>path('M'+(18+i*68)+' 54h68l-21 68q-35 40-68 0Z',i%2?rust:paper))+rect(0,305,800,115,ink)+
    repeat(3,i=>turn(150+i*238,304,0,repeat(11,j=>disc((j%5-2)*40+Math.floor(j/5)*15,-Math.floor(j/5)*34,23,j%3?gold:rust)+cut('M'+((j%5-2)*40+Math.floor(j/5)*15)+' '+(-Math.floor(j/5)*34-18)+'q-22-22-28-10',ink,5))+path('M-110 0H110L83 86H-83Z',sea)+repeat(6,j=>cut('M-89 '+(9+j*11)+'q89 12 178 0',paper)))) ,
  turn(386,204,-24,path('M-420-105H-80L-23-60V88H-420Z',ink)+rect(-420,-60,397,119,rust)+path('M-420-105H-80L-23-60H-420Z',gold)+
    path('M-23-32H48L81-6V34H-23Z',ink)+rect(-23,-7,104,31,gold)+path('M-23-32H48L81-7H-23Z',paper)+
    path('M109-255H280V285H109Z',ink)+path('M109-255L157-213V285H109Z',rust)+rect(157,-214,132,469,gold)+rect(110,-36,47,83,ink)+
    repeat(12,i=>cut('M-400 '+(i*8-44)+'q100 -11 191 0t170 0',gold,1)+cut('M'+(167+i*10)+' -193q9 103 0 184t0 234',rust,1))),
  disc(530,180,131,sea)+disc(530,180,122,ink)+repeat(15,i=>turn(530+78*Math.sin(i*13.8),180+80*Math.cos(i*3.4),i*71,oval(0,0,19,7,i%3?fog:gold)+oval(2,0,6,3,ink)))+
    path('M147 373H465L429 340H333C526 85 329 76 296 126L313 164C388 146 409 275 264 338H182Z')+
    turn(268,150,28,rect(-19,-115,38,210,ink)+rect(-36,-85,72,126,rust)+rect(-36,-77,72,9,gold)+rect(-36,21,72,10,gold)+rect(-31,-121,62,15,ink))+
    rect(138,256,203,14,ink)+disc(336,173,29,ink)+disc(336,173,20,gold)+disc(336,173,9,rust),
  disc(531,134,87,rust)+horizon+repeat(24,i=>cut('M'+(301+i*5)+' '+(100+5*i)+'l-103 134 35-24-80 105',i%3?fog:paper,2))+
    path('M0 260 Q134 245 300 332 T800 212V420H0Z',ink)+repeat(18,i=>pine(485+18*i,327-4*i,.34+i%5*.067))+pine(71,355,1.45)+pine(144,362,1)+
    repeat(6,i=>cut('M'+(250+i*6)+' 430Q510 381 390 365T487 334',paper,3)),
  path('M364 212 800 32V391L364 260Z',paper)+repeat(45,i=>disc(476+i*7,210+Math.sin(i*21)*(20+i*2),i%3+1,gold))+
    reel(152)+reel(339)+path('M106 181H373V321H106Z M194 319H272L341 421H304L234 347 166 421H117Z')+
    rect(122,198,210,106,rust)+rect(338,215,66,42,ink)+rect(397,201,17,72,ink)+repeat(9,i=>rect(145+i*11,211,5,66,ink))+disc(296,260,23,ink)+disc(296,260,14,gold),
  rect(205,287,360,100,ink)+rect(219,300,332,68,rust)+rect(228,308,314,53,ink)+rect(188,278,392,17,gold)+oval(366,262,154,16,ink)+oval(366,261,44,6,rust)+
    cut('M520 278V168q0-50-54-46 M520 214 404 249v13',ink,18)+path('M534 168Q355 204 274 63L243 230Q355 158 526 190Z',rust)+
    turn(301,141,28,oval(0,0,95,128,gold)+oval(0,0,83,117,ink)+repeat(22,i=>turn(0,0,i*360/22,cut('M20 0Q46 8 79 0',gold,2)))+disc(0,0,16,rust))+disc(386,333,9,gold),
  path('M204 368V112Q219 35 333 30Q450 35 464 112V368Z')+rect(172,354,321,34,sea)+rect(247,112,345,222,paper)+rect(260,122,258,201,ink)+
    cut('M269 284 335 199 373 227 423 165 501 260 M305 261 332 232 346 251 M392 228 429 193 444 214',paper,6)+disc(340,169,22,paper)+
    repeat(5,i=>cut('M300 '+(277+8*i)+'q27 -8 52 0t52 0t52 0',paper))+turn(541,291,31,rect(-24,-134,48,120,rust)+oval(0,0,71,38,sea)+oval(0,11,70,28,ink)+rect(-33,-75,66,10,gold)),
  disc(170,175,83,rust)+rect(0,265,800,155,sea)+water+path('M0 410 232 307 462 291 502 317 655 332 800 390V420H0Z')+
    path('M387 304 408 121H459L483 307Z',paper)+path('M401 184H466L473 236H396Z',rust)+path('M392 120H475V132H392Z M391 85 434 48 477 85Z M425 306V265H444V306Z')+rect(405,85,58,36,ink)+rect(415,87,38,31,gold)+path('M415 88 0 21V170L415 115Z',paper)+path('M599 271 641 209V271Z',paper)+path('M585 273H675L650 284H605Z')
];
for(const [i,[world,slug,title,type,date,tags,summary,alt,body]] of plates.entries()){
 const dest='src/content/'+world+'/'+slug;
 const svg='<svg width="1600" height="840" viewBox="0 0 800 420" xmlns="http://www.w3.org/2000/svg">'+rect(0,0,800,420,[4,7].includes(i)?sea:i===3?fog:'#e9c994')+scenes[i]+'<rect x="10" y="10" width="780" height="400" stroke="'+paper+'" stroke-width="2" fill="none"/></svg>';
 const {data,info}=await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer({resolveWithObject:true});
 let seed=9305;
 for(let j=0;j<data.length;j+=3){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const ink=(seed/4294967296-.5)*25+(seed%83===0?50:0);
   for(let k=j;k<j+3;k++)data[k]=Math.min(255,Math.max(0,data[k]+ink));
 }
 await sharp(data,{raw:info}).webp({quality:83}).toFile(dest+'.webp');
 writeFileSync(dest+'.md',['---','title: '+title,'notice: 示例·待园主替换','constellation: '+world,'type: '+type,'date: '+date,'brightness: 3','tags: '+JSON.stringify(tags.split(' ')),'summary: '+summary,'cover: "./'+slug+'.webp"','visibility: public','source:','  url: "https://2427272221.github.io/observatory/'+world+'/'+slug+'/"','  credit: pub.kk','  license: CC BY 4.0','  licenseUrl: "https://creativecommons.org/licenses/by/4.0/"','  alt: '+alt,'---','',body,''].join('\n'));
}
