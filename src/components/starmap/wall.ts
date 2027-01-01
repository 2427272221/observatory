import {patterns} from './catalog';
import {readLamps} from './lamps';
import {day} from './dates';

// 星语墙只是八境星灯的筛选视图。不上墙的旧灯、取下或熄灭的句子均不留副本。
export function lanternWall(){
  const el=(id:string)=>document.getElementById(id)!;
  const rack=el('wall-lanterns'),note=el('wall-note'),letter=el('wall-letter') as HTMLDialogElement;
  const prev=el('older-wish') as HTMLButtonElement,next=el('newer-wish') as HTMLButtonElement;
  let page=0;
  const perPage=5;
  function draw(){
    letter.close();
    let blocked=false;
    const rows=patterns.flatMap(p=>{
      try{
        return readLamps(p.id).filter(l=>l.wall===true).map(l=>({...l,name:p.name}));
      }catch{blocked=true;return []}
    }).sort((a,b)=>b.date-a.date);
    const pages=Math.max(1,Math.ceil(rows.length/perPage));
    page=(page+pages)%pages;
    prev.hidden=next.hidden=pages===1;
    el('wall-size').textContent=rows.length+' 盏'+(pages>1?'　'+(page+1)+' / '+pages:'');
    note.textContent=blocked?'部分星灯无法读取，请检查本地存储权限。':rows.length?
      '轻触灯笼，读一行星语　·　仅本机可见':'在八境长按点灯，勾选「也挂到小镇星语墙」';
    const nodes=rows.slice(page*perPage,(page+1)*perPage).map(({line,name,date},i)=>{
      const b=document.createElement('button');
      b.type='button';b.className='paper-lamp';
      b.setAttribute('aria-haspopup','dialog');
      b.setAttribute('aria-label','读'+name+'第'+(page*perPage+i+1)+'盏星语');
      const paper=document.createElement('i');
      paper.textContent=name;b.append(paper);
      b.onclick=()=>{
        letter.querySelector('small')!.textContent=name+'　·　'+day(new Date(date));
        letter.querySelector('p')!.textContent=line;
        letter.showModal();
      };
      return b;
    });
    rack.replaceChildren(...nodes);
    if(!nodes.length)for(let i=0;i<3;i++){
      const empty=document.createElement('i');empty.className='unlit-lamp';rack.append(empty);
    }
  }
  letter.querySelector('button')!.onclick=()=>letter.close();
  letter.onclick=e=>{if(e.target===letter)letter.close()};
  letter.onclose=()=>{letter.querySelector('p')!.textContent=''};
  prev.onclick=()=>{page--;draw()};next.onclick=()=>{page++;draw()};
  window.addEventListener('lamps-changed',()=>{page=0;draw()});
  window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith('observatory:lamps:'))draw()});
  draw();
}
