import {day,afterMonths,isDay} from './dates';

const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const key='observatory:capsules:v1';
type Letter={id:string;line:string;buried:string;due:string;opened:boolean};
function load():Letter[]{
  const rows=JSON.parse(localStorage.getItem(key)??'[]');
  if(!Array.isArray(rows)||!rows.every(row=>row&&typeof row.id==='string'&&
    typeof row.line==='string'&&row.line.trim()&&row.line.length<=80&&typeof row.opened==='boolean'&&
    isDay(row.buried)&&isDay(row.due)&&row.due>row.buried))throw Error('format');
  return rows;
}
export function capsules(){
  const star=get('time-star'),album=get('book-capsules'),dialog=get<HTMLDialogElement>('capsules');
  const list=get('capsule-list'),note=get('capsule-note'),form=get<HTMLFormElement>('bury');
  const send=get<HTMLButtonElement>('bury-send'),line=get<HTMLInputElement>('capsule-line');
  let today='',unread=0;
  function date(){
    return afterMonths(new Date(),Number(form.querySelector<HTMLInputElement>('input:checked')!.value));
  }
  function preview(){get('unseal-day').textContent=date().replaceAll('-','.')+'　点亮'}
  function updateSummary(rows:Letter[]){
    today=day(new Date());
    unread=rows.filter(row=>!row.opened&&row.due<=today).length;
    const waiting=rows.some(row=>!row.opened);
    const caption=unread?'有信可拆':waiting?'已寄存':'时间胶囊';
    star.querySelector('span')!.textContent=caption;
    star.setAttribute('aria-label',unread?'时间胶囊 · '+unread+' 封信可拆':'时间胶囊 · '+(waiting?'查看暗星':'写给未来'));
    star.classList.toggle('due',unread>0);
    star.classList.toggle('buried',waiting);
    album.querySelector('small')!.textContent=(unread?unread+' 封信可拆':rows.length?rows.length+' 封信':'写给未来')+' ›';
  }
  function refresh(){
    let rows:Letter[];
    try{rows=load();send.disabled=false}
    catch{
      updateSummary([]);
      send.disabled=true;
      note.textContent='无法读取本地胶囊，请检查浏览器的网站存储权限。';
      list.replaceChildren();return;
    }
    updateSummary(rows);
    if(!dialog.open)return;
    preview();
    const priority=(row:Letter)=>row.opened?2:row.due<=today?0:1;
    rows.sort((a,b)=>priority(a)-priority(b)||a.due.localeCompare(b.due));
    list.replaceChildren(...rows.map(letter=>{
      const row=document.createElement('article'),label=document.createElement('time');
      const remove=document.createElement('button'),open=document.createElement('button');
      const ready=letter.due<=today;
      label.dateTime=letter.due;
      label.textContent=letter.due.replaceAll('-','.')+(letter.opened?'　已拆':ready?'　来信':'　开启');
      label.title=letter.buried+' 寄出';
      row.append(label);
      // 到期后也要亲手拆信。在此之前不向页面写入正文、预览或可访问名称。
      if(letter.opened){
        const words=document.createElement('p');words.textContent=letter.line;words.tabIndex=-1;words.dataset.letter=letter.id;row.append(words);
      }else if(ready){
        open.textContent='拆信';open.className='unseal';
        open.onclick=()=>{
          const id=letter.id;
          if(change(items=>{
            const found=items.find(r=>r.id===letter.id);
            if(found&&found.due<=day(new Date()))found.opened=true;
            return items;
          })){
            const words=Array.from(list.querySelectorAll('p')).find(p=>p.dataset.letter===id);
            words?.focus({preventScroll:true});words?.scrollIntoView({block:'nearest'});
          }
        };
        row.append(open);
      }
      remove.textContent='删除';remove.className='forget';
      remove.onclick=()=>{
        if(remove.textContent==='删除'){remove.textContent='确认删除';return}
        change(items=>items.filter(r=>r.id!==letter.id));
      };
      row.append(remove);
      return row;
    }));
  }
  // 每次都重读，避免用较早打开的窗口覆盖刚在另一页寄出的信。
  function change(edit:(rows:Letter[])=>Letter[]){
    try{localStorage.setItem(key,JSON.stringify(edit(load())))}
    catch{note.textContent='未能保存。请检查本地存储权限和可用空间。';return false}
    note.textContent='';refresh();return true;
  }
  form.onchange=preview;
  form.onsubmit=e=>{
    e.preventDefault();
    const text=line.value.trim();
    if(!text||text.length>80){note.textContent='请写下一句不超过 80 字的话。';line.focus();return}
    const due=date();
    if(!change(rows=>[{id:crypto.randomUUID(),line:text,buried:day(new Date()),due,opened:false},...rows]))return;
    line.value='';dialog.close();
    get('status').textContent='已埋进暗星，'+due+' 可拆信。';
    if(!get<HTMLDialogElement>('collection').open){
      star.classList.remove('just-buried');
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&!get('pause').hasAttribute('data-paused')){
        star.classList.add('just-buried');
      }
    }
  };
  star.onanimationend=()=>star.classList.remove('just-buried');
  star.onclick=album.onclick=()=>{
    note.textContent='';dialog.showModal();dialog.scrollTop=0;refresh();
  };
  get('capsule-close').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  dialog.onclose=()=>{form.reset();list.replaceChildren();note.textContent=''};
  window.addEventListener('storage',e=>{if(!e.key||e.key===key)refresh()});
  refresh();
  return {dialog,update(now:Date){if(today!==day(now))refresh()}};
}
