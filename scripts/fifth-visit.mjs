import {mkdirSync} from 'node:fs';
export const dest=process.env.FIFTH_CAPTURE||'artifacts/batch5/local';
mkdirSync(dest,{recursive:true});
export const chapters=['星图','小镇','生活','造物','研究','视觉','影像','声音','文字','远方','驿站','回星图'];
export async function gestures({p,phone,viewport,wait}){
  const cd=await p.context().newCDPSession(p);
  const touch=(type,x,y)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  const center=async selector=>{
    const b=await p.locator(selector).boundingBox();
    if(!b)throw new Error('未显示 '+selector);
    return [b.x+b.width/2,b.y+b.height/2];
  };
  async function drag(from,to,n=14,interval=17){
    if(phone)await touch('touchStart',...from);
    else {await p.mouse.move(...from);await p.mouse.down()}
    for(let j=1;j<=n;j++){
      const t=.5-.5*Math.cos(j*Math.PI/n);
      const [x,y]=from.map((a,i)=>a+(to[i]-a)*t);
      if(phone)await touch('touchMove',x,y);else await p.mouse.move(x,y);
      if(interval)await wait(interval);
    }
    await wait(100);
    if(phone)await touch('touchEnd');else await p.mouse.up();
  }
  async function knock(n=5){
    for(let i=0;i<n;i++){
      const [x,y]=await center('#touch-moon');
      if(phone)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
      await wait(82);
    }
  }
  const light=async i=>{
    const [x,y]=await center('.encounter:nth-child('+(i+1)+')');
    if(phone)await p.touchscreen.tap(x,y);else await p.mouse.move(x,y,{steps:9});
    await p.waitForSelector('.night-note div button:nth-child('+(i+1)+')[aria-pressed=true]');
  };
  async function glide(){
    const {width:w,height:h}=viewport;
    if(phone)await drag([w*.53,h*.69],[w*.53,h*.23],12,12);
    else{
      await p.mouse.move(.59*w,.55*h);
      await p.mouse.wheel(0,Math.max(440,h*.75));
    }
  }
  const reach=async i=>p.waitForFunction(i=>{
    const track=document.querySelector('#tour-rail i');
    return document.getElementById('journey').dataset.chapter===String(i)&&
      Math.abs(Number(track.style.transform.match(/[(](.+)[)]/)[1])*11-i)<.012;
  },i,{timeout:12000});
  return {cd,center,drag,light,glide,reach,knock};
}
