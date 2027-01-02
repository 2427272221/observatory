import type {Frame} from './math';
import type {Soundscape} from './soundscape';
import {quiet} from './motion';

const get=(id:string)=>document.getElementById(id)!;
const preference='observatory:entrance:v1',key='observatory:quality:v1';
const levels=['low','standard','high'] as const;
function read(name:string){try{return localStorage.getItem(name)}catch{return null}}
function save(name:string,value:string){
  try{localStorage.setItem(name,value)}catch{get('status').textContent='无法保存偏好，本次在页面内生效。'}
}

// 已选择带声的回访者也等到手势才恢复。直达链接、自动开场、跳过都不自动播放。
export function entrance(sound:Soundscape,skip:()=>void,direct:boolean){
  const door=get('ignite'),choice=get('entry-choice'),hint=door.querySelector<HTMLElement>('.invitation')!;
  let last=read(preference);
  choice.hidden=direct||!!location.hash||last==='sound'||last==='silent';
  function label(){
    hint.textContent=last==='sound'?'轻触点星 · 带声入园':last==='silent'?'轻触点星 · 静默入园':'轻触夜空，点亮一颗星';
  }
  label();
  function remember(on:boolean){
    last=on?'sound':'silent';save(preference,last);label();choice.hidden=true;
  }
  function choose(on:boolean){
    remember(on);
    if(sound.on!==on)void sound.toggle();
    if(door.hidden||quiet())skip();else door.click();
  }
  get('enter-sound').onclick=()=>choose(true);
  get('enter-silent').onclick=()=>choose(false);
  door.addEventListener('click',()=>{
    if(last==='sound'&&!sound.on)void sound.toggle();
    if(last!=='sound'&&last!=='silent')remember(sound.on);
    choice.hidden=true;
  },true);
  get('skip').addEventListener('click',()=>{choice.hidden=true});
  for(const name of ['pointerdown','keydown'])document.addEventListener(name,e=>{
    if(!choice.hidden&&door.hidden&&!(e.target as Element).closest('#entry-choice')&&
        !(e instanceof KeyboardEvent&&e.key==='Tab'))choice.hidden=true;
  },true);
  return {
    toggle(){remember(!sound.on);void sound.toggle()},
    dismiss(){choice.hidden=true}
  };
}

export function picture(f:Frame,invalidate:()=>void){
  const stage=get('stage'),button=get('definition'),panel=get('definition-panel') as HTMLDialogElement;
  const suggestion=get('frame-advice');
  const choices=[...panel.querySelectorAll<HTMLButtonElement>('[data-quality]')];
  let from=0,last=0,count=0,slow=0,offered=false;
  function select(level:number){
    f.quality=level;stage.dataset.quality=levels[level];
    choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===level)));
    button.title='画质 · '+choices[level].dataset.quality;
    button.setAttribute('aria-label',button.title);
    suggestion.hidden=true;from=slow=count=0;
    invalidate();
  }
  const saved=read(key),level=levels.findIndex(v=>v===saved);
  select(level<0?1:level);
  choices.forEach((b,i)=>b.onclick=()=>{select(i);save(key,levels[i])});
  button.onclick=()=>{
    suggestion.hidden=true;
    choices.forEach((b,i)=>b.autofocus=i===f.quality);
    panel.showModal();
  };
  get('definition-close').onclick=()=>panel.close();
  panel.onclick=e=>{if(e.target===panel)panel.close()};
  // 连续两个前台窗口过慢才建议，不改档位。暂停、失焦或弹窗均打断统计。
  return (now:number,active:boolean)=>{
    if(offered||!f.quality)return;
    if(!active||now-last>750){from=slow=count=0}
    last=now;
    if(!active)return;
    if(!from){from=now;return}
    count++;
    const span=now-from;
    if(span<4000)return;
    slow=count*1000/span<43?slow+1:0;
    from=now;count=0;
    if(slow>=2&&get('broadcast').hidden){
      offered=true;suggestion.hidden=false;
      window.setTimeout(()=>suggestion.hidden=true,8000);
    }
  };
}
