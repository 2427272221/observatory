// 只替换页面的民用日期。保留 Chrome 原生的 rAF、performance.now() 和计时器。
export async function calendar(page,initial){
  await page.addInitScript(value=>{
    const NativeDate=Date;
    let time=Number(sessionStorage.getItem('fixture-date'))||value;
    window.Date=new Proxy(NativeDate,{
      construct(target,args){return Reflect.construct(target,args.length?args:[time])},
      apply(){return new NativeDate(time).toString()},
      get(target,key){return key==='now'?()=>time:Reflect.get(target,key)}
    });
    window.addEventListener('test-calendar',e=>{time=e.detail;sessionStorage.setItem('fixture-date',String(time))});
  },Date.parse(initial));
  return async value=>{
    await page.evaluate(ms=>{
      window.dispatchEvent(new CustomEvent('test-calendar',{detail:ms}));
      document.dispatchEvent(new Event('visibilitychange'));
    },Date.parse(value));
  };
}
