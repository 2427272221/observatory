const pad=(n:number)=>String(n).padStart(2,'0');
export const day=(t:Date)=>[t.getFullYear(),pad(t.getMonth()+1),pad(t.getDate())].join('-');

// 按当地日历而非固定天数。目标月没有同一日时取月末，避开夏令时的午夜跳变。
export function afterMonths(now:Date,months:number){
  const date=new Date(now.getFullYear(),now.getMonth()+months+1,0,12);
  date.setDate(Math.min(date.getDate(),now.getDate()));
  return day(date);
}
export function isDay(date:unknown):date is string{
  return typeof date==='string'&&/^\d{4}-\d\d-\d\d$/.test(date)&&day(new Date(date+'T12:00:00'))===date;
}
