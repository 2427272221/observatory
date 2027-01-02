import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
export const dest=process.env.THIRD_CAPTURE||'artifacts/batch3/local';
mkdirSync(dest,{recursive:true});
export function controls({p,phone,hit,wait},slow=false){
  const waitFor=q=>p.locator(q).waitFor({state:'visible'});
  const delay=ms=>slow?wait(ms):Promise.resolve();
  async function command(name,go=true){
    if(phone&&await p.locator('#search-stars').isVisible())await hit('#search-stars');
    else await p.keyboard.press('Control+k');
    await waitFor('#commands[open]');
    await p.locator('#query').fill(name);
    if(go){
      await delay(620);
      if(phone)await hit('#matches [aria-selected=true]');else await p.keyboard.press('Enter');
      await p.waitForSelector('#commands[open]',{state:'detached'});
    }
  }
  async function draw(){
    // 星点先插入 DOM，下一次绘制才写入坐标。半径非零的圆在原点也会通过可见性检查。
    await hit('#connect-stars');await waitFor('#stage[data-stitch] #beads circle:first-child[cx][cy]');
    const centers=await p.locator('#beads circle').evaluateAll(els=>els.map(el=>{
      const b=el.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2];
    }));
    const tap=async(i,twice=false)=>{
      const [x,y]=centers[i];
      if(phone){
        await p.touchscreen.tap(x,y);if(twice)await p.touchscreen.tap(x,y);
      }else if(twice)await p.mouse.dblclick(x,y);else await p.mouse.click(x,y);
    };
    await tap(0);
    assert.equal(await p.locator('#finish-line').isEnabled(),false);
    await delay(360);await tap(17);await delay(380);await tap(28);await delay(380);
    await tap(48);await delay(380);await tap(9,true);
    await waitFor('#naming[open]');
    const name=p.locator('#star-name');
    if(!slow){
      await name.fill('   ');await hit('#store-line');
      assert.ok(await p.locator('#naming').isVisible());
      await name.fill('一二三四五六七八九十');
      assert.equal(await name.inputValue(),'一二三四五六七八');
    }
    await name.fill('渡月舟');await delay(950);await hit('#store-line');
    await waitFor('#mine');
    assert.match(await p.locator('#own-list').textContent(),/渡月舟/);
  }
  const mine=()=>command('我的星座');
  async function remove(){
    const button='#own-list button:last-child';
    await hit(button);await delay(680);
    assert.equal(await p.locator(button).textContent(),'确认删除');await hit(button);
    await p.waitForSelector('#own-list li',{state:'detached'});await delay(480);
    await hit('#collection-close');
  }
  async function exportCard(file){
    await hit('#own-list button:nth-child(2)');await waitFor('#my-card[open]');
    await delay(800);
    const downloaded=p.waitForEvent('download');await hit('#own-save');
    await (await downloaded).saveAs(file);await delay(650);
    await hit('#own-close');await hit('#collection-close');
  }
  return {draw,remove,command,exportCard,mine,waitFor};
}
