import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
export const dest=process.env.SIXTH_CAPTURE||'artifacts/batch6/local';
export const scenes=['charge','decode','still','cruise','plants','quality'];
mkdirSync(dest,{recursive:true});

export async function hold({p,phone,viewport}){
  const x=Math.round(viewport.width*.5),y=Math.round(viewport.height*.51);
  assert.ok(await p.evaluate(([x,y])=>document.elementFromPoint(x,y).closest('#field,.label')!==null,[x,y]));
  if(phone){
    const session=await p.context().newCDPSession(p);
    const send=(type,touchPoints=[])=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
    await send('touchStart',[{x,y}]);
    return async cancel=>{await send(cancel?'touchCancel':'touchEnd');await session.detach()};
  }
  await p.mouse.move(x,y);await p.mouse.down();
  return async cancel=>{if(cancel)await p.mouse.move(x+36,y);await p.mouse.up()};
}
export async function waitForTour(p,world){
  await p.waitForSelector('#stage[data-cruise="'+world+'"]',{state:'attached',timeout:14000});
}
export const date=month=>'2027-'+String(month).padStart(2,'0')+'-16T20:16:00+08:00';
