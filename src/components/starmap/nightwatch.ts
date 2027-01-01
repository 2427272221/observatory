import {patterns,terms,type Id} from './catalog';
import type {Weather} from './weather';

export const hours={
  sweep:'清晨扫台阶',read:'午后读书',tea:'傍晚煮茶',lantern:'夜里提灯望星',sleep:'深夜打盹'
};
export function shift(hour:number){
  return hour<5||hour>=23?'sleep':hour<8?'sweep':hour<17?'read':hour<19?'tea':'lantern';
}
type Shift=keyof typeof hours;

// 每一更有四种天色各两句，间以六句日常。节气决定轮换从哪一句开始。
const lines:Record<Shift,Record<Weather|'quiet',string[]>>={
  sweep:{
    clear:['扫到最后一级，天就亮了。','石阶上那一小片金黄，留给太阳自己来收。'],
    rain:['一帚扫过，水洼里的天又合拢了。','檐雨落得密，倒省了洒扫的水。'],
    snow:['扫开薄雪，石头还是昨夜的青。','雪地上这行小脚印，就扫到这里吧。'],
    fog:['雾还没散，台阶是一级一级醒的。','先听见一声鸟鸣，才看见那棵树。'],
    quiet:['石缝里有一株小草，扫帚得绕一绕。','清早的山路，听得见鞋底沾着的沙。','把落叶拢在一处，风来时又有了路。','早啊，最上面那一级已经干了。','扫帚靠回墙边，山谷还在沙沙地响。','石阶有些凉，坐在木槛上吧。']
  },
  read:{
    clear:['书页里夹着一阵午后的风。','日头挪过三行字，该翻页了。'],
    rain:['雨下得正好，一滴一滴替我断句。','檐下有雨，书里的船也慢了下来。'],
    snow:['窗外白了，书上的墨显得格外深。','雪光照着小字，连旧批注也看清了。'],
    fog:['山在雾里，倒是书里的渡口看得清楚。','雾把远处收了去，手边还剩一卷山河。'],
    quiet:['有一行读得慢，舍不得让它过去。','旧书翻到这里，纸上有一道浅浅的折痕。','这一页写到江南，下一页还在等船。','书读到半途，正好抬头看看山。','夹在书里的叶子，脉络比字还细。','读到一个好句子，手指便停在了纸边。']
  },
  tea:{
    clear:['茶还烫，等一等暮色。','晚霞落在盏里，吹一吹就散了。'],
    rain:['炉上的水响了，檐下的雨还没停。','听了半晌，才分得出哪一声是水开。'],
    snow:['炉火才红，雪就落满了窗沿。','茶烟向上，暮雪往下，恰好遇在檐前。'],
    fog:['壶口的白气，走不了几步就成了山雾。','雾里看不见归帆，茶香倒认得路。'],
    quiet:['水将开未开，像远处一阵松涛。','天色淡下去，茶色一点一点地深了。','小炉边还有个空凳，坐一会儿吧。','第一盏温杯，第二盏正好。','山影挨到桌边，茶叶也沉下去了。','慢些喝，暮色才到半山腰。']
  },
  lantern:{
    clear:['把灯放低些，好让最暗的星也露一露面。','抬头久了，才看出星与星之间还有星。'],
    rain:['今夜的星，先在檐下的水珠里看吧。','灯光落进雨里，一路碎到阶下。'],
    snow:['雪地借了些灯火，照到很远的地方。','提灯走过，雪花一片一片亮起来。'],
    fog:['雾里提灯，像捧着一轮很小的月亮。','雾把灯晕推远了些，山路还在脚下。'],
    quiet:['人站得静了，才听见灯罩里那一点响。','灯芯剪短一分，夜色便深了一寸。','山那边的人抬头，也望着这一片天。','栏杆这头空着，正好倚着看天。','有些微光，要等眼睛惯了夜色才看得见。','走夜路的人，远远看见一盏灯就够了。']
  },
  sleep:{
    clear:['眼睛合上一会儿，星河就往西挪了一点。','方才梦里也有星，一睁眼，还在原处。'],
    rain:['枕着檐雨，差点睡过了这一更。','夜雨细下来，梦也跟着轻了。'],
    snow:['雪落在瓦上，轻得没把梦压醒。','打了个盹，阶前又白了一层。'],
    fog:['才合了合眼，雾就漫到了枕边。','雾把群山藏好，我也眯一会儿。'],
    quiet:['嘘，让屋脊上的月光也歇一歇。','灯花轻轻一爆，梦里开了一枝。','困了就歇一歇，天亮还早。','夜深了，风翻书的声音都听得见。','袖子叠一叠，正好当个枕头。','梦里走了很远，醒来还在这一级台阶上。']
  }
};
// 与 catalog.terms 一一对应，节气取自太阳黄经，不按固定公历日猜测。
const seasonal=[
  '春分把昼夜分匀，窗子各收一半。','清明前后，山路边最先青的是石缝。','谷雨一过，茶叶就多长了一笔。','立夏了，竹帘该从阁上取下来了。',
  '小满，麦粒里还留着一点空。','芒种时节，田埂上很少有慢脚步。','夏至的白昼很长，够一只燕子飞几个来回。','小暑到了，蒲扇上还留着去年的竹香。',
  '大暑里的一口井，藏得下整座山的凉意。','立秋了，梧桐叶的边沿先知道。','处暑过后，竹席的凉意便留到了天明。','白露时节，草尖一低，水珠就滚回土里。',
  '秋分又把昼夜放回了秤的两头。','寒露已至，袖口又放长了一寸。','霜降以后，柿子一盏一盏挂在枝头。','立冬了，炉灰里还埋着一颗栗子。',
  '小雪是个好听的名字，念起来轻轻的。','大雪时节，翻一页书也想把手藏进袖里。','冬至往后，白日就一线一线地长了。','小寒一到，捧着茶盏的两只手便舍不得松开。',
  '大寒过了，日历上就挨着春天了。','立春这两个字，柳梢写得最细。','雨水时节，池边多了一圈浅浅的绿。','惊蛰了，泥土底下也该有些动静了。'
];
const skyNames={clear:'晴',rain:'雨',snow:'雪',fog:'雾'};
const key='observatory:visit:v1';
type Visit={at:number;places:Partial<Record<Id,number>>};
function previousVisit():Visit|undefined{
  try{
    const row=JSON.parse(localStorage.getItem(key)??'null');
    if(!Number.isSafeInteger(row?.at)||row.at<0||row.at>Date.now()||!row.places)return;
    const places:Visit['places']={};
    for(const {id} of patterns)if(Number.isSafeInteger(row.places[id])&&row.places[id]>=0)places[id]=row.places[id];
    return {at:row.at,places};
  }catch{return}
}
export function nightwatch(){
  const keeper=document.getElementById('keeper')!,speech=document.getElementById('watch-words')!;
  const hint=document.getElementById('watch-hint')!;
  const last=previousVisit(),visit:Visit={at:Date.now(),places:{}};
  const history=document.getElementById('last-visit')!;
  const visited=patterns.filter(p=>last?.places[p.id]!==undefined)
    .sort((a,b)=>last!.places[b.id]!-last!.places[a.id]!);
  if(last){
    history.hidden=false;
    history.textContent='上回来访 · '+new Date(last.at).toLocaleString('zh-CN',{dateStyle:'medium',timeStyle:'short'})
      +(visited.length?'　'+visited.map(p=>p.name).join('、'):'');
  }
  let world:Id|undefined,since=0,timer=0,greeted=false;
  // 只累计真正到达后，前台看得见的时间。页面切走、下沉、回程都停止计时。
  function account(){
    if(!world||!since)return;
    visit.places[world]=(visit.places[world]??0)+Math.round(performance.now()-since);
    since=0;
  }
  function save(){
    try{
      const current=JSON.parse(localStorage.getItem(key)??'null');
      if(current?.at>visit.at&&current.at<=Date.now())return;
      localStorage.setItem(key,JSON.stringify(visit));
    }catch{/* 不支持本地存储时仍能听守夜人说话。 */}
  }
  function visible(){
    return !document.hidden&&scrollY<innerHeight*.5&&!document.querySelector('dialog[open]');
  }
  function visibility(){
    if(!world)return;
    if(!visible()){if(since){account();save()}}
    else if(!since)since=performance.now();
  }
  function leave(){
    if(!world)return;
    account();save();world=undefined;
  }
  function arrive(id:Id){
    leave();world=id;visit.places[id]??=0;visibility();save();
  }
  save();
  window.addEventListener('pagehide',()=>{account();save()});
  window.addEventListener('pageshow',visibility);
  window.addEventListener('scroll',visibility,{passive:true});
  document.addEventListener('visibilitychange',visibility);
  const observer=new MutationObserver(visibility);
  for(const modal of document.querySelectorAll('dialog'))observer.observe(modal,{attributes:true,attributeFilter:['open']});
  function dismiss(){clearTimeout(timer);speech.hidden=hint.hidden=true}
  function say(text:string,caption:string){
    dismiss();speech.hidden=false;
    speech.querySelector('small')!.textContent='守夜人　·　'+caption;
    speech.querySelector('span')!.textContent=text;
    timer=window.setTimeout(dismiss,8000);
  }
  function greet(){
    if(greeted||!visible())return;
    greeted=true;
    const key='observatory:sound-hint:v1';
    let first=!last;
    try{first=!localStorage.getItem(key);localStorage.setItem(key,'seen')}catch{}
    if(first&&!last&&document.getElementById('soundscape')!.getAttribute('aria-pressed')==='false'){
      dismiss();hint.hidden=false;
      // 第一次真正提交画面后才开始计时，避免预热与后台暂停耗尽提示时间。
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        if(!hint.hidden)timer=window.setTimeout(dismiss,8200);
      }));
      return;
    }
    if(!last)return;
    const place=visited[0];
    const words=!place?'又见面了，石阶还是那几级。':last.places[place.id]!>=60_000?
      '上次你在'+place.name+'停了很久。':'上次你来过「'+place.name+'」。';
    say(words,'重逢');
  }
  let period:Shift='lantern',sector=0;
  const turns=new Map<string,number>();
  function update(hour:number,index:number){
    const before=period;
    period=shift(hour);sector=index;
    if(keeper.dataset.shift&&before!==period&&visible()&&!world){
      const welcome={
        sweep:'天光刚到，我把露水扫到花根下了。',
        read:'日头正好，替你在窗边留了个座。',
        tea:'看，山尖红了。茶也刚煮好。',
        lantern:'灯点起来了，一起等第一颗星吧。',
        sleep:'夜深了，我把灯留在这一级石阶上。'
      };
      say(welcome[period],hours[period]);
    }
    keeper.dataset.shift=period;
    keeper.title=hours[period]+' · 听守夜人说话';
    keeper.setAttribute('aria-label',keeper.title);
  }
  keeper.onclick=()=>{
    const sky=document.getElementById('stage')!.dataset.weather as Weather;
    const id=period+sky+sector,n=turns.get(id)??0;
    const {quiet}=lines[period],weather=lines[period][sky];
    const turn=n%9;
    const offset=turn>2?turn-1:turn;
    const phrase=turn===2?seasonal[sector]:offset%4===0?weather[(sector+offset/4)%2]:
      quiet[(sector+offset-1-Math.floor(offset/4))%quiet.length];
    turns.set(id,n+1);
    say(phrase,terms[sector]+' · '+skyNames[sky]);
  };
  return {update,arrive,leave,dismiss,greet,say};
}
